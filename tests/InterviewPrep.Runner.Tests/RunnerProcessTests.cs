using System.Diagnostics;
using System.Text;
using System.Text.Json;
using InterviewPrep.Core.Content;
using InterviewPrep.Core.Execution;

namespace InterviewPrep.Runner.Tests;

public class RunnerProcessTests
{
    private const string Add = @"
public class Solution
{
    public int Add(int a, int b) => a + b;
}";

    private static (int ExitCode, string Stdout, string Stderr) RunRunner(string stdin)
    {
        var dll = Path.Combine(AppContext.BaseDirectory, "InterviewPrep.Runner.dll");
        var psi = new ProcessStartInfo("dotnet")
        {
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
            StandardOutputEncoding = new UTF8Encoding(false),
            StandardErrorEncoding = new UTF8Encoding(false),
        };
        psi.ArgumentList.Add(dll);
        using var process = Process.Start(psi)!;
        try
        {
            var outTask = process.StandardOutput.ReadToEndAsync();
            var errTask = process.StandardError.ReadToEndAsync();
            process.StandardInput.Write(stdin);
            process.StandardInput.Close();
            Assert.That(process.WaitForExit(30_000), Is.True, "runner did not exit in time");
            return (process.ExitCode, outTask.Result, errTask.Result);
        }
        finally
        {
            if (!process.HasExited) process.Kill(true);
        }
    }

    [Test]
    public void Process_ValidRequest_WritesPassedResult()
    {
        var test = new TestCase("t1",
            [JsonDocument.Parse("1").RootElement.Clone(), JsonDocument.Parse("2").RootElement.Clone()],
            JsonDocument.Parse("3").RootElement.Clone(), false);
        var request = new RunRequest(Add, "Add", [test], false);
        var json = JsonSerializer.Serialize(request, ExecutionJson.Options);

        var (exit, stdout, _) = RunRunner(json);

        Assert.That(exit, Is.EqualTo(0));
        var result = JsonSerializer.Deserialize<RunResult>(stdout, ExecutionJson.Options)!;
        Assert.That(result.Status, Is.EqualTo(RunStatus.Passed));
        Assert.That(stdout, Does.Contain("\"status\":\"Passed\""));
    }

    [Test]
    public void Process_MalformedJson_ExitCode2()
    {
        var (exit, _, stderr) = RunRunner("{ not json");

        Assert.That(exit, Is.EqualTo(2));
        Assert.That(stderr, Is.Not.Empty);
    }

    [Test]
    public void Process_EmptyInput_ExitCode2()
    {
        var (exit, _, stderr) = RunRunner("");

        Assert.That(exit, Is.EqualTo(2));
        Assert.That(stderr, Is.Not.Empty);
    }
}
