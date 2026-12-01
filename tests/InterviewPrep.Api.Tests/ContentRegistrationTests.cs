using InterviewPrep.Core.Content;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace InterviewPrep.Api.Tests;

public class ContentRegistrationTests
{
    [Test]
    public async Task Catalog_IsLoadedFromConfiguredFixtureRoot()
    {
        await using var factory = new ApiFactory();
        var catalog = factory.Services.GetRequiredService<ContentCatalog>();

        Assert.That(catalog.Topics, Has.Count.EqualTo(2));
        Assert.That(catalog.FindProblem("two-sum"), Is.Not.Null);
    }

    [Test]
    public async Task Catalog_DefaultRoot_LoadsRealContentTree()
    {
        // Keep the real content tree but never touch the real on-disk database.
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.UseSetting("ConnectionStrings:Default", "Data Source=:memory:"));
        var catalog = factory.Services.GetRequiredService<ContentCatalog>();

        Assert.That(catalog.Topics, Is.Not.Empty);
    }
}
