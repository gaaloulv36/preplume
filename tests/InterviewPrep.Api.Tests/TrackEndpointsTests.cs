using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using InterviewPrep.Infrastructure.Data;
using Microsoft.Extensions.DependencyInjection;

namespace InterviewPrep.Api.Tests;

/// <summary>
/// Fields (tracks) over the TracksContent fixture: dotnet (software), soft (core) and statics (mechanical, coming soon).
/// Cards: cs-1, cs-2 (csharp-language), b-1 (behavioral), m-1, m-2 (beam-bending).
/// </summary>
public class TrackEndpointsTests
{
    private static ApiFactory Factory() => new(ApiFactory.TracksContentRoot);

    private static async Task<List<string>> Ids(HttpClient client, string url, string property = "id") =>
        (await client.GetFromJsonAsync<JsonElement>(url)).EnumerateArray()
            .Select(e => e.GetProperty(property).GetString()!).ToList();

    private static Task<HttpResponseMessage> Send(HttpClient client, string method, string url) => method switch
    {
        "GET" => client.GetAsync(url),
        "POST /api/sessions" => client.PostAsJsonAsync(url, new { topicIds = new[] { "csharp-language" }, questionCount = 1 }),
        "POST /api/match" => client.PostAsJsonAsync(url, new { jobDescription = "C# and beams" }),
        _ => throw new ArgumentOutOfRangeException(nameof(method)),
    };

    public static IEnumerable<TestCaseData> FilteredEndpoints()
    {
        (string Method, string Path)[] endpoints =
        [
            ("GET", "/api/sections"),
            ("GET", "/api/cards"),
            ("GET", "/api/cards/due"),
            ("GET", "/api/progress"),
            ("POST /api/sessions", "/api/sessions"),
            ("POST /api/match", "/api/match"),
        ];
        foreach (var (method, path) in endpoints)
        {
            yield return new TestCaseData(method, path, "mechanical", "coming soon").SetArgDisplayNames(path, "coming-soon");
            yield return new TestCaseData(method, path, "chemistry", "track must be one of: software").SetArgDisplayNames(path, "unknown");
            yield return new TestCaseData(method, path, "", "track must be one of: software").SetArgDisplayNames(path, "empty");
        }
    }

    [TestCaseSource(nameof(FilteredEndpoints))]
    public async Task FilteredEndpoint_UnknownOrComingSoonTrack_Is400(string method, string path, string track, string error)
    {
        await using var factory = Factory();
        using var client = factory.CreateClient();

        var res = await Send(client, method, $"{path}?track={track}");

        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        var body = await res.Content.ReadFromJsonAsync<JsonElement>();
        Assert.That(body.GetProperty("error").GetString(), Does.Contain(error));
    }

    [Test]
    public async Task Tracks_ListsEveryTrackWithCounts()
    {
        await using var factory = Factory();
        using var client = factory.CreateClient();
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.ReviewStates.Add(new ReviewStateEntity
            {
                UserId = TestUser.DefaultId, CardId = "cs-1", EaseFactor = 2.5, Repetitions = 1, IntervalDays = 30, DueDate = new DateOnly(2030, 1, 1),
                LastReviewedUtc = factory.Time.GetUtcNow().UtcDateTime,
            });
            await db.SaveChangesAsync();
        }

        var tracks = (await client.GetFromJsonAsync<JsonElement>("/api/tracks")).EnumerateArray().ToList();

        Assert.That(tracks.Select(t => t.GetProperty("id").GetString()), Is.EqualTo(new[] { "software", "mechanical" }));
        var software = tracks[0];
        Assert.That(software.GetProperty("name").GetString(), Is.EqualTo("Software Engineering"));
        Assert.That(software.GetProperty("icon").GetString(), Is.EqualTo("code-2"));
        Assert.That(software.GetProperty("accent").GetString(), Is.EqualTo("violet"));
        Assert.That(software.GetProperty("description").GetString(), Is.Not.Empty);
        Assert.That(software.GetProperty("features").EnumerateArray().Select(f => f.GetString()),
            Is.EqualTo(new[] { "codeJudge", "ilExplorer" }));
        Assert.That(software.GetProperty("status").GetString(), Is.EqualTo("ready"));
        Assert.That(software.GetProperty("cardCount").GetInt32(), Is.EqualTo(3), "cs-1, cs-2 and the core b-1");
        Assert.That(software.GetProperty("dueCount").GetInt32(), Is.EqualTo(2), "cs-1 is not due");

