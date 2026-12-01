using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace InterviewPrep.Api.Tests;

public class MatchEndpointTests
{
    [Test]
    public async Task Match_Endpoint_ReturnsStrengths()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/match",
            new { jobDescription = "Senior C# developer with Kubernetes" });

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var root = doc.RootElement;
        Assert.That(root.GetProperty("strengths").EnumerateArray().Select(e => e.GetProperty("topicId").GetString()),
            Does.Contain("csharp-language"));
        Assert.That(root.GetProperty("gaps").EnumerateArray().Select(e => e.GetProperty("topicId").GetString()),
            Does.Contain("kubernetes"));
        Assert.That(root.GetProperty("coveragePercent").GetInt32(), Is.EqualTo(50));
    }

    [Test]
    public async Task Match_Endpoint_NullDescription_ReturnsEmptyResult()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/match", new { jobDescription = (string?)null });

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.That(doc.RootElement.GetProperty("coveragePercent").GetInt32(), Is.EqualTo(0));
    }
}
