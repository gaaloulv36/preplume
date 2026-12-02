using System.Net;
using Microsoft.AspNetCore.Hosting;

namespace InterviewPrep.Api.Tests;

public class SpaFallbackTests
{
    private const string StubIndex = "<!doctype html><title>stub-spa</title>";

    private sealed class SpaFactory : ApiFactory
    {
        public string WebRoot { get; } = Path.Combine(Path.GetTempPath(), "ip-webroot-" + Guid.NewGuid().ToString("N"));

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            Directory.CreateDirectory(WebRoot);
            File.WriteAllText(Path.Combine(WebRoot, "index.html"), StubIndex);
            builder.UseWebRoot(WebRoot);
            base.ConfigureWebHost(builder);
        }

        protected override void Dispose(bool disposing)
        {
            base.Dispose(disposing);
            if (disposing && Directory.Exists(WebRoot)) Directory.Delete(WebRoot, true);
        }
    }

    [Test]
    public async Task UnknownApiRoute_Returns404NotIndexHtml()
    {
        await using var factory = new SpaFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/nonexistent");

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
        Assert.That(await response.Content.ReadAsStringAsync(), Does.Not.Contain("stub-spa"));
    }

    [Test]
    public async Task ClientRoute_ReturnsIndexHtml()
    {
        await using var factory = new SpaFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/problems/two-sum");

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(await response.Content.ReadAsStringAsync(), Does.Contain("stub-spa"));
    }

    [Test]
    public async Task Root_ReturnsIndexHtml()
    {
        await using var factory = new SpaFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/");

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(await response.Content.ReadAsStringAsync(), Does.Contain("stub-spa"));
    }

    [Test]
    public async Task WithoutWebRoot_ApiStillWorks_AndClientRouteIs404()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        Assert.That((await client.GetAsync("/api/health")).StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That((await client.GetAsync("/problems")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }
}
