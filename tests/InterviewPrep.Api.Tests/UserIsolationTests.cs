using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using InterviewPrep.Api.Users;
using InterviewPrep.Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace InterviewPrep.Api.Tests;

/// <summary>User A must never see or change user B's data, through the API or directly in the database.</summary>
public class UserIsolationTests
{
    private const string Solution = "public class Solution { public int[] TwoSum(int[] nums, int target) => new[] { 7, 7 }; }";

    private static readonly string[] UserTables =
        ["LessonProgress", "ReviewStates", "SessionAnswers", "SessionQuestions", "Sessions", "Submissions", "UserSettings", "XpEvents"];

    private static async Task<JsonElement> Post(HttpClient c, string url, object? body = null)
    {
        var res = await c.PostAsJsonAsync(url, body ?? new { });
        Assert.That(res.IsSuccessStatusCode, Is.True, url);
        return await res.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static Task<JsonElement> Get(HttpClient c, string url) => c.GetFromJsonAsync<JsonElement>(url);

    /// <summary>Puts a row in every table for the user; returns the session id and the card left unanswered.</summary>
    private static async Task<(string Session, string Card)> Fill(HttpClient c)
    {
        Assert.That((await c.PutAsJsonAsync("/api/settings", new { fieldId = "software" })).IsSuccessStatusCode, Is.True);
        await Post(c, "/api/soft-skills/lessons/first-lesson/complete");
        await Post(c, "/api/cards/cs-async-await/review", new { grade = "Good" });
        await Post(c, "/api/problems/two-sum/submit", new { code = Solution });
        var s = await Post(c, "/api/sessions", new { topicIds = new[] { "csharp-language" }, questionCount = 2 });
        var id = s.GetProperty("id").GetString()!;
        var cards = s.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("cardId").GetString()!).ToArray();
        await Post(c, $"/api/sessions/{id}/answers", new { cardId = cards[0], answerText = "alice's private interview answer", selfScore = 3 });
        return (id, cards[1]);
    }

