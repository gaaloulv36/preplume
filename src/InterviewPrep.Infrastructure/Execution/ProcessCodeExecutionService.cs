using System.Diagnostics;
using System.Text;
using System.Text.Json;
using InterviewPrep.Core.Execution;
using Microsoft.Extensions.Configuration;

namespace InterviewPrep.Infrastructure.Execution;

public interface ICodeExecutionService
{
    Task<RunResult> RunAsync(RunRequest request, CancellationToken ct);
}

/// <summary>Runs user code by launching the Runner as a child process, killing its tree on timeout.</summary>
public sealed class ProcessCodeExecutionService(IConfiguration configuration) : ICodeExecutionService
{
    private const int GraceMs = 2000;
    private const int MaxStderrChars = 2000;

    private readonly string _runnerPath = configuration["Runner:Path"]
        ?? Path.Combine(AppContext.BaseDirectory, "InterviewPrep.Runner.dll");

    public async Task<RunResult> RunAsync(RunRequest request, CancellationToken ct)
    {
        var psi = new ProcessStartInfo("dotnet")
        {
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
            CreateNoWindow = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8,
        };
        psi.ArgumentList.Add(_runnerPath);

        using var process = new Process { StartInfo = psi };
        process.Start();

        // Read output before writing input so a full pipe can never deadlock us.
        var stdoutTask = process.StandardOutput.ReadToEndAsync();
        var stderrTask = process.StandardError.ReadToEndAsync();

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeoutCts.CancelAfter(request.TimeoutMs + GraceMs);

        var timedOut = false;
        try
        {
            try
            {
                var input = JsonSerializer.Serialize(request, ExecutionJson.Options);
                await process.StandardInput.WriteAsync(input.AsMemory(), timeoutCts.Token);
                process.StandardInput.Close();
            }
            catch (IOException)
            {
                // Child closed stdin early; fall through and wait (bounded) for it to exit.
            }

            await process.WaitForExitAsync(timeoutCts.Token);
        }
        catch (OperationCanceledException)
        {
            ct.ThrowIfCancellationRequested();
            timedOut = true;
        }
        finally
        {
            if (!process.HasExited)
            {
                Kill(process);
                // Observe the exit and pipe readers (briefly) so nothing is left unobserved.
                try
                {
                    await Task.WhenAll(process.WaitForExitAsync(CancellationToken.None), stdoutTask, stderrTask)
                        .WaitAsync(TimeSpan.FromSeconds(2));
                }
                catch (Exception) { /* best effort */ }
            }
        }

        if (timedOut)
            return new RunResult(RunStatus.TimeLimitExceeded, [], [], $"Time limit exceeded ({request.TimeoutMs} ms)");

        var stdout = await stdoutTask;
        var stderr = await stderrTask;

        if (process.ExitCode != 0)
            return Crashed(stderr);

        try
        {
            return JsonSerializer.Deserialize<RunResult>(stdout, ExecutionJson.Options) ?? Crashed(stderr);
        }
        catch (JsonException)
        {
            return Crashed(stderr);
        }
    }

    private static RunResult Crashed(string stderr) =>
        new(RunStatus.Crashed, [], [], stderr.Length > MaxStderrChars ? stderr[..MaxStderrChars] : stderr);

    private static void Kill(Process process)
    {
        try { process.Kill(entireProcessTree: true); }
        catch (InvalidOperationException) { /* already exited */ }
    }
}