        var mechanical = tracks[1];
        Assert.That(mechanical.GetProperty("status").GetString(), Is.EqualTo("coming-soon"));
        Assert.That(mechanical.GetProperty("features").GetArrayLength(), Is.EqualTo(0));
        Assert.That(mechanical.GetProperty("cardCount").GetInt32(), Is.EqualTo(0));
        Assert.That(mechanical.GetProperty("dueCount").GetInt32(), Is.EqualTo(0));
    }

    [Test]
    public async Task Sections_FilteredByTrack_IncludeCore()
    {
        await using var factory = Factory();
        using var client = factory.CreateClient();

        Assert.That(await Ids(client, "/api/sections"), Is.EqualTo(new[] { "dotnet", "soft", "statics" }));
        Assert.That(await Ids(client, "/api/sections?track=software"), Is.EqualTo(new[] { "dotnet", "soft" }));
        Assert.That(await Ids(client, "/api/sections?track=SOFTWARE"), Is.EqualTo(new[] { "dotnet", "soft" }));
        var sections = await client.GetFromJsonAsync<JsonElement>("/api/sections");
        Assert.That(sections[1].GetProperty("track").GetString(), Is.EqualTo("core"));
    }

    [Test]
    public async Task Cards_FilteredByTrack_IncludeCore()
    {
        await using var factory = Factory();
        using var client = factory.CreateClient();

        Assert.That(await Ids(client, "/api/cards"), Is.EqualTo(new[] { "m-1", "m-2", "b-1", "cs-1", "cs-2" }));
        Assert.That(await Ids(client, "/api/cards?track=software"), Is.EqualTo(new[] { "b-1", "cs-1", "cs-2" }));
        Assert.That(await Ids(client, "/api/cards?track=software&sectionId=statics"), Is.Empty);
        Assert.That(await Ids(client, "/api/cards?track=software&level=mid"), Is.EqualTo(new[] { "cs-2" }));
    }

    [Test]
    public async Task DueCards_FilteredByTrack_IncludeCore()
    {
        await using var factory = Factory();
        using var client = factory.CreateClient();

        Assert.That(await Ids(client, "/api/cards/due"), Is.EquivalentTo(new[] { "b-1", "m-1", "m-2", "cs-1", "cs-2" }));
        Assert.That(await Ids(client, "/api/cards/due?track=software"), Is.EqualTo(new[] { "b-1", "cs-1", "cs-2" }));
        Assert.That(await Ids(client, "/api/cards/due?track=software&limit=1"), Is.EqualTo(new[] { "b-1" }));
    }

    [Test]
    public async Task Progress_FilteredByTrack_IncludesCore_AndKeepsGlobalParts()
    {
        await using var factory = Factory();
        using var client = factory.CreateClient();

        var all = await client.GetFromJsonAsync<JsonElement>("/api/progress");
        Assert.That(all.GetProperty("topics").EnumerateArray().Select(t => t.GetProperty("topicId").GetString()),
            Is.EqualTo(new[] { "csharp-language", "behavioral", "beam-bending" }));
        Assert.That(all.GetProperty("sections").EnumerateArray().Select(s => s.GetProperty("id").GetString()),
            Is.EqualTo(new[] { "dotnet", "soft", "statics" }));

        var software = await client.GetFromJsonAsync<JsonElement>("/api/progress?track=software");
        Assert.That(software.GetProperty("topics").EnumerateArray().Select(t => t.GetProperty("topicId").GetString()),
            Is.EqualTo(new[] { "csharp-language", "behavioral" }));
        Assert.That(software.GetProperty("sections").EnumerateArray().Select(s => s.GetProperty("id").GetString()),
            Is.EqualTo(new[] { "dotnet", "soft" }));
        Assert.That(software.GetProperty("problems").ToString(), Is.EqualTo(all.GetProperty("problems").ToString()),
            "software has the code judge");
        Assert.That(software.GetProperty("lessons").ToString(), Is.EqualTo(all.GetProperty("lessons").ToString()));
        Assert.That(software.GetProperty("streakDays").GetInt32(), Is.EqualTo(all.GetProperty("streakDays").GetInt32()));
    }

    [Test]
    public async Task CreateSession_FilteredByTrack_DropsTopicsOutsideTheTrack()
    {
        await using var factory = Factory();
        using var client = factory.CreateClient();

        var res = await client.PostAsJsonAsync("/api/sessions?track=software",
            new { topicIds = new[] { "csharp-language", "beam-bending" }, questionCount = 10 });
        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var s = await res.Content.ReadFromJsonAsync<JsonElement>();
        Assert.That(s.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("topicId").GetString()),
            Has.All.EqualTo("csharp-language"));
        var detail = await client.GetFromJsonAsync<JsonElement>($"/api/sessions/{s.GetProperty("id").GetString()}");
        Assert.That(detail.GetProperty("topicIds").EnumerateArray().Select(t => t.GetString()),
            Is.EqualTo(new[] { "csharp-language" }));

        var onlyOther = await client.PostAsJsonAsync("/api/sessions?track=software",
            new { topicIds = new[] { "beam-bending" }, questionCount = 5 });
        Assert.That(onlyOther.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

        var fromJd = await client.PostAsJsonAsync("/api/sessions?track=software",
            new { jobDescription = "C# and beams, bending moment", questionCount = 10 });
        var jdTopics = (await fromJd.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("questions")
            .EnumerateArray().Select(q => q.GetProperty("topicId").GetString()).Distinct().ToList();
        Assert.That(jdTopics, Is.EquivalentTo(new[] { "csharp-language", "behavioral" }));
    }

    [Test]
    public async Task CreateSession_WithoutTrack_IsUnfiltered_AndOpensWithoutTrack()
    {
        await using var factory = Factory();
        using var client = factory.CreateClient();

        var res = await client.PostAsJsonAsync("/api/sessions", new { topicIds = new[] { "beam-bending" }, questionCount = 5 });
        Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var id = (await res.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString();

        var detail = await client.GetFromJsonAsync<JsonElement>($"/api/sessions/{id}");
        Assert.That(detail.GetProperty("questions").GetArrayLength(), Is.EqualTo(2));
        var answer = await client.PostAsJsonAsync($"/api/sessions/{id}/answers", new { cardId = "m-1", answerText = "x", selfScore = 2 });
        Assert.That(answer.StatusCode, Is.EqualTo(HttpStatusCode.OK));
    }

    [Test]
    public async Task Match_FilteredByTrack_ScoresOnlyTrackAndCoreTopics()
    {
        await using var factory = Factory();
        using var client = factory.CreateClient();
        var body = new { jobDescription = "C# and beams. Teamwork matters." };

        var all = await (await client.PostAsJsonAsync("/api/match", body)).Content.ReadFromJsonAsync<JsonElement>();
        Assert.That(all.GetProperty("gaps").EnumerateArray().Select(g => g.GetProperty("topicId").GetString()),
            Is.EqualTo(new[] { "beam-bending" }));
        Assert.That(all.GetProperty("coveragePercent").GetInt32(), Is.EqualTo(67));

        var software = await (await client.PostAsJsonAsync("/api/match?track=software", body)).Content.ReadFromJsonAsync<JsonElement>();
        Assert.That(software.GetProperty("strengths").EnumerateArray().Select(g => g.GetProperty("topicId").GetString()),
            Is.EquivalentTo(new[] { "csharp-language", "behavioral" }));
        Assert.That(software.GetProperty("gaps").GetArrayLength(), Is.EqualTo(0));
        Assert.That(software.GetProperty("studyTopicIds").EnumerateArray().Select(t => t.GetString()),
            Does.Not.Contain("beam-bending"));
        Assert.That(software.GetProperty("coveragePercent").GetInt32(), Is.EqualTo(100));
    }

    [Test]
    public async Task Rewards_AndRanks_AreNeverFiltered()
    {
        await using var factory = Factory();
        using var client = factory.CreateClient();
        // A mechanical card still pays global XP.
        var review = await client.PostAsJsonAsync("/api/cards/m-1/review", new { grade = "Good" });
        Assert.That(review.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var plain = await client.GetStringAsync("/api/rewards");
        Assert.That(JsonDocument.Parse(plain).RootElement.GetProperty("totalXp").GetInt32(), Is.GreaterThan(0));
        foreach (var track in new[] { "software", "mechanical", "chemistry" })
        {
            var res = await client.GetAsync($"/api/rewards?track={track}");
            Assert.That(res.StatusCode, Is.EqualTo(HttpStatusCode.OK), track);
            Assert.That(await res.Content.ReadAsStringAsync(), Is.EqualTo(plain), track);
            Assert.That((await client.GetAsync($"/api/ranks?track={track}")).StatusCode, Is.EqualTo(HttpStatusCode.OK));
        }
    }

    [Test]
    public async Task DefaultFixture_NoTrack_IsUnchanged_AndSoftwareCoversEverything()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        Assert.That(await Ids(client, "/api/sections?track=software"), Is.EqualTo(await Ids(client, "/api/sections")));
        Assert.That(await Ids(client, "/api/cards?track=software"), Is.EqualTo(await Ids(client, "/api/cards")));
    }

    /// <summary>A copy of the TracksContent fixture where mechanical is ready too (no features).</summary>
    private static string TwoReadyContentRoot()
    {
        var root = Path.Combine(Path.GetTempPath(), "preplume-two-ready-" + Guid.NewGuid().ToString("N"));
        foreach (var file in Directory.EnumerateFiles(ApiFactory.TracksContentRoot, "*", SearchOption.AllDirectories))
        {
            var target = Path.Combine(root, Path.GetRelativePath(ApiFactory.TracksContentRoot, file));
            Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            File.Copy(file, target);
        }
        var tracks = Path.Combine(root, "tracks.json");
        File.WriteAllText(tracks, File.ReadAllText(tracks).Replace("\"coming-soon\"", "\"ready\""));
        return root;
    }

    [Test]
    public async Task TwoReadyTracks_BothFilter_AndAFieldWithoutTheCodeJudgeHasNoProblems()
    {
        var root = TwoReadyContentRoot();
        try
        {
            await using var factory = new ApiFactory(root);
            using var client = factory.CreateClient();

            var tracks = (await client.GetFromJsonAsync<JsonElement>("/api/tracks")).EnumerateArray().ToList();
            Assert.That(tracks.Select(t => t.GetProperty("status").GetString()), Is.All.EqualTo("ready"));
            var mechanicalTrack = tracks.Single(t => t.GetProperty("id").GetString() == "mechanical");
            Assert.That(mechanicalTrack.GetProperty("cardCount").GetInt32(), Is.EqualTo(3), "m-1, m-2 and the core b-1");

            Assert.That(await Ids(client, "/api/sections?track=mechanical"), Is.EqualTo(new[] { "soft", "statics" }));
            Assert.That(await Ids(client, "/api/cards?track=mechanical"), Is.EquivalentTo(new[] { "m-1", "m-2", "b-1" }));

            var mechanical = await client.GetFromJsonAsync<JsonElement>("/api/progress?track=mechanical");
            Assert.That(mechanical.GetProperty("problems").GetArrayLength(), Is.EqualTo(0), "no code judge");
            Assert.That(mechanical.GetProperty("sections").EnumerateArray().Select(s => s.GetProperty("id").GetString()),
                Is.EqualTo(new[] { "soft", "statics" }));
            var software = await client.GetFromJsonAsync<JsonElement>("/api/progress?track=software");
            Assert.That(software.GetProperty("problems").GetArrayLength(), Is.GreaterThan(0));

            var bad = await client.GetAsync("/api/sections?track=chemistry");
            Assert.That(bad.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
            Assert.That((await bad.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error").GetString(),
                Does.Contain("software, mechanical"));
        }
        finally
        {
            try { Directory.Delete(root, recursive: true); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* best effort */ }
        }
    }
}
