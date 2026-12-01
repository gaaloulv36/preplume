using System.Net;
using Microsoft.AspNetCore.Mvc.Testing;

namespace InterviewPrep.Api.Tests;

public class HealthTests
{
    [Test]
    public async Task Health_ReturnsOk()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/health");

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(await response.Content.ReadAsStringAsync(), Is.EqualTo("{\"status\":\"ok\"}"));
    }

    [Test]
    public void RunnerDll_IsCopiedToApiOutput()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "InterviewPrep.Runner.dll");
        Assert.That(File.Exists(path), Is.True, path);
        Assert.That(File.Exists(Path.Combine(AppContext.BaseDirectory, "InterviewPrep.Runner.runtimeconfig.json")), Is.True);
    }
}
