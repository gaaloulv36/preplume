using System.Net.Http.Json;
using System.Text.Json;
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

    private static string RealContentRoot()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            if (File.Exists(Path.Combine(dir.FullName, "InterviewPrep.slnx")))
                return Path.Combine(dir.FullName, "content");
        }
        throw new InvalidOperationException("Could not locate InterviewPrep.slnx above " + AppContext.BaseDirectory);
    }

    [Test]
    public async Task Tracks_RealContent_MechanicalIsReady_WithMechanicalPlusCoreCardCount()
    {
        await using var factory = new ApiFactory(RealContentRoot());
        var catalog = factory.Services.GetRequiredService<ContentCatalog>();
        using var client = factory.CreateClient();

        var tracks = (await client.GetFromJsonAsync<JsonElement>("/api/tracks")).EnumerateArray().ToList();
        var mechanical = tracks.Single(t => t.GetProperty("id").GetString() == "mechanical");

        var sectionTrack = catalog.Sections.ToDictionary(s => s.Id, s => s.Track);
        var topicSection = catalog.Topics.ToDictionary(t => t.Id, t => t.SectionId);
        string TrackOf(QuestionCard c) => sectionTrack[topicSection[c.TopicId]];
        var mechanicalCards = catalog.Cards.Count(c => TrackOf(c) == "mechanical");
        var coreCards = catalog.Cards.Count(c => TrackOf(c) == Tracks.Core);

        Assert.That(mechanical.GetProperty("status").GetString(), Is.EqualTo("ready"));
        Assert.That(mechanical.GetProperty("features").GetArrayLength(), Is.Zero);
        Assert.That(mechanicalCards, Is.GreaterThanOrEqualTo(60));
        Assert.That(mechanical.GetProperty("cardCount").GetInt32(), Is.EqualTo(mechanicalCards + coreCards));
        Assert.That(tracks.Single(t => t.GetProperty("id").GetString() == "software").GetProperty("status").GetString(),
            Is.EqualTo("ready"));
    }

    [Test]
    public async Task Tracks_RealContent_ElectricalIsReady_WithElectricalPlusCoreCardCount()
    {
        await using var factory = new ApiFactory(RealContentRoot());
        var catalog = factory.Services.GetRequiredService<ContentCatalog>();
        using var client = factory.CreateClient();

        var tracks = (await client.GetFromJsonAsync<JsonElement>("/api/tracks")).EnumerateArray().ToList();
        var electrical = tracks.Single(t => t.GetProperty("id").GetString() == "electrical");

        var sectionTrack = catalog.Sections.ToDictionary(s => s.Id, s => s.Track);
        var topicSection = catalog.Topics.ToDictionary(t => t.Id, t => t.SectionId);
        string TrackOf(QuestionCard c) => sectionTrack[topicSection[c.TopicId]];
        var electricalCards = catalog.Cards.Count(c => TrackOf(c) == "electrical");
        var coreCards = catalog.Cards.Count(c => TrackOf(c) == Tracks.Core);

        Assert.That(electrical.GetProperty("status").GetString(), Is.EqualTo("ready"));
        Assert.That(electrical.GetProperty("features").GetArrayLength(), Is.Zero);
        Assert.That(electricalCards, Is.GreaterThanOrEqualTo(60));
        Assert.That(electrical.GetProperty("cardCount").GetInt32(), Is.EqualTo(electricalCards + coreCards));
        foreach (var id in new[] { "software", "mechanical" })
            Assert.That(tracks.Single(t => t.GetProperty("id").GetString() == id).GetProperty("status").GetString(),
                Is.EqualTo("ready"), id);
    }

    [Test]
    public async Task Tracks_RealContent_MarketingIsReady_WithMarketingPlusCoreCardCount_AndNothingIsComingSoon()
    {
        await using var factory = new ApiFactory(RealContentRoot());
        var catalog = factory.Services.GetRequiredService<ContentCatalog>();
        using var client = factory.CreateClient();

        var tracks = (await client.GetFromJsonAsync<JsonElement>("/api/tracks")).EnumerateArray().ToList();
        var marketing = tracks.Single(t => t.GetProperty("id").GetString() == "marketing");

        var sectionTrack = catalog.Sections.ToDictionary(s => s.Id, s => s.Track);
        var topicSection = catalog.Topics.ToDictionary(t => t.Id, t => t.SectionId);
        string TrackOf(QuestionCard c) => sectionTrack[topicSection[c.TopicId]];
        var marketingCards = catalog.Cards.Count(c => TrackOf(c) == "marketing");
        var coreCards = catalog.Cards.Count(c => TrackOf(c) == Tracks.Core);

        Assert.That(tracks.Select(t => t.GetProperty("status").GetString()), Is.All.EqualTo("ready"));
        Assert.That(marketing.GetProperty("features").GetArrayLength(), Is.Zero);
        Assert.That(marketingCards, Is.GreaterThanOrEqualTo(60));
        Assert.That(marketing.GetProperty("cardCount").GetInt32(), Is.EqualTo(marketingCards + coreCards));
    }
}
