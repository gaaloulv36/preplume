using System.Net.Http.Json;
using System.Text.Json;
using InterviewPrep.Api.Rewards;
using InterviewPrep.Core.Execution;
using InterviewPrep.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace InterviewPrep.Api.Tests;

public class RewardsTests
{
    private const string TwoSumSolution = """
        public class Solution
        {
            public int[] TwoSum(int[] nums, int target)
            {
                var seen = new System.Collections.Generic.Dictionary<int, int>();
                for (var i = 0; i < nums.Length; i++)
                {
                    if (seen.TryGetValue(target - nums[i], out var j)) return new[] { j, i };
                    seen[nums[i]] = i;
                }
                return new int[0];
            }
        }
        """;

    private static Task<JsonElement> Rewards(HttpClient c) => c.GetFromJsonAsync<JsonElement>("/api/rewards");

    private static async Task<JsonElement> Post(HttpClient c, string url, object? body = null)
    {
        var res = await c.PostAsJsonAsync(url, body ?? new { });
        Assert.That(res.IsSuccessStatusCode, Is.True, url);
        return await res.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static int Gained(JsonElement response) =>
        response.TryGetProperty("reward", out var r) && r.ValueKind == JsonValueKind.Object ? r.GetProperty("xpGained").GetInt32() : 0;

    private static bool NoReward(JsonElement response) =>
        !response.TryGetProperty("reward", out var r) || r.ValueKind == JsonValueKind.Null;

    private static async Task WithDb(ApiFactory f, Func<AppDbContext, Task> action)
    {
        using var scope = f.Services.CreateScope();
        await action(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    [Test]
    public async Task Rewards_Empty_IsMortalZero()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var r = await Rewards(client);
        Assert.That(r.GetProperty("totalXp").GetInt32(), Is.EqualTo(0));
        Assert.That(r.GetProperty("todayXp").GetInt32(), Is.EqualTo(0));
        Assert.That(r.GetProperty("dailyGoal").GetInt32(), Is.EqualTo(50));
        Assert.That(r.GetProperty("dailyGoalMet").GetBoolean(), Is.False);
        Assert.That(r.GetProperty("rank").GetProperty("id").GetString(), Is.EqualTo("mortal"));
        Assert.That(r.GetProperty("nextRank").GetProperty("id").GetString(), Is.EqualTo("hero"));
        Assert.That(r.GetProperty("progressPercent").GetInt32(), Is.EqualTo(0));
        Assert.That(r.GetProperty("stars").GetInt32(), Is.EqualTo(0));
        Assert.That(r.GetProperty("recent").GetArrayLength(), Is.EqualTo(0));
    }

    [Test]
    public async Task Ranks_ListsTheLadderInOrder()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var ranks = await client.GetFromJsonAsync<JsonElement>("/api/ranks");
        Assert.That(ranks.GetArrayLength(), Is.EqualTo(10));
        var first = ranks[0];
        Assert.That(first.GetProperty("id").GetString(), Is.EqualTo("mortal"));
        Assert.That(first.GetProperty("minXp").GetInt32(), Is.EqualTo(0));
        Assert.That(first.GetProperty("icon").GetString(), Is.EqualTo("user"));
        Assert.That(first.GetProperty("lore").GetString(), Is.Not.Empty);
        Assert.That(ranks[9].GetProperty("id").GetString(), Is.EqualTo("zeus"));
        var mins = ranks.EnumerateArray().Select(r => r.GetProperty("minXp").GetInt32()).ToList();
        Assert.That(mins, Is.Ordered.Ascending);
    }

    [Test]
    public async Task Review_Good_Gives5_OncePerDay()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var first = await Post(client, "/api/cards/cs-async-await/review", new { grade = "Good" });
        Assert.That(first.GetProperty("intervalDays").GetInt32(), Is.EqualTo(1)); // existing fields stay flat
        Assert.That(first.GetProperty("reward").GetProperty("xpGained").GetInt32(), Is.EqualTo(5));
        Assert.That(first.GetProperty("reward").GetProperty("totalXp").GetInt32(), Is.EqualTo(5));

        // Lapse and re-review on the same day: the per-card-per-day key pays nothing more.
        Assert.That(NoReward(await Post(client, "/api/cards/cs-async-await/review", new { grade = "Again" })), Is.True);
        var second = await Post(client, "/api/cards/cs-async-await/review", new { grade = "Easy" });
        Assert.That(NoReward(second), Is.True);
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(5));
    }

    [Test]
    public async Task Review_SameDaySecondGood_NotDue_PaysNothing_NoMastered()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        Assert.That(Gained(await Post(client, "/api/cards/cs-async-await/review", new { grade = "Good" })), Is.EqualTo(5));
        // Cram: the card is now due tomorrow. Easy pushes the interval to 6, but the card was not due, so no mastered bonus.
        var cram = await Post(client, "/api/cards/cs-async-await/review", new { grade = "Easy" });
        Assert.That(cram.GetProperty("intervalDays").GetInt32(), Is.GreaterThanOrEqualTo(6));
        Assert.That(NoReward(cram), Is.True);
        var kinds = (await Rewards(client)).GetProperty("recent").EnumerateArray().Select(e => e.GetProperty("kind").GetString()).ToList();
        Assert.That(kinds, Does.Not.Contain("mastered"));
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(5));

        // The startup backfill must not pay the crammed mastery either.
        using (var scope = factory.Services.CreateScope())
            await scope.ServiceProvider.GetRequiredService<XpService>().BackfillAsync(default);
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(5));
    }

    [Test]
    public async Task Review_NotDueOnANewDay_PaysNothing_ButDueCardPaysAgain()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        await Post(client, "/api/cards/cs-async-await/review", new { grade = "Easy" }); // first sighting pays
        var easy = await Post(client, "/api/cards/cs-async-await/review", new { grade = "Easy" });
        Assert.That(NoReward(easy), Is.True);

        factory.Time.Advance(TimeSpan.FromDays(2)); // a new local day, but the card is not due for days
        Assert.That(NoReward(await Post(client, "/api/cards/cs-async-await/review", new { grade = "Good" })), Is.True);

        factory.Time.Advance(TimeSpan.FromDays(30)); // now it is due again
        Assert.That(Gained(await Post(client, "/api/cards/cs-async-await/review", new { grade = "Good" })), Is.EqualTo(5));
    }

    [Test]
    public async Task Review_Again_GivesNothing()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var res = await Post(client, "/api/cards/cs-async-await/review", new { grade = "Again" });
        Assert.That(NoReward(res), Is.True);
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(0));
    }

    [Test]
    public async Task Review_ReachingInterval6_GivesMastered10_Once()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var r1 = await Post(client, "/api/cards/cs-async-await/review", new { grade = "Good" });
        Assert.That(Gained(r1), Is.EqualTo(5));

        factory.Time.Advance(TimeSpan.FromDays(1));
        var r2 = await Post(client, "/api/cards/cs-async-await/review", new { grade = "Good" });
        Assert.That(r2.GetProperty("intervalDays").GetInt32(), Is.EqualTo(6));
        Assert.That(Gained(r2), Is.EqualTo(15));

        factory.Time.Advance(TimeSpan.FromDays(6));
        var r3 = await Post(client, "/api/cards/cs-async-await/review", new { grade = "Good" });
        Assert.That(Gained(r3), Is.EqualTo(5));

        var recent = (await Rewards(client)).GetProperty("recent").EnumerateArray().Select(e => e.GetProperty("kind").GetString()).ToList();
        Assert.That(recent.Count(k => k == "mastered"), Is.EqualTo(1));
    }

    [Test]
    public async Task Submit_FirstPass_Easy_Gives40_SecondPassNothing()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var first = await Post(client, "/api/problems/two-sum/submit", new { code = TwoSumSolution });
        Assert.That(first.GetProperty("status").GetString(), Is.EqualTo("Passed"));
        Assert.That(first.GetProperty("tests").GetArrayLength(), Is.GreaterThan(0));
        Assert.That(Gained(first), Is.EqualTo(40));

        var second = await Post(client, "/api/problems/two-sum/submit", new { code = TwoSumSolution });
        Assert.That(NoReward(second), Is.True);
        var recent = (await Rewards(client)).GetProperty("recent")[0];
        Assert.That(recent.GetProperty("label").GetString(), Is.EqualTo("Solved Two Sum"));
    }

    [Test]
    public async Task Submit_Failed_GivesNothing()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var res = await Post(client, "/api/problems/two-sum/submit",
            new { code = "public class Solution { public int[] TwoSum(int[] n, int t) => new int[0]; }" });
        Assert.That(res.GetProperty("status").GetString(), Is.EqualTo("Failed"));
        Assert.That(NoReward(res), Is.True);
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(0));
    }

    [Test]
    public async Task LessonComplete_Returns200_Gives25_ReCompleteNothing_UndoKeepsXp()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var res = await client.PostAsync("/api/soft-skills/lessons/first-lesson/complete", null);
        Assert.That((int)res.StatusCode, Is.EqualTo(200));
        Assert.That(Gained((await res.Content.ReadFromJsonAsync<JsonElement>())), Is.EqualTo(25));

        await client.DeleteAsync("/api/soft-skills/lessons/first-lesson/complete");
        var again = await client.PostAsync("/api/soft-skills/lessons/first-lesson/complete", null);
        Assert.That((int)again.StatusCode, Is.EqualTo(200));
        Assert.That(NoReward(await again.Content.ReadFromJsonAsync<JsonElement>()), Is.True);
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(25));
    }

    private const string LongAnswer = "A properly thought-out answer.";

    [Test]
    public async Task Answer_Gives8_ButNoSessionBonusForATwoQuestionSession()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var s = await Post(client, "/api/sessions", new { topicIds = new[] { "csharp-language" } });
        var id = s.GetProperty("id").GetString();
        var cards = s.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("cardId").GetString()).ToList();
        Assert.That(cards, Has.Count.EqualTo(2));

        var a1 = await Post(client, $"/api/sessions/{id}/answers", new { cardId = cards[0], answerText = LongAnswer, selfScore = 3 });
        Assert.That(a1.GetProperty("answerMarkdown").GetString(), Is.Not.Empty);
        Assert.That(Gained(a1), Is.EqualTo(8));
        var a2 = await Post(client, $"/api/sessions/{id}/answers", new { cardId = cards[1], answerText = LongAnswer, selfScore = 3 });
        Assert.That(Gained(a2), Is.EqualTo(8)); // all answered, but under 3 questions: no SessionDone
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(16));
    }

    [Test]
    public async Task Answer_BlankOrShort_PaysNothing_ButStillSaves()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var s = await Post(client, "/api/sessions", new { topicIds = new[] { "csharp-language" } });
        var id = s.GetProperty("id").GetString();
        var cards = s.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("cardId").GetString()).ToList();

        var short1 = await Post(client, $"/api/sessions/{id}/answers", new { cardId = cards[0], answerText = "a", selfScore = 3 });
        Assert.That(short1.GetProperty("answerMarkdown").GetString(), Is.Not.Empty);
        Assert.That(NoReward(short1), Is.True);
        // Whitespace padding does not count: 19 real characters between spaces.
        var padded = await Post(client, $"/api/sessions/{id}/answers",
            new { cardId = cards[1], answerText = "      " + new string('x', 19) + "      ", selfScore = 3 });
        Assert.That(NoReward(padded), Is.True);
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(0));
    }

    [Test]
    public async Task Answer_ExactlyTwentyTrimmedChars_Pays()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var s = await Post(client, "/api/sessions", new { topicIds = new[] { "csharp-language" } });
        var id = s.GetProperty("id").GetString();
        var card = s.GetProperty("questions")[0].GetProperty("cardId").GetString();
        var res = await Post(client, $"/api/sessions/{id}/answers", new { cardId = card, answerText = "  " + new string('x', 20) + "  ", selfScore = 3 });
        Assert.That(Gained(res), Is.EqualTo(8));
    }

    [Test]
    public async Task SessionDone_NeedsThreeQuestionsAllAnswered()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var sid = Guid.NewGuid();
        var old = factory.Time.GetUtcNow().UtcDateTime;
        // The test content has only two cards, so the third question ("ghost") is seeded as already answered.
        await WithDb(factory, async db =>
        {
            db.Sessions.Add(new InterviewSession
            {
                Id = sid, StartedUtc = old, EndsUtc = old.AddMinutes(45), TopicIdsCsv = "csharp-language",
                Questions = [
                    new SessionQuestion { Order = 0, CardId = "cs-async-await" },
                    new SessionQuestion { Order = 1, CardId = "cs-value-vs-reference" },
                    new SessionQuestion { Order = 2, CardId = "ghost" }],
                Answers = [new SessionAnswer { CardId = "ghost", AnswerText = LongAnswer, SelfScore = 3, AnsweredUtc = old }],
            });
            await db.SaveChangesAsync();
        });

        var a1 = await Post(client, $"/api/sessions/{sid}/answers", new { cardId = "cs-async-await", answerText = LongAnswer, selfScore = 3 });
        Assert.That(Gained(a1), Is.EqualTo(8)); // 2 of 3 answered
        var a2 = await Post(client, $"/api/sessions/{sid}/answers", new { cardId = "cs-value-vs-reference", answerText = "short", selfScore = 3 });
        Assert.That(Gained(a2), Is.EqualTo(20)); // all 3 answered: SessionDone pays even though this answer itself is short
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(28));
    }

    [Test]
    public async Task DailyGoal_CrossingFifty_AddsBonusOnce()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        Assert.That(Gained(await Post(client, "/api/cards/cs-async-await/review", new { grade = "Good" })), Is.EqualTo(5));
        Assert.That(Gained(await Post(client, "/api/problems/two-sum/submit", new { code = TwoSumSolution })), Is.EqualTo(40));
        var lesson = await Post(client, "/api/soft-skills/lessons/first-lesson/complete");
        Assert.That(Gained(lesson), Is.EqualTo(35)); // 25 + 10 daily goal
        Assert.That(lesson.GetProperty("reward").GetProperty("totalXp").GetInt32(), Is.EqualTo(80));

        var r = await Rewards(client);
        Assert.That(r.GetProperty("todayXp").GetInt32(), Is.EqualTo(80));
        Assert.That(r.GetProperty("dailyGoalMet").GetBoolean(), Is.True);
        Assert.That(Gained(await Post(client, "/api/soft-skills/lessons/second-lesson/complete")), Is.EqualTo(25));
        Assert.That((await Rewards(client)).GetProperty("recent").EnumerateArray().Count(e => e.GetProperty("kind").GetString() == "daily"), Is.EqualTo(1));
    }

    [Test]
    public async Task DailyGoal_ResetsAtLocalMidnight()
    {
        await using var factory = new ApiFactory();
        factory.Time.SetLocalTimeZone(TimeZoneInfo.CreateCustomTimeZone("plus10", TimeSpan.FromHours(10), "plus10", "plus10"));
        factory.Time.SetUtcNow(new DateTimeOffset(2026, 12, 1, 13, 0, 0, TimeSpan.Zero)); // 23:00 local 12-01
        using var client = factory.CreateClient();
        await Post(client, "/api/soft-skills/lessons/first-lesson/complete"); // 25
        Assert.That((await Rewards(client)).GetProperty("todayXp").GetInt32(), Is.EqualTo(25));

        factory.Time.Advance(TimeSpan.FromHours(2)); // 01:00 local 12-02
        var r = await Rewards(client);
        Assert.That(r.GetProperty("todayXp").GetInt32(), Is.EqualTo(0));
        Assert.That(r.GetProperty("totalXp").GetInt32(), Is.EqualTo(25));
        // 25 yesterday + 40 today must NOT trigger the daily goal.
        Assert.That(Gained(await Post(client, "/api/problems/two-sum/submit", new { code = TwoSumSolution })), Is.EqualTo(40));
        Assert.That((await Rewards(client)).GetProperty("dailyGoalMet").GetBoolean(), Is.False);
    }

    [Test]
    public async Task LevelUp_CrossingHero_ReportsLeveledUpTrue()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        using var scope = factory.Services.CreateScope();
        var xp = scope.ServiceProvider.GetRequiredService<XpService>();

        var a = await xp.AwardAsync([("t:a", 100, "solved", null)], default); // +10 daily => 110
        Assert.That(a!.TotalXp, Is.EqualTo(110));
        Assert.That(a.LeveledUp, Is.False);
        var b = await xp.AwardAsync([("t:b", 40, "solved", null)], default);
        Assert.That(b!.TotalXp, Is.EqualTo(150));
        Assert.That(b.LeveledUp, Is.True);
        Assert.That(b.Rank.Id, Is.EqualTo("hero"));
        Assert.That(await xp.AwardAsync([("t:b", 40, "solved", null)], default), Is.Null);
    }

    private sealed class FailingSaveInterceptor(Func<DbContext, Exception?> next) : SaveChangesInterceptor
    {
        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData, InterceptionResult<int> result, CancellationToken ct = default)
        {
            var ex = next(eventData.Context!);
            return ex is null ? ValueTask.FromResult(result) : throw ex;
        }
    }

    private sealed class ListLogger : ILogger<XpService>
    {
        public List<(LogLevel Level, string Message)> Entries { get; } = [];
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(LogLevel logLevel) => true;
        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
            Entries.Add((logLevel, formatter(state, exception)));
    }

    private static XpService ServiceWith(ApiFactory factory, SaveChangesInterceptor interceptor, out AppDbContext db, ILogger<XpService>? logger = null)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlite(factory.Connection).AddInterceptors(interceptor).Options;
        db = new AppDbContext(options);
        return new XpService(db, factory.Services.GetRequiredService<InterviewPrep.Core.Content.ContentCatalog>(),
            factory.Time, logger ?? NullLogger<XpService>.Instance);
    }

    private static DbUpdateException Sqlite(int extended) =>
        new("save failed", new SqliteException("sqlite", 19, extended));

    [Test]
    public async Task NonUniqueDbError_Propagates_AndPaysNothing()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var calls = 0;
        var xp = ServiceWith(factory, new FailingSaveInterceptor(_ => { calls++; return Sqlite(787); }), out var db); // FOREIGN KEY
        using (db)
            Assert.ThrowsAsync<DbUpdateException>(async () => await xp.AwardAsync([("k:a", 7, "lesson", null)], default));
        Assert.That(calls, Is.EqualTo(1)); // no retries
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(0));
    }

    [Test]
    public async Task UniqueViolationRace_Retries_AndPaysOnlyGenuinelyNewKeys()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var raced = false;
        var xp = ServiceWith(factory, new FailingSaveInterceptor(ctx =>
        {
            if (raced) return null;
            raced = true;
            // A concurrent request wins the race for key "k:a" just before our save.
            ctx.Database.ExecuteSqlRaw(
                "INSERT INTO \"XpEvents\" (\"Key\",\"Kind\",\"Xp\",\"OccurredUtc\") VALUES ('k:a','lesson',7,'2026-01-01 00:00:00')");
            return Sqlite(2067);
        }), out var db);
        using (db)
        {
            var reward = await xp.AwardAsync([("k:a", 7, "lesson", null), ("k:b", 9, "lesson", null)], default);
            Assert.That(reward, Is.Not.Null);
            Assert.That(reward!.XpGained, Is.EqualTo(9));
            Assert.That(reward.TotalXp, Is.EqualTo(16));
        }
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(16));
    }

    [Test]
    public async Task RealSqliteDuplicateKey_IsRecognisedAsUniqueViolation_AndRetried()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var raced = false;
        // Interceptor inserts the competing row and lets the REAL save run, so SQLite raises the real duplicate-key error.
        var xp = ServiceWith(factory, new FailingSaveInterceptor(ctx =>
        {
            if (raced) return null;
            raced = true;
            ctx.Database.ExecuteSqlRaw(
                "INSERT INTO \"XpEvents\" (\"Key\",\"Kind\",\"Xp\",\"OccurredUtc\") VALUES ('k:a','lesson',7,'2026-01-01 00:00:00')");
            return null;
        }), out var db);
        using (db)
        {
            var reward = await xp.AwardAsync([("k:a", 7, "lesson", null), ("k:b", 9, "lesson", null)], default);
            Assert.That(reward, Is.Not.Null); // would have thrown if the real error were not matched
            Assert.That(reward!.XpGained, Is.EqualTo(9));
        }
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(16));
    }

    [Test]
    public async Task GivingUpAfterThreeUniqueRetries_LogsAWarning_AndPaysNothing()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var logger = new ListLogger();
        var calls = 0;
        var xp = ServiceWith(factory, new FailingSaveInterceptor(_ => { calls++; return Sqlite(2067); }), out var db, logger);
        using (db)
            Assert.That(await xp.AwardAsync([("k:a", 7, "lesson", null)], default), Is.Null);
        Assert.That(calls, Is.EqualTo(3));
        Assert.That(logger.Entries, Has.Some.Matches<(LogLevel Level, string Message)>(e => e.Level == LogLevel.Warning));
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(0));
    }

    [Test]
    public async Task AwardFailure_NeverFailsTheUsersAction()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        await WithDb(factory, db =>
        {
            db.Database.ExecuteSqlRaw("DROP TABLE \"XpEvents\""); // every award now throws
            return Task.CompletedTask;
        });

        Assert.That(NoReward(await Post(client, "/api/soft-skills/lessons/first-lesson/complete")), Is.True);
        Assert.That(NoReward(await Post(client, "/api/cards/cs-async-await/review", new { grade = "Good" })), Is.True);
        var s = await Post(client, "/api/sessions", new { topicIds = new[] { "csharp-language" } });
        var card = s.GetProperty("questions")[0].GetProperty("cardId").GetString();
        var answer = await Post(client, $"/api/sessions/{s.GetProperty("id").GetString()}/answers", new { cardId = card, answerText = LongAnswer, selfScore = 3 });
        Assert.That(answer.GetProperty("answerMarkdown").GetString(), Is.Not.Empty);
        Assert.That(NoReward(answer), Is.True);
        var submit = await Post(client, "/api/problems/two-sum/submit", new { code = TwoSumSolution });
        Assert.That(submit.GetProperty("status").GetString(), Is.EqualTo("Passed"));
        Assert.That(NoReward(submit), Is.True);

        // The actions themselves were persisted.
        await WithDb(factory, async db =>
        {
            Assert.That(await db.LessonProgress.AnyAsync(), Is.True);
            Assert.That(await db.ReviewStates.AnyAsync(), Is.True);
            Assert.That(await db.SessionAnswers.AnyAsync(), Is.True);
            Assert.That(await db.Submissions.AnyAsync(), Is.True);
        });
    }

    [Test]
    public async Task Responses_KeepOriginalFields()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var review = await Post(client, "/api/cards/cs-async-await/review", new { grade = "Good" });
        foreach (var f in new[] { "cardId", "easeFactor", "repetitions", "intervalDays", "dueDate", "reward" })
            Assert.That(review.TryGetProperty(f, out _), Is.True, f);
        var submit = await Post(client, "/api/problems/two-sum/submit", new { code = TwoSumSolution });
        foreach (var f in new[] { "status", "diagnostics", "tests", "stdout", "reward" })
            Assert.That(submit.TryGetProperty(f, out _), Is.True, f);
    }

    [Test]
    public async Task Backfill_AwardsExistingProgress_Idempotent_NoDoublePayWithLiveKeys()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var old = new DateTime(2025, 12, 1, 9, 0, 0, DateTimeKind.Utc);
        var sid = Guid.NewGuid();
        await WithDb(factory, async db =>
        {
            db.ReviewStates.Add(new ReviewStateEntity { CardId = "cs-async-await", EaseFactor = 2.5, Repetitions = 2, IntervalDays = 6, DueDate = new DateOnly(2025, 12, 7), LastReviewedUtc = old });
            db.ReviewStates.Add(new ReviewStateEntity { CardId = "cs-value-vs-reference", EaseFactor = 2.5, Repetitions = 1, IntervalDays = 1, DueDate = new DateOnly(2025, 12, 2), LastReviewedUtc = old });
            db.Submissions.AddRange(
                new Submission { ProblemId = "two-sum", Code = "x", Status = RunStatus.Failed, CreatedUtc = old.AddDays(-1) },
                new Submission { ProblemId = "two-sum", Code = "x", Status = RunStatus.Passed, CreatedUtc = old },
                new Submission { ProblemId = "two-sum", Code = "x", Status = RunStatus.Passed, CreatedUtc = old.AddDays(1) });
            db.LessonProgress.Add(new LessonProgress { LessonId = "first-lesson", CompletedUtc = old });
            db.Sessions.Add(new InterviewSession
            {
                Id = sid, StartedUtc = old, EndsUtc = old.AddMinutes(45), TopicIdsCsv = "csharp-language",
                Questions = [new SessionQuestion { Order = 0, CardId = "cs-async-await" }, new SessionQuestion { Order = 1, CardId = "cs-value-vs-reference" }],
                Answers = [
                    new SessionAnswer { CardId = "cs-async-await", AnswerText = LongAnswer, SelfScore = 3, AnsweredUtc = old },
                    new SessionAnswer { CardId = "cs-value-vs-reference", AnswerText = LongAnswer, SelfScore = 3, AnsweredUtc = old.AddMinutes(5) }],
            });
            // Same rules as live: a 3-question session fully answered pays answers + done; a short-answer one pays nothing for answers.
            db.Sessions.Add(new InterviewSession
            {
                Id = Guid.NewGuid(), StartedUtc = old, EndsUtc = old.AddMinutes(45), TopicIdsCsv = "csharp-language",
                Questions = [new SessionQuestion { Order = 0, CardId = "q1" }, new SessionQuestion { Order = 1, CardId = "q2" }, new SessionQuestion { Order = 2, CardId = "q3" }],
                Answers = [
                    new SessionAnswer { CardId = "q1", AnswerText = LongAnswer, SelfScore = 3, AnsweredUtc = old },
                    new SessionAnswer { CardId = "q2", AnswerText = LongAnswer, SelfScore = 3, AnsweredUtc = old },
                    new SessionAnswer { CardId = "q3", AnswerText = "x", SelfScore = 3, AnsweredUtc = old }],
            });
            await db.SaveChangesAsync();
        });

        for (var i = 0; i < 2; i++)
            using (var scope = factory.Services.CreateScope())
                await scope.ServiceProvider.GetRequiredService<XpService>().BackfillAsync(default);

        var r = await Rewards(client);
        Assert.That(r.GetProperty("totalXp").GetInt32(), Is.EqualTo(10 + 40 + 25 + 8 + 8 + (8 + 8 + 20)));
        Assert.That(r.GetProperty("todayXp").GetInt32(), Is.EqualTo(0));
        Assert.That(r.GetProperty("recent").EnumerateArray().Select(e => e.GetProperty("kind").GetString()), Does.Not.Contain("daily"));

        // Live awards for already backfilled achievements pay nothing.
        Assert.That(NoReward(await Post(client, "/api/problems/two-sum/submit", new { code = TwoSumSolution })), Is.True);
        Assert.That(NoReward(await Post(client, "/api/soft-skills/lessons/first-lesson/complete")), Is.True);
        var review = await Post(client, "/api/cards/cs-async-await/review", new { grade = "Good" });
        Assert.That(Gained(review), Is.EqualTo(5)); // review is new today; mastered was backfilled
        Assert.That((await Rewards(client)).GetProperty("totalXp").GetInt32(), Is.EqualTo(10 + 40 + 25 + 8 + 8 + 36 + 5));
    }

    [Test]
    public async Task Bootstrap_AddsXpEventsToOldDb()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        await WithDb(factory, db =>
        {
            db.Database.ExecuteSqlRaw("DROP TABLE \"XpEvents\"");
            return Task.CompletedTask;
        });
        await WithDb(factory, db =>
        {
            DatabaseBootstrap.EnsureSchema(db);
            DatabaseBootstrap.EnsureSchema(db);
            return Task.CompletedTask;
        });

        Assert.That(Gained(await Post(client, "/api/soft-skills/lessons/first-lesson/complete")), Is.EqualTo(25));
        await WithDb(factory, async db =>
        {
            var dup = await db.Database.ExecuteSqlRawAsync(
                "INSERT INTO \"XpEvents\" (\"Key\",\"Kind\",\"Xp\",\"OccurredUtc\") VALUES ('lesson:first-lesson','lesson',1,'2026-01-01')")
                .ContinueWith(t => t.IsFaulted);
            Assert.That(dup, Is.True); // unique index on Key exists
        });
    }
}
