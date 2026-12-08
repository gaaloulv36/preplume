using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Time.Testing;

namespace InterviewPrep.Api.Tests;

public class CardEndpointsTests
{
    private static StringContent Body(string json) => new(json, Encoding.UTF8, "application/json");

    private static async Task<List<string>> DueIds(HttpClient client, string query = "")
    {
        var due = await client.GetFromJsonAsync<JsonElement>("/api/cards/due" + query);
        return due.EnumerateArray().Select(e => e.GetProperty("id").GetString()!).ToList();
    }

    [Test]
    public async Task Review_ThenDue_CardNoLongerDueToday()
    {
        await using var factory = new ApiFactory();
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 2, 10, 0, 0, TimeSpan.Zero));
        using var client = factory.CreateClient();

        Assert.That(await DueIds(client), Is.EqualTo(new[] { "cs-async-await", "cs-value-vs-reference" }));

        var res = await client.PostAsync("/api/cards/cs-async-await/review", Body("""{"grade":"Good"}"""));
        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var state = await res.Content.ReadFromJsonAsync<JsonElement>();
        Assert.That(state.GetProperty("intervalDays").GetInt32(), Is.EqualTo(1));
        Assert.That(state.GetProperty("dueDate").GetString(), Is.EqualTo("2026-12-03"));

        Assert.That(await DueIds(client), Is.EqualTo(new[] { "cs-value-vs-reference" }));

        factory.Time.Advance(TimeSpan.FromDays(1));
        Assert.That(await DueIds(client), Is.EqualTo(new[] { "cs-async-await", "cs-value-vs-reference" }));

        var all = await client.GetFromJsonAsync<JsonElement>("/api/cards?topicId=csharp-language");
        var reviewed = all.EnumerateArray().Single(e => e.GetProperty("id").GetString() == "cs-async-await");
        Assert.That(reviewed.GetProperty("dueDate").GetString(), Is.EqualTo("2026-12-03"));
        var unseen = all.EnumerateArray().Single(e => e.GetProperty("id").GetString() == "cs-value-vs-reference");
        Assert.That(unseen.GetProperty("dueDate").ValueKind, Is.EqualTo(JsonValueKind.Null));
    }

    [Test]
    public async Task Due_OrdersByDueDateThenId_AndRespectsLimit()
    {
        await using var factory = new ApiFactory();
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 2, 10, 0, 0, TimeSpan.Zero));
        using var client = factory.CreateClient();

        await client.PostAsync("/api/cards/cs-async-await/review", Body("""{"grade":"Good"}"""));
        factory.Time.Advance(TimeSpan.FromDays(2));

        // reviewed card due 12-03 sorts before unseen (due today = 12-04)
        Assert.That(await DueIds(client), Is.EqualTo(new[] { "cs-async-await", "cs-value-vs-reference" }));
        Assert.That(await DueIds(client, "?limit=1"), Is.EqualTo(new[] { "cs-async-await" }));
        Assert.That((await DueIds(client, "?limit=0")).Count, Is.EqualTo(1));
    }

    [Test]
    public async Task ListCards_IncludesShortAnswer()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var cards = await client.GetFromJsonAsync<JsonElement>("/api/cards?kind=Technical");
        var card = cards.EnumerateArray().Single();
        Assert.That(card.GetProperty("shortAnswer").GetString(), Does.StartWith("Await pauses"));
        Assert.That(card.GetProperty("answerMarkdown").GetString(), Is.Not.Empty);
    }

    [Test]
    public async Task ListCards_FiltersByTopicAndKind()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var concept = await client.GetFromJsonAsync<JsonElement>("/api/cards?kind=Concept");
        Assert.That(concept.EnumerateArray().Select(e => e.GetProperty("id").GetString()),
            Is.EqualTo(new[] { "cs-value-vs-reference" }));
        var none = await client.GetFromJsonAsync<JsonElement>("/api/cards?topicId=kubernetes");
        Assert.That(none.GetArrayLength(), Is.EqualTo(0));
    }

    [Test]
    public async Task Review_UnknownCard_404()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var res = await client.PostAsync("/api/cards/nope/review", Body("""{"grade":"Good"}"""));
        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [TestCase("""{"grade":"Banana"}""")]
    [TestCase("""{"grade":2}""")]
    [TestCase("""{}""")]
    [TestCase("""{"grade":null}""")]
    public async Task Review_InvalidGrade_400(string json)
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var res = await client.PostAsync("/api/cards/cs-async-await/review", Body(json));
        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task Review_UsesLocalDay_NotUtcDay()
    {
        await using var factory = new ApiFactory();
        factory.Time.SetLocalTimeZone(TimeZoneInfo.CreateCustomTimeZone("plus10", TimeSpan.FromHours(10), "plus10", "plus10"));
        // 20:00Z on 12-01 is 06:00 local on 12-02.
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 1, 20, 0, 0, TimeSpan.Zero));
        using var client = factory.CreateClient();

        var res = await client.PostAsync("/api/cards/cs-async-await/review", Body("""{"grade":"Good"}"""));
        var state = await res.Content.ReadFromJsonAsync<JsonElement>();
        Assert.That(state.GetProperty("dueDate").GetString(), Is.EqualTo("2026-12-03"));

        // Local 12-03 begins at 14:00Z on 12-02.
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 2, 13, 0, 0, TimeSpan.Zero));
        Assert.That(await DueIds(client), Is.EqualTo(new[] { "cs-value-vs-reference" }));
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 2, 14, 0, 0, TimeSpan.Zero));
        Assert.That(await DueIds(client), Is.EqualTo(new[] { "cs-async-await", "cs-value-vs-reference" }));
    }

    [Test]
    public async Task DueCards_FilterBySection()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        Assert.That(await DueIds(client, "?sectionId=dotnet"), Is.EqualTo(new[] { "cs-async-await", "cs-value-vs-reference" }));
        Assert.That(await DueIds(client, "?sectionId=cloud-devops"), Is.Empty);
        Assert.That(await DueIds(client, "?sectionId=dotnet&topicId=kubernetes"), Is.Empty);
        var all = await client.GetFromJsonAsync<JsonElement>("/api/cards?sectionId=dotnet");
        Assert.That(all.GetArrayLength(), Is.EqualTo(2));
    }

    [Test]
    public async Task Cards_UnknownSection_404()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        Assert.That((await client.GetAsync("/api/cards?sectionId=nope")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
        Assert.That((await client.GetAsync("/api/cards/due?sectionId=nope")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    // ---- levels ----

    [Test]
    public async Task Cards_ExposeLevel_LowerCase_AndNoDifficulty()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var all = await client.GetFromJsonAsync<JsonElement>("/api/cards");
        var byId = all.EnumerateArray().ToDictionary(e => e.GetProperty("id").GetString()!);
        Assert.That(byId["cs-value-vs-reference"].GetProperty("level").GetString(), Is.EqualTo("junior"));
        Assert.That(byId["cs-async-await"].GetProperty("level").GetString(), Is.EqualTo("mid"));
        Assert.That(byId["cs-async-await"].TryGetProperty("difficulty", out _), Is.False);
    }

    [Test]
    public async Task Cards_FilterByLevel()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var ids = async (string q) => (await client.GetFromJsonAsync<JsonElement>("/api/cards" + q))
            .EnumerateArray().Select(e => e.GetProperty("id").GetString()).ToList();
        Assert.That(await ids("?level=junior"), Is.EqualTo(new[] { "cs-value-vs-reference" }));
        Assert.That(await ids("?level=MID&topicId=csharp-language"), Is.EqualTo(new[] { "cs-async-await" }));
        Assert.That(await ids("?level=olympian"), Is.Empty);
    }

    [Test]
    public async Task DueCards_FilterByLevel()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        Assert.That(await DueIds(client, "?level=mid"), Is.EqualTo(new[] { "cs-async-await" }));
        Assert.That(await DueIds(client, "?level=senior&sectionId=dotnet"), Is.Empty);
    }

    [TestCase("/api/cards?level=god")]
    [TestCase("/api/cards?level=Hard")]
    [TestCase("/api/cards?level=2")]
    [TestCase("/api/cards/due?level=god")]
    public async Task Cards_InvalidLevel_400(string url)
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        Assert.That((await client.GetAsync(url)).StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }
}
