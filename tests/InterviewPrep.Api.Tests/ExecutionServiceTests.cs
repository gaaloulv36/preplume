using System.Diagnostics;
using System.Text.Json;
using InterviewPrep.Core.Execution;
using InterviewPrep.Infrastructure.Execution;
using Microsoft.Extensions.DependencyInjection;

namespace InterviewPrep.Api.Tests;

public class ExecutionServiceTests
{
    private static RunRequest Req(string body, int timeoutMs = 5000)
    {
        var one = JsonDocument.Parse("1").RootElement.Clone();
        return new RunRequest(
            $"public class Solution {{ public int F(int n) {{ {body} }} }}",
            "F",
            [new Core.Content.TestCase("t", [one], one, false)],
            false,
            timeoutMs);
    }

    [Test]
    public async Task Execution_InfiniteLoop_TimeLimitExceeded()
    {
        await using var factory = new ApiFactory();
        var svc = factory.Services.GetRequiredService<ICodeExecutionService>();
        var sw = Stopwatch.StartNew();
        var result = await svc.RunAsync(Req("while(true){}", 1000), CancellationToken.None);
        Assert.That(result.Status, Is.EqualTo(RunStatus.TimeLimitExceeded));
        Assert.That(sw.Elapsed.TotalSeconds, Is.LessThan(5));
    }

    [Test]
    public async Task Execution_StackOverflow_Crashed()
    {
        await using var factory = new ApiFactory();
        var svc = factory.Services.GetRequiredService<ICodeExecutionService>();
        // Large timeout: a stack-overflowing child takes seconds to die on Windows, so the crash must win over the kill at TimeoutMs + 2000 ms.
        var result = await svc.RunAsync(Req("return F(n + 1) + 1;", 20000), CancellationToken.None);
        Assert.That(result.Status, Is.EqualTo(RunStatus.Crashed));
    }

    [Test]
    public async Task Execution_CorrectCode_Passed()
    {
        await using var factory = new ApiFactory();
        var svc = factory.Services.GetRequiredService<ICodeExecutionService>();
        var result = await svc.RunAsync(Req("return n;"), CancellationToken.None);
        Assert.That(result.Status, Is.EqualTo(RunStatus.Passed));
    }

    [Test]
    public async Task Execution_CallerCancellation_ReturnsPromptlyAndThrows()
    {
        await using var factory = new ApiFactory();
        var svc = factory.Services.GetRequiredService<ICodeExecutionService>();
        using var cts = new CancellationTokenSource(TimeSpan.FromMilliseconds(1500));
        var sw = Stopwatch.StartNew();
        Assert.CatchAsync<OperationCanceledException>(
            async () => await svc.RunAsync(Req("while(true){}", 60000), cts.Token));
        Assert.That(sw.Elapsed.TotalSeconds, Is.LessThan(10));
    }

    [Test]
    public async Task Execution_StderrFlood_ReturnsWithinBudget_WithBoundedOutput()
    {
        await using var factory = new ApiFactory();
        var svc = factory.Services.GetRequiredService<ICodeExecutionService>();
        var sw = Stopwatch.StartNew();
        var result = await svc.RunAsync(
            Req("var s = new string('x', 4096); while (true) { System.Console.Error.Write(s); }", 3000), CancellationToken.None);
        Assert.That(result.Status, Is.AnyOf(RunStatus.TimeLimitExceeded, RunStatus.Crashed));
        Assert.That(result.Stdout.Length, Is.LessThanOrEqualTo(2000));
        Assert.That(sw.Elapsed.TotalSeconds, Is.LessThan(15));
    }

    [Test]
    public async Task Execution_RawStdoutFlood_ReturnsWithinBudget_WithBoundedOutput()
    {
        await using var factory = new ApiFactory();
        var svc = factory.Services.GetRequiredService<ICodeExecutionService>();
        var sw = Stopwatch.StartNew();
        var result = await svc.RunAsync(
            Req("var o = System.Console.OpenStandardOutput(); var b = new byte[65536]; System.Array.Fill(b, (byte)65); while (true) { o.Write(b, 0, b.Length); }", 3000),
            CancellationToken.None);
        Assert.That(result.Status, Is.AnyOf(RunStatus.TimeLimitExceeded, RunStatus.Crashed));
        Assert.That(result.Stdout.Length, Is.LessThanOrEqualTo(2000));
        Assert.That(sw.Elapsed.TotalSeconds, Is.LessThan(15));
    }

    [Test]
    public async Task Execution_Timeout_MessageMentionsBudgetIncludingStartup()
    {
        await using var factory = new ApiFactory();
        var svc = factory.Services.GetRequiredService<ICodeExecutionService>();
        var result = await svc.RunAsync(Req("while(true){}", 1000), CancellationToken.None);
        Assert.That(result.Stdout, Does.Contain("1000 ms budget incl. compile and startup"));
    }

    [Test]
    public async Task Execution_GrandchildHoldingPipe_ReturnsWithinBudget()
    {
        await using var factory = new ApiFactory();
        var svc = factory.Services.GetRequiredService<ICodeExecutionService>();
        var sw = Stopwatch.StartNew();
        var psi = OperatingSystem.IsWindows()
            ? "new System.Diagnostics.ProcessStartInfo(\"cmd\", \"/c ping -n 30 127.0.0.1\")"
            : "new System.Diagnostics.ProcessStartInfo(\"sleep\", \"30\")";
        var result = await svc.RunAsync(
            Req($"var p = {psi}; p.UseShellExecute = false; p.CreateNoWindow = true; System.Diagnostics.Process.Start(p); return n;", 3000),
            CancellationToken.None);
        Assert.That(sw.Elapsed.TotalSeconds, Is.LessThan(12));
        Assert.That(result.Status, Is.AnyOf(RunStatus.Passed, RunStatus.TimeLimitExceeded, RunStatus.Crashed));
    }
}
