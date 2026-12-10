using InterviewPrep.Api.Stats;
using InterviewPrep.Core.Content;
using InterviewPrep.Core.Execution;
using InterviewPrep.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace InterviewPrep.Api.Endpoints;

public record TopicProgressDto(
    string TopicId, string Name, int ProfileWeight, int CardsTotal, int CardsReviewed, int DueToday, double? AvgSelfScore);

public record SectionProgressDto(string Section, int Solved, int Total);

public record SectionProgressItemDto(string Id, string Name, string Icon, SectionStatsDto Stats);

public record LessonProgressDto(int Completed, int Total);

public record ProgressDto(
    TopicProgressDto[] Topics, SectionProgressDto[] Problems, int StreakDays, SectionProgressItemDto[] Sections,
    LessonProgressDto Lessons);

public static class ProgressEndpoints
{
    public static IEndpointRouteBuilder MapProgressEndpoints(this IEndpointRouteBuilder app)
    {
        // With a track, topics, sections and problems cover the field plus core; the streak and lessons (core) stay global.
        app.MapGet("/api/progress", async (string? track, ContentCatalog catalog, AppDbContext db, TimeProvider time, CancellationToken ct) =>
        {
            if (TrackFilter.Resolve(catalog, track, out var scope) is { } invalid) return invalid;
            var today = CardStats.Today(time);
            DateOnly LocalDay(DateTime utc) =>
                DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), time.LocalTimeZone));

            var reviewByCard = await CardStats.LoadStates(db, ct);
            var reviews = reviewByCard.Values;

            var answers = await db.SessionAnswers.AsNoTracking()
                .Select(a => new { a.CardId, a.SelfScore, a.AnsweredUtc }).ToListAsync(ct);
            var scoresByTopic = answers
                .Select(a => (Topic: catalog.FindCard(a.CardId)?.TopicId, a.SelfScore))
                .Where(x => x.Topic is not null)
                .GroupBy(x => x.Topic!, StringComparer.OrdinalIgnoreCase)
                .ToDictionary(g => g.Key, g => g.Average(x => (double)x.SelfScore), StringComparer.OrdinalIgnoreCase);

            var topics = catalog.Topics.Where(t => scope is null || scope.TopicIds.Contains(t.Id)).Select(t =>
            {
                var cards = catalog.Cards.Where(c => string.Equals(c.TopicId, t.Id, StringComparison.OrdinalIgnoreCase)).ToList();
                var reviewed = cards.Count(c => reviewByCard.ContainsKey(c.Id));
                var due = cards.Count(c => !reviewByCard.TryGetValue(c.Id, out var r) || CardStats.IsDue(r.DueDate, today));
                return new TopicProgressDto(t.Id, t.Name, t.ProfileWeight, cards.Count, reviewed, due,
                    scoresByTopic.TryGetValue(t.Id, out var avg) ? avg : null);
            }).ToArray();

            var submissions = await db.Submissions.AsNoTracking()
                .Select(s => new { s.ProblemId, s.Status, s.CreatedUtc }).ToListAsync(ct);
            var solved = submissions.Where(s => s.Status == RunStatus.Passed)
                .Select(s => s.ProblemId).ToHashSet(StringComparer.OrdinalIgnoreCase);
            var problems = catalog.Problems
                .Where(_ => scope is null || scope.HasFeature(Tracks.CodeJudge))
                .GroupBy(p => p.Section, StringComparer.OrdinalIgnoreCase)
                .Select(g => new SectionProgressDto(g.Key, g.Count(p => solved.Contains(p.Id)), g.Count()))
                .OrderBy(s => s.Section, StringComparer.Ordinal)
                .ToArray();

            var lessonDone = await db.LessonProgress.AsNoTracking().Select(l => new { l.LessonId, l.CompletedUtc }).ToListAsync(ct);
            var lessonProgress = new LessonProgressDto(
                lessonDone.Count(l => catalog.FindLesson(l.LessonId) is not null), catalog.Lessons.Count);

            var days = reviews.Select(r => LocalDay(r.LastReviewedUtc))
                .Concat(submissions.Select(s => LocalDay(s.CreatedUtc)))
                .Concat(answers.Select(a => LocalDay(a.AnsweredUtc)))
                .Concat(lessonDone.Select(l => LocalDay(l.CompletedUtc)))
                .ToHashSet();

            var sections = catalog.Sections.Where(s => scope is null || scope.SectionIds.Contains(s.Id)).Select(s => new SectionProgressItemDto(s.Id, s.Name, s.Icon,
                CardStats.Compute(
                    catalog.TopicsInSection(s.Id).SelectMany(t => catalog.Cards.Where(c =>
                        string.Equals(c.TopicId, t.Id, StringComparison.OrdinalIgnoreCase))),
                    reviewByCard, today))).ToArray();

            return Results.Ok(new ProgressDto(topics, problems, Streak(days, today), sections, lessonProgress));
        });

        return app;
    }

    // Consecutive active days ending today; if today is still empty, count from yesterday.
    private static int Streak(HashSet<DateOnly> days, DateOnly today)
    {
        var day = days.Contains(today) ? today : today.AddDays(-1);
        var streak = 0;
        while (days.Contains(day))
        {
            streak++;
            day = day.AddDays(-1);
        }
        return streak;
    }
}
