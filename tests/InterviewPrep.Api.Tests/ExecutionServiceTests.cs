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
}
