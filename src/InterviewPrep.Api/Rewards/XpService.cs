using InterviewPrep.Api.Users;
using InterviewPrep.Core.Content;
using InterviewPrep.Core.Execution;
using InterviewPrep.Core.Rewards;
using InterviewPrep.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace InterviewPrep.Api.Rewards;

public record RankDto(string Id, string Name, string Title, string Icon, string Lore, int MinXp);

public record RewardDto(int XpGained, int TotalXp, bool LeveledUp, RankDto Rank);

public record RecentXpDto(string Kind, int Xp, DateTime OccurredUtc, string Label);

public record RewardsDto(
    int TotalXp, int TodayXp, int DailyGoal, bool DailyGoalMet, RankDto Rank, RankDto? NextRank,
    int ProgressPercent, int Stars, RecentXpDto[] Recent);

/// <summary>Users whose XP was already backfilled by this server process.</summary>
public sealed class XpBackfillLog
{
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, byte> _users = new();
    public bool Contains(string userId) => _users.ContainsKey(userId);
    public void Add(string userId) => _users.TryAdd(userId, 0);
}

/// <summary>Writes and reads the XP ledger. Every event has a unique key, so nothing pays twice.</summary>
public sealed class XpService(AppDbContext db, ContentCatalog catalog, UserClock clock, ILogger<XpService> logger)
{
    private const int MaxAttempts = 3;
    private const string BackfillPrefix = "backfill:";

    /// <summary>
    /// For the write endpoints: a failure to record XP must never fail the user's action, so it is logged and
    /// reported as no reward. Cancellation still propagates.
    /// </summary>
    public async Task<RewardDto?> AwardSafelyAsync(
        IEnumerable<(string Key, int Xp, string Kind, string? SourceId)> items, CancellationToken ct)
    {
        try
        {
            return await AwardAsync(items, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "Awarding XP failed; the action itself succeeded.");
            return null;
        }
    }

    /// <summary>
    /// Records that a one-time reward was deliberately not paid (a zero-XP ledger row), so neither a later live award
    /// nor the backfill can pay it afterwards. Best effort: failures are logged and swallowed.
    /// </summary>
    public async Task ForfeitSafelyAsync(string key, string kind, string? sourceId, CancellationToken ct)
    {
        try
        {
            if (await db.XpEvents.AnyAsync(x => x.Key == key || x.Key == BackfillPrefix + key, ct)) return;
            db.XpEvents.Add(new XpEvent { UserId = db.CurrentUserId, Key = key, Kind = kind, SourceId = sourceId, Xp = 0, OccurredUtc = clock.UtcNow });
            await db.SaveChangesAsync(ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            foreach (var e in db.ChangeTracker.Entries<XpEvent>().Where(e => e.State == EntityState.Added).ToList())
                e.State = EntityState.Detached;
            logger.LogWarning(ex, "Could not record a forfeited reward ({Key}).", key);
        }
    }

    public async Task<RewardDto?> AwardAsync(
        IEnumerable<(string Key, int Xp, string Kind, string? SourceId)> items, CancellationToken ct)
    {
        var wanted = items.Where(i => i.Xp > 0).DistinctBy(i => i.Key, StringComparer.Ordinal).ToList();
        if (wanted.Count == 0) return null;

        for (var attempt = 0; attempt < MaxAttempts; attempt++)
        {
            var result = await TryAwardAsync(wanted, ct);
            if (result.Saved) return result.Reward;
            // A concurrent request inserted one of the keys first: forget our rows and re-evaluate.
        }
        logger.LogWarning("Gave up awarding XP after {Attempts} unique-key conflicts; nothing was paid.", MaxAttempts);
        return null;
    }

    private async Task<(bool Saved, RewardDto? Reward)> TryAwardAsync(
        List<(string Key, int Xp, string Kind, string? SourceId)> wanted, CancellationToken ct)
    {
        var lookup = wanted.Select(w => w.Key).Concat(wanted.Select(w => BackfillPrefix + w.Key)).ToList();
        var existing = (await db.XpEvents.AsNoTracking().Where(x => lookup.Contains(x.Key)).Select(x => x.Key).ToListAsync(ct))
            .ToHashSet(StringComparer.Ordinal);
        var fresh = wanted.Where(w => !existing.Contains(w.Key) && !existing.Contains(BackfillPrefix + w.Key)).ToList();
        if (fresh.Count == 0) return (true, null);

        var now = clock.UtcNow;
        var today = clock.Today;
        var totalBefore = await TotalAsync(ct);
        var todayBefore = await TodayAsync(today, ct);

        var added = new List<XpEvent>();
        foreach (var f in fresh)
            added.Add(new XpEvent { UserId = db.CurrentUserId, Key = f.Key, Kind = f.Kind, SourceId = f.SourceId, Xp = f.Xp, OccurredUtc = now });

        var gained = added.Sum(a => a.Xp);
        if (todayBefore < XpRules.DailyGoalXp && todayBefore + gained >= XpRules.DailyGoalXp)
        {
            var goal = XpRules.DailyGoal(today);
            if (!await db.XpEvents.AnyAsync(x => x.Key == goal.Key, ct))
            {
                added.Add(new XpEvent { UserId = db.CurrentUserId, Key = goal.Key, Kind = goal.Kind, Xp = goal.Xp, OccurredUtc = now });
                gained += goal.Xp;
            }
        }

        db.XpEvents.AddRange(added);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex)
        {
            foreach (var e in added) db.Entry(e).State = EntityState.Detached;
            if (!DbErrors.IsUniqueViolation(ex))
            {
                logger.LogError(ex, "Failed to save XP events; XP was not awarded.");
                throw;
            }
            return (false, null);
        }

        var totalAfter = totalBefore + gained;
        var before = RankLadder.Evaluate(catalog.Ranks, totalBefore);
        var after = RankLadder.Evaluate(catalog.Ranks, totalAfter);
        var leveledUp = before.Rank.Id != after.Rank.Id || after.Stars > before.Stars;
        return (true, new RewardDto(gained, totalAfter, leveledUp, ToDto(after.Rank)));
    }

