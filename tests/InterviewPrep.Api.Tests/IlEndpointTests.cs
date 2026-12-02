using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace InterviewPrep.Api.Tests;

public class IlEndpointTests
{
    [Test]
    public async Task Il_Endpoint_ReturnsMethods()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/il", new
        {
            code = "public static class Solution { public static int Add(int a, int b) => a + b; }",
            optimize = true
        });

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var methods = doc.RootElement.GetProperty("methods");
        Assert.That(methods.EnumerateArray().Any(m => m.GetProperty("methodName").GetString() == "Add"), Is.True);
    }

    [Test]
    public async Task Il_Endpoint_EmptyCode_Returns400()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/il", new { code = "  ", optimize = false });

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }
}
