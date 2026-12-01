using InterviewPrep.Core.Content;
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
        await using var factory = new WebApplicationFactory<Program>();
        var catalog = factory.Services.GetRequiredService<ContentCatalog>();

        Assert.That(catalog.Topics, Is.Not.Empty);
    }
}
