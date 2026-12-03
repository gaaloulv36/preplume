using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace InterviewPrep.Api.Tests;

public class LessonEndpointsTests
{
    private static async Task<JsonElement> Progress(HttpClient client) =>
        await client.GetFromJsonAsync<JsonElement>("/api/progress");

    [Test]
    public async Task Lessons_ListOrderedWithCompletedFlag()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        await client.PostAsync("/api/soft-skills/lessons/second-lesson/complete", null);

        var list = (await client.GetFromJsonAsync<JsonElement>("/api/soft-skills/lessons")).EnumerateArray().ToList();

        Assert.That(list.Select(l => l.GetProperty("id").GetString()), Is.EqualTo(new[] { "first-lesson", "second-lesson" }));
        Assert.That(list.Select(l => l.GetProperty("completed").GetBoolean()), Is.EqualTo(new[] { false, true }));
        Assert.That(list[0].GetProperty("minutes").GetInt32(), Is.EqualTo(5));
        Assert.That(list[0].GetProperty("relatedTopicIds").EnumerateArray().Single().GetString(), Is.EqualTo("csharp-language"));
        Assert.That(list[0].TryGetProperty("markdown", out _), Is.False);
    }

    [Test]
    public async Task Lesson_Detail_HasMarkdownAndNeighbours()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var first = await client.GetFromJsonAsync<JsonElement>("/api/soft-skills/lessons/first-lesson");
        Assert.That(first.GetProperty("markdown").GetString(), Does.Contain("First body"));
        Assert.That(first.GetProperty("nextId").GetString(), Is.EqualTo("second-lesson"));
        Assert.That(first.TryGetProperty("prevId", out var prev) ? prev.ValueKind : JsonValueKind.Null, Is.EqualTo(JsonValueKind.Null));

        var second = await client.GetFromJsonAsync<JsonElement>("/api/soft-skills/lessons/second-lesson");
        Assert.That(second.GetProperty("prevId").GetString(), Is.EqualTo("first-lesson"));
        Assert.That(second.TryGetProperty("nextId", out var next) ? next.ValueKind : JsonValueKind.Null, Is.EqualTo(JsonValueKind.Null));
    }

    [Test]
    public async Task Lesson_Unknown_404()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        Assert.That((await client.GetAsync("/api/soft-skills/lessons/nope")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
        Assert.That((await client.PostAsync("/api/soft-skills/lessons/nope/complete", null)).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
        Assert.That((await client.DeleteAsync("/api/soft-skills/lessons/nope/complete")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task Complete_Twice_Idempotent()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        Assert.That((await client.PostAsync("/api/soft-skills/lessons/first-lesson/complete", null)).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        factory.Time.Advance(TimeSpan.FromDays(3));
        Assert.That((await client.PostAsync("/api/soft-skills/lessons/first-lesson/complete", null)).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var p = await Progress(client);
        Assert.That(p.GetProperty("lessons").GetProperty("completed").GetInt32(), Is.EqualTo(1));
        // original timestamp kept: completion day is still the first day, so streak is 0 three days later
        Assert.That(p.GetProperty("streakDays").GetInt32(), Is.EqualTo(0));
    }

    [Test]
    public async Task Uncomplete_RemovesFlag()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        await client.PostAsync("/api/soft-skills/lessons/first-lesson/complete", null);

        Assert.That((await client.DeleteAsync("/api/soft-skills/lessons/first-lesson/complete")).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));
        Assert.That((await client.DeleteAsync("/api/soft-skills/lessons/first-lesson/complete")).StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var list = (await client.GetFromJsonAsync<JsonElement>("/api/soft-skills/lessons")).EnumerateArray().ToList();
        Assert.That(list.All(l => !l.GetProperty("completed").GetBoolean()));
    }

    [Test]
    public async Task Progress_CountsLessons()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var before = (await Progress(client)).GetProperty("lessons");
        Assert.That(before.GetProperty("completed").GetInt32(), Is.EqualTo(0));
        Assert.That(before.GetProperty("total").GetInt32(), Is.EqualTo(2));

        await client.PostAsync("/api/soft-skills/lessons/first-lesson/complete", null);

        Assert.That((await Progress(client)).GetProperty("lessons").GetProperty("completed").GetInt32(), Is.EqualTo(1));
    }

    [Test]
    public async Task Streak_CountsLessonCompletion()
    {
        await using var factory = new ApiFactory();
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 2, 10, 0, 0, TimeSpan.Zero));
        using var client = factory.CreateClient();
        Assert.That((await Progress(client)).GetProperty("streakDays").GetInt32(), Is.EqualTo(0));

        await client.PostAsync("/api/soft-skills/lessons/first-lesson/complete", null);
        Assert.That((await Progress(client)).GetProperty("streakDays").GetInt32(), Is.EqualTo(1));

        factory.Time.Advance(TimeSpan.FromDays(1));
        await client.PostAsync("/api/soft-skills/lessons/second-lesson/complete", null);
        Assert.That((await Progress(client)).GetProperty("streakDays").GetInt32(), Is.EqualTo(2));
    }
}