    [Test]
    public async Task EveryEndpoint_ShowsANewUserNothingFromAnotherUser()
    {
        await using var factory = new ApiFactory();
        using var alice = factory.CreateClientFor("alice");
        using var bob = factory.CreateClientFor("bob");
        string[] urls = ["/api/progress", "/api/sections", "/api/sections/dotnet", "/api/tracks", "/api/cards", "/api/cards/due",
            "/api/soft-skills/lessons", "/api/soft-skills/lessons/first-lesson", "/api/problems", "/api/problems/two-sum",
            "/api/sessions", "/api/rewards", "/api/settings"];
        async Task<string[]> Snapshot(HttpClient c) => await Task.WhenAll(urls.Select(async u =>
            $"{u} {await (await c.GetAsync(u)).Content.ReadAsStringAsync()}"));

        var before = await Snapshot(bob);
        var (session, card) = await Fill(alice);

        Assert.That(await Snapshot(bob), Is.EqualTo(before));
        Assert.That(await Snapshot(alice), Is.Not.EqualTo(before));
        Assert.That((await bob.GetAsync($"/api/sessions/{session}")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
        Assert.That((await bob.PostAsJsonAsync($"/api/sessions/{session}/answers", new { cardId = card, answerText = "x", selfScore = 1 })).StatusCode,
            Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task TwoUsers_EachEarnTheSameRewards_AndUndoingOneLeavesTheOther()
    {
        await using var factory = new ApiFactory();
        using var alice = factory.CreateClientFor("alice");
        using var bob = factory.CreateClientFor("bob");
        await Fill(alice);
        await Fill(bob);

        var xp = (await Get(alice, "/api/rewards")).GetProperty("totalXp").GetInt32();
        Assert.That(xp, Is.GreaterThan(0));
        Assert.That((await Get(bob, "/api/rewards")).GetProperty("totalXp").GetInt32(), Is.EqualTo(xp));

        await bob.DeleteAsync("/api/soft-skills/lessons/first-lesson/complete");
        Assert.That((await Get(bob, "/api/soft-skills/lessons/first-lesson")).GetProperty("completed").GetBoolean(), Is.False);
        Assert.That((await Get(alice, "/api/soft-skills/lessons/first-lesson")).GetProperty("completed").GetBoolean(), Is.True);
    }

    [Test]
    public async Task Database_HidesOtherUsersRows_EvenWithoutTheApiFilters()
    {
        await using var factory = new ApiFactory();
        using var alice = factory.CreateClientFor("alice");
        await Fill(alice);

        foreach (var table in UserTables)
        {
            Assert.That(await CountAs(factory, "alice", table), Is.GreaterThan(0), table);
            Assert.That(await CountAs(factory, "bob", table), Is.Zero, table);
            Assert.That(await CountAs(factory, null, table), Is.Zero, $"{table} without a user");
        }
    }

    [TestCase("INSERT INTO \"LessonProgress\" VALUES ('x', now(), 'alice')", PostgresErrorCodes.InsufficientPrivilege)]
    [TestCase("UPDATE \"XpEvents\" SET \"Xp\" = 9999", PostgresErrorCodes.InsufficientPrivilege)]
    [TestCase("DELETE FROM \"Sessions\"", PostgresErrorCodes.InsufficientPrivilege)]
    [TestCase("ALTER TABLE \"XpEvents\" DISABLE ROW LEVEL SECURITY", PostgresErrorCodes.InsufficientPrivilege)]
    public async Task Database_RejectsWhatTheAppNeverNeeds(string sql, string expected)
    {
        await using var factory = new ApiFactory();
        using var alice = factory.CreateClientFor("alice");
        await Fill(alice);
        var ex = Assert.ThrowsAsync<PostgresException>(() => RunAs(factory, "bob", sql));
        Assert.That(ex!.SqlState, Is.EqualTo(expected));
    }

    [Test]
    public async Task Database_UpdatesAndDeletes_NeverReachOtherUsers()
    {
        await using var factory = new ApiFactory();
        using var alice = factory.CreateClientFor("alice");
        await Fill(alice);
        Assert.That(await RunAs(factory, "bob", "UPDATE \"ReviewStates\" SET \"IntervalDays\" = 99"), Is.Zero);
        Assert.That(await RunAs(factory, "bob", "DELETE FROM \"LessonProgress\""), Is.Zero);
    }

    [Test]
    public async Task EveryTable_IsUserOwned_AndProtected()
    {
        await using var factory = new ApiFactory();
        using var scope = factory.Services.CreateScope();
        var types = scope.ServiceProvider.GetRequiredService<AppDbContext>().Model.GetEntityTypes().ToList();
        Assert.That(types.Select(t => t.GetTableName()), Is.EquivalentTo(UserTables));
        Assert.That(types, Has.All.Matches<Microsoft.EntityFrameworkCore.Metadata.IEntityType>(
            t => typeof(IUserOwned).IsAssignableFrom(t.ClrType) && t.GetDeclaredQueryFilters().Count > 0));

        await using var connection = new NpgsqlConnection(factory.OwnerConnectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(
            "SELECT count(*) FROM pg_class c JOIN pg_policies p ON p.tablename = c.relname AND p.schemaname = 'public' " +
            "WHERE c.relrowsecurity AND c.relnamespace = 'public'::regnamespace AND c.relname = ANY(@t)", connection);
        command.Parameters.AddWithValue("t", UserTables);
        Assert.That(await command.ExecuteScalarAsync(), Is.EqualTo((long)UserTables.Length));
    }

    [Test]
    public async Task SavingAnotherUsersRow_IsRefused()
    {
        await using var factory = new ApiFactory();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.LessonProgress.Add(new LessonProgress { UserId = "someone-else", LessonId = "x", CompletedUtc = DateTime.UtcNow });
        Assert.ThrowsAsync<InvalidOperationException>(() => db.SaveChangesAsync());
    }

    [Test]
    public void Startup_RefusesALoginThatBypassesRowLevelSecurity()
    {
        var owner = TestPostgres.Rent();
        try
        {
            using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            {
                b.UseEnvironment("Testing");
                b.UseSetting("Auth:Url", "https://auth.example.com/neondb/auth");
                b.UseSetting("Content:Root", ApiFactory.TestContentRoot);
                b.UseSetting("ConnectionStrings:Default", owner);
                b.UseSetting("ConnectionStrings:Migrations", owner);
            });
            Assert.That(() => factory.CreateClient(), Throws.InvalidOperationException.With.Message.Contains("row-level security"));
        }
        finally
        {
            TestPostgres.Return(owner);
        }
    }

    [Test]
    public async Task Today_FollowsTheBrowsersTimeZone()
    {
        await using var factory = new ApiFactory();
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 1, 10, 23, 30, 0, TimeSpan.Zero));
        async Task<string?> DueAfterReview(string user, string? zone)
        {
            using var client = factory.CreateClientFor(user);
            if (zone is not null) client.DefaultRequestHeaders.Add(UserClock.Header, zone);
            return (await Post(client, "/api/cards/cs-async-await/review", new { grade = "Good" })).GetProperty("dueDate").GetString();
        }

        Assert.That(await DueAfterReview("utc", null), Is.EqualTo("2026-01-11"));
        Assert.That(await DueAfterReview("tunis", "Africa/Tunis"), Is.EqualTo("2026-01-12")); // already past midnight there
        Assert.That(await DueAfterReview("new-york", "America/New_York"), Is.EqualTo("2026-01-11"));
        Assert.That(await DueAfterReview("invalid", "Not/AZone"), Is.EqualTo("2026-01-11")); // falls back to the server's zone
    }

    private static async Task<int> RunAs(ApiFactory factory, string? user, string sql)
    {
        await using var connection = await OpenAs(factory, user);
        await using var command = new NpgsqlCommand(sql, connection);
        return await command.ExecuteNonQueryAsync();
    }

    private static async Task<long> CountAs(ApiFactory factory, string? user, string table)
    {
        await using var connection = await OpenAs(factory, user);
        await using var command = new NpgsqlCommand($"SELECT count(*) FROM \"{table}\"", connection);
        return (long)(await command.ExecuteScalarAsync())!;
    }

    private static async Task<NpgsqlConnection> OpenAs(ApiFactory factory, string? user)
    {
        var connection = new NpgsqlConnection(factory.ConnectionString);
        await connection.OpenAsync();
        if (user is null) return connection;
        await using var command = new NpgsqlCommand("SELECT set_config('app.user_id', @u, false)", connection);
        command.Parameters.AddWithValue("u", user);
        await command.ExecuteNonQueryAsync();
        return connection;
    }
}