    public async Task<RewardsDto> GetAsync(CancellationToken ct)
    {
        var total = await TotalAsync(ct);
        var today = await TodayAsync(clock.Today, ct);
        var status = RankLadder.Evaluate(catalog.Ranks, total);

        var recent = (await db.XpEvents.AsNoTracking().Where(x => x.Xp > 0)
                .OrderByDescending(x => x.OccurredUtc).ThenByDescending(x => x.Id)
                .Take(10).ToListAsync(ct))
            .Select(x => new RecentXpDto(x.Kind, x.Xp, DateTime.SpecifyKind(x.OccurredUtc, DateTimeKind.Utc), Label(x)))
            .ToArray();

        return new RewardsDto(total, today, XpRules.DailyGoalXp, today >= XpRules.DailyGoalXp,
            ToDto(status.Rank), status.NextRank is null ? null : ToDto(status.NextRank),
            status.ProgressPercent, status.Stars, recent);
    }

    /// <summary>Runs <see cref="BackfillAsync"/> once per user while the server is up. A failure is logged and retried next time.</summary>
    public async Task BackfillOnceAsync(XpBackfillLog log, CancellationToken ct)
    {
        if (log.Contains(db.CurrentUserId)) return;
        try
        {
            await BackfillAsync(ct);
            log.Add(db.CurrentUserId);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "Backfilling XP failed; it will be tried again.");
        }
    }

    /// <summary>Awards the current user's progress that has no XP yet. Idempotent; keeps original timestamps; no daily goals.</summary>
    public async Task BackfillAsync(CancellationToken ct)
    {
        var existing = (await db.XpEvents.AsNoTracking().Select(x => x.Key).ToListAsync(ct)).ToHashSet(StringComparer.Ordinal);
        var added = new List<XpEvent>();

        void Add(string liveKey, int xp, string kind, string? source, DateTime occurredUtc)
        {
            var key = BackfillPrefix + liveKey;
            if (xp <= 0 || existing.Contains(liveKey) || existing.Contains(key)) return;
            existing.Add(key);
            added.Add(new XpEvent { UserId = db.CurrentUserId, Key = key, Kind = kind, SourceId = source, Xp = xp, OccurredUtc = Utc(occurredUtc) });
        }

        foreach (var s in await db.ReviewStates.AsNoTracking().Where(r => r.IntervalDays >= 6).ToListAsync(ct))
        {
            var rule = XpRules.Mastered(s.CardId);
            Add(rule.Key, rule.Xp, rule.Kind, s.CardId, s.LastReviewedUtc);
        }

        var passed = await db.Submissions.AsNoTracking().Where(s => s.Status == RunStatus.Passed)
            .Select(s => new { s.ProblemId, s.CreatedUtc }).ToListAsync(ct);
        foreach (var g in passed.GroupBy(p => p.ProblemId))
        {
            var problem = catalog.FindProblem(g.Key);
            if (problem is null) continue;
            var rule = XpRules.Solved(problem.Id, problem.Difficulty);
            Add(rule.Key, rule.Xp, rule.Kind, problem.Id, g.Min(p => p.CreatedUtc));
        }

        foreach (var l in await db.LessonProgress.AsNoTracking().ToListAsync(ct))
        {
            var rule = XpRules.Lesson(l.LessonId);
            Add(rule.Key, rule.Xp, rule.Kind, l.LessonId, l.CompletedUtc);
        }

        var sessions = await db.Sessions.AsNoTracking().Include(s => s.Questions).Include(s => s.Answers).ToListAsync(ct);
        foreach (var s in sessions)
        {
            foreach (var a in s.Answers.Where(a => XpRules.AnswerQualifies(a.AnswerText)))
            {
                var rule = XpRules.Answer(s.Id, a.CardId);
                Add(rule.Key, rule.Xp, rule.Kind, a.CardId, a.AnsweredUtc);
            }
            if (XpRules.SessionQualifies(s.Questions.Count, s.Answers.Count))
            {
                var rule = XpRules.SessionDone(s.Id);
                Add(rule.Key, rule.Xp, rule.Kind, s.Id.ToString("D"), s.Answers.Max(a => a.AnsweredUtc));
            }
        }

        if (added.Count == 0) return;
        db.XpEvents.AddRange(added);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex)
        {
            foreach (var e in added) db.Entry(e).State = EntityState.Detached;
            if (!DbErrors.IsUniqueViolation(ex))
            {
                logger.LogError(ex, "Failed to save backfilled XP events.");
                throw;
            }
            // Another instance backfilled concurrently; the unique keys guarantee nothing paid twice.
        }
    }

    private static DateTime Utc(DateTime d) => DateTime.SpecifyKind(d, DateTimeKind.Utc);

    private async Task<int> TotalAsync(CancellationToken ct) =>
        await db.XpEvents.AsNoTracking().SumAsync(x => (int?)x.Xp, ct) ?? 0;

    private async Task<int> TodayAsync(DateOnly today, CancellationToken ct)
    {
        // Local days are at most ~1.5 days away from UTC days; fetch a window and filter by local date.
        var from = clock.UtcNow.AddDays(-2);
        var rows = await db.XpEvents.AsNoTracking().Where(x => x.OccurredUtc >= from)
            .Select(x => new { x.Xp, x.OccurredUtc }).ToListAsync(ct);
        return rows.Where(r => clock.LocalDay(r.OccurredUtc) == today).Sum(r => r.Xp);
    }

    private string Label(XpEvent x) => x.Kind switch
    {
        "review" => "Reviewed a card",
        "mastered" => "Mastered a card",
        "solved" => x.SourceId is not null && catalog.FindProblem(x.SourceId) is { } p ? $"Solved {p.Title}" : "Solved a problem",
        "lesson" => x.SourceId is not null && catalog.FindLesson(x.SourceId) is { } l ? $"Finished lesson: {l.Title}" : "Finished a lesson",
        "answer" => "Answered a mock question",
        "session" => "Finished a mock interview",
        "daily" => "Daily goal reached",
        _ => "Earned XP",
    };

    private static RankDto ToDto(Rank r) => new(r.Id, r.Name, r.Title, r.Icon, r.Lore, r.MinXp);
}
