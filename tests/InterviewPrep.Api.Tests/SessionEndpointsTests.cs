using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using InterviewPrep.Core.Execution;
using InterviewPrep.Infrastructure.Data;
using Microsoft.Extensions.DependencyInjection;

namespace InterviewPrep.Api.Tests;

public class SessionEndpointsTests
{
    private static async Task<JsonElement> Create(HttpClient client, object body)
    {
        var res = await client.PostAsJsonAsync("/api/sessions", body);
        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        return await res.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task Seed(ApiFactory factory, Action<AppDbContext> seed)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        seed(db);
        await db.SaveChangesAsync();
    }

    private static async Task<int> Streak(HttpClient client) =>
        (await client.GetFromJsonAsync<JsonElement>("/api/progress")).GetProperty("streakDays").GetInt32();

    [Test]
    public async Task CreateSession_FromJobDescription_UsesMatchedTopics()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var s = await Create(client, new { jobDescription = "Senior C# developer with Kubernetes", questionCount = 5 });
        var qs = s.GetProperty("questions").EnumerateArray().ToList();
        Assert.That(qs.Count, Is.EqualTo(2));
        Assert.That(qs.Select(q => q.GetProperty("topicId").GetString()), Has.All.EqualTo("csharp-language"));
        Assert.That(qs[0].TryGetProperty("answerMarkdown", out _), Is.False);
        Assert.That(s.GetProperty("endsUtc").GetDateTime() - s.GetProperty("startedUtc").GetDateTime(),
            Is.EqualTo(TimeSpan.FromMinutes(45)));
    }

    [Test]
    public async Task CreateSession_NoTopicsNoJd_400()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var res = await client.PostAsJsonAsync("/api/sessions", new { questionCount = 5 });
        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        res = await client.PostAsJsonAsync("/api/sessions", new { topicIds = new[] { "csharp-language" }, questionCount = 31 });
        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        res = await client.PostAsJsonAsync("/api/sessions", new { topicIds = new[] { "csharp-language" }, minutes = 4 });
        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task Answer_RevealsModelAnswer()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var s = await Create(client, new { topicIds = new[] { "csharp-language" } });
        var id = s.GetProperty("id").GetString();
        var cardId = s.GetProperty("questions")[0].GetProperty("cardId").GetString();

        var res = await client.PostAsJsonAsync($"/api/sessions/{id}/answers", new { cardId, answerText = "my answer", selfScore = 3 });
        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var body = await res.Content.ReadFromJsonAsync<JsonElement>();
        Assert.That(body.GetProperty("answerMarkdown").GetString(), Is.Not.Empty);
        Assert.That(body.GetProperty("shortAnswer").GetString(), Is.Not.Empty);

        var again = await client.PostAsJsonAsync($"/api/sessions/{id}/answers", new { cardId, answerText = "x", selfScore = 1 });
        Assert.That(again.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));
        var bad = await client.PostAsJsonAsync($"/api/sessions/{id}/answers", new { cardId, answerText = "x", selfScore = 5 });
        Assert.That(bad.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var detail = await client.GetFromJsonAsync<JsonElement>($"/api/sessions/{id}");
        Assert.That(detail.GetProperty("answers").GetArrayLength(), Is.EqualTo(1));
        Assert.That(detail.GetProperty("topicIds").EnumerateArray().Select(t => t.GetString()), Is.EqualTo(new[] { "csharp-language" }));
        Assert.That(detail.GetProperty("averageScore").GetDouble(), Is.EqualTo(3.0));
        Assert.That((await client.GetAsync($"/api/sessions/{Guid.NewGuid()}")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task Answer_AfterEnd_FlaggedLate_AndHistoryListed()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var s = await Create(client, new { topicIds = new[] { "csharp-language" }, minutes = 5 });
        var id = s.GetProperty("id").GetString();
        var cardId = s.GetProperty("questions")[0].GetProperty("cardId").GetString();
        factory.Time.Advance(TimeSpan.FromMinutes(6));
        var res = await client.PostAsJsonAsync($"/api/sessions/{id}/answers", new { cardId, answerText = "late", selfScore = 2 });
        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var detail = await client.GetFromJsonAsync<JsonElement>($"/api/sessions/{id}");
        Assert.That(detail.GetProperty("answers")[0].GetProperty("late").GetBoolean(), Is.True);

        var list = await client.GetFromJsonAsync<JsonElement>("/api/sessions");
        Assert.That(list.GetArrayLength(), Is.EqualTo(1));
        Assert.That(list[0].GetProperty("answeredCount").GetInt32(), Is.EqualTo(1));
        Assert.That(list[0].GetProperty("questionCount").GetInt32(), Is.EqualTo(2));
    }

    [Test]
    public async Task Answer_CardNotInSession_400()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var s = await Create(client, new { topicIds = new[] { "csharp-language" }, questionCount = 1 });
        var id = s.GetProperty("id").GetString();
        var res = await client.PostAsJsonAsync($"/api/sessions/{id}/answers", new { cardId = "nope", answerText = "x", selfScore = 1 });
        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        var missing = await client.PostAsJsonAsync($"/api/sessions/{Guid.NewGuid()}/answers", new { cardId = "nope", answerText = "x", selfScore = 1 });
        Assert.That(missing.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task Progress_CountsReviewsAndSolved()
    {
        await using var factory = new ApiFactory();
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 2, 10, 0, 0, TimeSpan.Zero));
        using var client = factory.CreateClient();
        await client.PostAsJsonAsync("/api/cards/cs-async-await/review", new { grade = "Good" });
        var s = await Create(client, new { topicIds = new[] { "csharp-language" } });
        var id = s.GetProperty("id").GetString();
        var cardId = s.GetProperty("questions")[0].GetProperty("cardId").GetString();
        await client.PostAsJsonAsync($"/api/sessions/{id}/answers", new { cardId, answerText = "a", selfScore = 4 });

        var p = await client.GetFromJsonAsync<JsonElement>("/api/progress");
        var topics = p.GetProperty("topics").EnumerateArray().ToDictionary(t => t.GetProperty("topicId").GetString()!);
        var cs = topics["csharp-language"];
        Assert.That(cs.GetProperty("cardsTotal").GetInt32(), Is.EqualTo(2));
        Assert.That(cs.GetProperty("cardsReviewed").GetInt32(), Is.EqualTo(1));
        Assert.That(cs.GetProperty("dueToday").GetInt32(), Is.EqualTo(1));
        Assert.That(cs.GetProperty("avgSelfScore").GetDouble(), Is.EqualTo(4.0));
        Assert.That(topics["kubernetes"].GetProperty("avgSelfScore").ValueKind, Is.EqualTo(JsonValueKind.Null));

        await Seed(factory, db =>
        {
            var now = factory.Time.GetUtcNow().UtcDateTime;
            db.Submissions.AddRange(
                new Submission { UserId = TestUser.DefaultId, ProblemId = "two-sum", Code = "x", Status = RunStatus.Failed, CreatedUtc = now },
                new Submission { UserId = TestUser.DefaultId, ProblemId = "two-sum", Code = "x", Status = RunStatus.Passed, CreatedUtc = now },
                new Submission { UserId = TestUser.DefaultId, ProblemId = "two-sum", Code = "y", Status = RunStatus.Passed, CreatedUtc = now },
                new Submission { UserId = TestUser.DefaultId, ProblemId = "is-even", Code = "x", Status = RunStatus.Failed, CreatedUtc = now });
        });
        p = await client.GetFromJsonAsync<JsonElement>("/api/progress");
        var sections = p.GetProperty("problems").EnumerateArray().ToDictionary(e => e.GetProperty("section").GetString()!);
        Assert.That(sections["algorithms"].GetProperty("total").GetInt32(), Is.EqualTo(1));
        Assert.That(sections["algorithms"].GetProperty("solved").GetInt32(), Is.EqualTo(1));
        Assert.That(sections["dotnet-internals"].GetProperty("total").GetInt32(), Is.EqualTo(1));
        Assert.That(sections["dotnet-internals"].GetProperty("solved").GetInt32(), Is.EqualTo(0));
    }

    [Test]
    public async Task Progress_StreakCountsConsecutiveDays()
    {
        await using var factory = new ApiFactory();
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 2, 10, 0, 0, TimeSpan.Zero));
        using var client = factory.CreateClient();

        Assert.That(await Streak(client), Is.EqualTo(0));

        var s = await Create(client, new { topicIds = new[] { "csharp-language" }, minutes = 120 });
        var id = s.GetProperty("id").GetString();
        var cards = s.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("cardId").GetString()).ToList();
        await client.PostAsJsonAsync($"/api/sessions/{id}/answers", new { cardId = cards[0], answerText = "a", selfScore = 1 });
        Assert.That(await Streak(client), Is.EqualTo(1));

        // next day: nothing yet today -> streak still counts from yesterday
        factory.Time.Advance(TimeSpan.FromDays(1));
        Assert.That(await Streak(client), Is.EqualTo(1));
        await client.PostAsJsonAsync($"/api/sessions/{id}/answers", new { cardId = cards[1], answerText = "b", selfScore = 1 });
        Assert.That(await Streak(client), Is.EqualTo(2));

        // gap breaks it
        factory.Time.Advance(TimeSpan.FromDays(2));
        Assert.That(await Streak(client), Is.EqualTo(0));
    }

    [Test]
    public async Task Progress_StreakCombinesReviewAndSubmission()
    {
        await using var factory = new ApiFactory();
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 1, 10, 0, 0, TimeSpan.Zero));
        using var client = factory.CreateClient();
        await client.PostAsJsonAsync("/api/cards/cs-async-await/review", new { grade = "Good" });
        factory.Time.Advance(TimeSpan.FromDays(1));
        await Seed(factory, db => db.Submissions.Add(new Submission
        {
            UserId = TestUser.DefaultId, ProblemId = "two-sum", Code = "x", Status = RunStatus.Failed, CreatedUtc = factory.Time.GetUtcNow().UtcDateTime,
        }));
        Assert.That(await Streak(client), Is.EqualTo(2));
    }

    [Test]
    public async Task Progress_StreakUsesLocalDays()
    {
        await using var factory = new ApiFactory();
        factory.Time.SetLocalTimeZone(TimeZoneInfo.CreateCustomTimeZone("plus10", TimeSpan.FromHours(10), "plus10", "plus10"));
        // Local days: 13:00Z 12-01 = 23:00 local 12-01; 15:00Z 12-01 = 01:00 local 12-02. Same UTC day.
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 1, 13, 0, 0, TimeSpan.Zero));
        using var client = factory.CreateClient();
        await client.PostAsJsonAsync("/api/cards/cs-async-await/review", new { grade = "Good" });
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 1, 15, 0, 0, TimeSpan.Zero));
        await client.PostAsJsonAsync("/api/cards/cs-value-vs-reference/review", new { grade = "Good" });
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 1, 20, 0, 0, TimeSpan.Zero));
        Assert.That(await Streak(client), Is.EqualTo(2));
    }

    [Test]
    public async Task Progress_IncludesSections()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var p = await client.GetFromJsonAsync<JsonElement>("/api/progress");
        var sections = p.GetProperty("sections").EnumerateArray().ToList();
        Assert.That(sections.Select(s => s.GetProperty("id").GetString()), Is.EqualTo(new[] { "dotnet", "cloud-devops" }));
        Assert.That(sections[0].GetProperty("name").GetString(), Is.EqualTo(".NET & C#"));
        Assert.That(sections[0].GetProperty("icon").GetString(), Is.EqualTo("code-2"));
        Assert.That(sections[0].GetProperty("stats").GetProperty("cards").GetInt32(), Is.EqualTo(2));
    }

    // ---- levels ----

    [Test]
    public async Task CreateSession_AtLevel_EnoughCards_UsesOnlyThatLevel()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var s = await Create(client, new { topicIds = new[] { "csharp-language" }, questionCount = 1, level = "mid" });
        var qs = s.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("cardId").GetString()).ToList();
        Assert.That(qs, Is.EqualTo(new[] { "cs-async-await" }));
        Assert.That(s.GetProperty("levelFilled").GetBoolean(), Is.False);
    }

    [Test]
    public async Task CreateSession_AtLevel_TooFew_FillsFromAdjacent_AndSaysSo()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var s = await Create(client, new { topicIds = new[] { "csharp-language" }, questionCount = 2, level = "junior" });
        var qs = s.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("cardId").GetString()).ToList();
        Assert.That(qs, Is.EqualTo(new[] { "cs-value-vs-reference", "cs-async-await" }));
        Assert.That(s.GetProperty("levelFilled").GetBoolean(), Is.True);

        // Nothing at the level at all: still a session, all filled from the nearest levels.
        s = await Create(client, new { topicIds = new[] { "csharp-language" }, questionCount = 1, level = "olympian" });
        Assert.That(s.GetProperty("questions")[0].GetProperty("cardId").GetString(), Is.EqualTo("cs-async-await"));
        Assert.That(s.GetProperty("levelFilled").GetBoolean(), Is.True);
    }

    [Test]
    public async Task CreateSession_WithoutLevel_BehavesAsBefore()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        foreach (object body in new object[]
                 {
                     new { topicIds = new[] { "csharp-language" }, questionCount = 5 },
                     new { topicIds = new[] { "csharp-language" }, questionCount = 5, level = (string?)null },
                 })
        {
            var s = await Create(client, body);
            Assert.That(s.GetProperty("questions").GetArrayLength(), Is.EqualTo(2));
            Assert.That(s.GetProperty("levelFilled").GetBoolean(), Is.False);
            var detail = await client.GetFromJsonAsync<JsonElement>($"/api/sessions/{s.GetProperty("id").GetString()}");
            Assert.That(detail.GetProperty("questions").GetArrayLength(), Is.EqualTo(2));
        }
    }

    [TestCase("\"god\"")]
    [TestCase("\"Hard\"")]
    [TestCase("\"\"")]
    [TestCase("3")]
    public async Task CreateSession_InvalidLevel_400(string level)
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var body = new StringContent($$"""{ "topicIds": ["csharp-language"], "level": {{level}} }""",
            System.Text.Encoding.UTF8, "application/json");
        var res = await client.PostAsync("/api/sessions", body);
        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }
}
