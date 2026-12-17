using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using InterviewPrep.Infrastructure.Data;
using Microsoft.Extensions.DependencyInjection;

namespace InterviewPrep.Api.Tests;

public class SectionEndpointsTests
{
    [Test]
    public async Task Sections_ReturnsAllInOrderWithStats()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var sections = (await client.GetFromJsonAsync<JsonElement>("/api/sections")).EnumerateArray().ToList();

        Assert.That(sections.Select(s => s.GetProperty("id").GetString()), Is.EqualTo(new[] { "dotnet", "cloud-devops" }));
        var dotnet = sections[0];
        Assert.That(dotnet.GetProperty("icon").GetString(), Is.EqualTo("code-2"));
        var stats = dotnet.GetProperty("stats");
        Assert.That(stats.GetProperty("cards").GetInt32(), Is.EqualTo(2));
        Assert.That(stats.GetProperty("reviewed").GetInt32(), Is.EqualTo(0));
        Assert.That(stats.GetProperty("dueToday").GetInt32(), Is.EqualTo(2));
        var topic = dotnet.GetProperty("topics").EnumerateArray().Single();
        Assert.That(topic.GetProperty("id").GetString(), Is.EqualTo("csharp-language"));
        Assert.That(topic.GetProperty("profileWeight").GetInt32(), Is.EqualTo(3));
        Assert.That(topic.GetProperty("stats").GetProperty("cards").GetInt32(), Is.EqualTo(2));
    }

    [Test]
    public async Task Section_ById_IsCaseInsensitive_AndUnknown404()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var ok = await client.GetFromJsonAsync<JsonElement>("/api/sections/DotNet");
        Assert.That(ok.GetProperty("id").GetString(), Is.EqualTo("dotnet"));
        Assert.That((await client.GetAsync("/api/sections/nope")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task Section_Unknown_404()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        Assert.That((await client.GetAsync("/api/sections/does-not-exist")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task Section_NoCards_MasteryZeroNotNaN()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var s = await client.GetFromJsonAsync<JsonElement>("/api/sections/cloud-devops");
        var stats = s.GetProperty("stats");
        Assert.That(stats.GetProperty("cards").GetInt32(), Is.EqualTo(0));
        Assert.That(stats.GetProperty("masteryPercent").GetInt32(), Is.EqualTo(0));
    }

    [Test]
    public async Task Mastery_CountsIntervalAtLeast6()
    {
        await using var factory = new ApiFactory();
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 2, 10, 0, 0, TimeSpan.Zero));
        using var client = factory.CreateClient();
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var now = factory.Time.GetUtcNow().UtcDateTime;
            db.ReviewStates.AddRange(
                new ReviewStateEntity { UserId = TestUser.DefaultId, CardId = "cs-async-await", EaseFactor = 2.5, Repetitions = 3, IntervalDays = 6, DueDate = new DateOnly(2026, 12, 8), LastReviewedUtc = now },
                new ReviewStateEntity { UserId = TestUser.DefaultId, CardId = "cs-value-vs-reference", EaseFactor = 2.5, Repetitions = 1, IntervalDays = 1, DueDate = new DateOnly(2026, 12, 3), LastReviewedUtc = now });
            await db.SaveChangesAsync();
        }

        var stats = (await client.GetFromJsonAsync<JsonElement>("/api/sections/dotnet")).GetProperty("stats");
        Assert.That(stats.GetProperty("mastered").GetInt32(), Is.EqualTo(1));
        Assert.That(stats.GetProperty("reviewed").GetInt32(), Is.EqualTo(2));
        Assert.That(stats.GetProperty("dueToday").GetInt32(), Is.EqualTo(0));
        Assert.That(stats.GetProperty("masteryPercent").GetInt32(), Is.EqualTo(50));
    }

    [Test]
    public async Task Stats_IncludeLevelMix()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var s = await client.GetFromJsonAsync<JsonElement>("/api/sections/dotnet");
        var levels = s.GetProperty("stats").GetProperty("levels");
        Assert.That(levels.GetProperty("junior").GetInt32(), Is.EqualTo(1));
        Assert.That(levels.GetProperty("mid").GetInt32(), Is.EqualTo(1));
        Assert.That(levels.GetProperty("senior").GetInt32(), Is.EqualTo(0));
        Assert.That(levels.GetProperty("olympian").GetInt32(), Is.EqualTo(0));
        var topic = s.GetProperty("topics").EnumerateArray().Single(t => t.GetProperty("id").GetString() == "csharp-language");
        Assert.That(topic.GetProperty("stats").GetProperty("levels").GetProperty("mid").GetInt32(), Is.EqualTo(1));
    }
}
