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
    private const int MaxStdoutChars = 1_048_576;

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
        // The child runs user code, so never hand it the database credentials it would otherwise inherit.
        foreach (var name in psi.Environment.Keys
                     .Where(k => k.StartsWith("ConnectionStrings__", StringComparison.OrdinalIgnoreCase)
                              || k.StartsWith("ConnectionStrings:", StringComparison.OrdinalIgnoreCase)).ToList())
            psi.Environment.Remove(name);

        using var process = new Process { StartInfo = psi };
        process.Start();

        // Read output before writing input so a full pipe can never deadlock us.
        var stdoutTask = ReadBoundedAsync(process.StandardOutput, MaxStdoutChars);
        var stderrTask = ReadBoundedAsync(process.StandardError, MaxStderrChars);
        var clock = Stopwatch.StartNew();
        var budgetMs = request.TimeoutMs + GraceMs;

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeoutCts.CancelAfter(budgetMs);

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

            // A grandchild that inherited the pipe handles can keep them open after the child exits.
            var remaining = TimeSpan.FromMilliseconds(Math.Max(budgetMs - clock.ElapsedMilliseconds, 250));
            await Task.WhenAll(stdoutTask, stderrTask).WaitAsync(remaining, timeoutCts.Token);
        }
        catch (TimeoutException)
        {
            timedOut = true;
        }
        catch (OperationCanceledException)
        {
            ct.ThrowIfCancellationRequested();
            timedOut = true;
        }
        finally
        {
            if (timedOut || !process.HasExited)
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
            return new RunResult(RunStatus.TimeLimitExceeded, [], [], $"Time limit exceeded ({request.TimeoutMs} ms budget incl. compile and startup)");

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

    // Keeps at most `limit` chars and drain-discards the rest so a flooding child can never grow our memory or block on a full pipe.
    private static async Task<string> ReadBoundedAsync(StreamReader reader, int limit)
    {
        var sb = new StringBuilder();
        var buffer = new char[4096];
        try
        {
            int n;
            while ((n = await reader.ReadAsync(buffer)) > 0)
            {
                var room = limit - sb.Length;
                if (room > 0) sb.Append(buffer, 0, Math.Min(n, room));
            }
        }
        catch (Exception) { /* pipe closed or disposed: return what we have */ }
        return sb.ToString();
    }

    private static RunResult Crashed(string stderr) =>
        new(RunStatus.Crashed, [], [], stderr.Length > MaxStderrChars ? stderr[..MaxStderrChars] : stderr);

    private static void Kill(Process process)
    {
        try { process.Kill(entireProcessTree: true); }
        catch (InvalidOperationException) { /* already exited */ }
    }
}
