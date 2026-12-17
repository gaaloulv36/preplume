using InterviewPrep.Api.Users;
using InterviewPrep.Api.Rewards;
using InterviewPrep.Core.Content;
using InterviewPrep.Core.Rewards;
using InterviewPrep.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace InterviewPrep.Api.Endpoints;

public record LessonSummaryDto(
    string Id, string Title, string Summary, int Minutes, int Order, string[] RelatedTopicIds, bool Completed);

public record LessonDetailDto(
    string Id, string Title, string Summary, int Minutes, int Order, string[] RelatedTopicIds, bool Completed,
    string Markdown, string? PrevId, string? NextId);

public record LessonCompleteResponse(RewardDto? Reward);

public static class LessonEndpoints
{
    public static IEndpointRouteBuilder MapLessonEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/soft-skills/lessons", async (ContentCatalog catalog, AppDbContext db, CancellationToken ct) =>
        {
            var done = await CompletedIds(db, ct);
            return Results.Ok(catalog.Lessons.Select(l => ToSummary(l, done.Contains(l.Id))).ToArray());
        });

        app.MapGet("/api/soft-skills/lessons/{id}", async (string id, ContentCatalog catalog, AppDbContext db, CancellationToken ct) =>
        {
            var lesson = catalog.FindLesson(id);
            if (lesson is null) return Results.NotFound();
            var done = await CompletedIds(db, ct);
            var index = IndexOf(catalog, lesson);
            var prev = index > 0 ? catalog.Lessons[index - 1].Id : null;
            var next = index < catalog.Lessons.Count - 1 ? catalog.Lessons[index + 1].Id : null;
            return Results.Ok(new LessonDetailDto(lesson.Id, lesson.Title, lesson.Summary, lesson.Minutes, lesson.Order,
                lesson.RelatedTopicIds, done.Contains(lesson.Id), lesson.Markdown, prev, next));
        });

        app.MapPost("/api/soft-skills/lessons/{id}/complete", async (string id, ContentCatalog catalog, AppDbContext db, UserClock clock, XpService xp, CancellationToken ct) =>
        {
            var lesson = catalog.FindLesson(id);
            if (lesson is null) return Results.NotFound();
            if (!await db.LessonProgress.AnyAsync(p => p.LessonId == lesson.Id, ct))
            {
                db.LessonProgress.Add(new LessonProgress { UserId = db.CurrentUserId, LessonId = lesson.Id, CompletedUtc = clock.UtcNow });
                await db.SaveChangesAsync(ct);
            }
            // The ledger key makes this pay once ever: re-completing or undoing never repays or refunds.
            var rule = XpRules.Lesson(lesson.Id);
            var reward = await xp.AwardSafelyAsync([(rule.Key, rule.Xp, rule.Kind, lesson.Id)], ct);
            return Results.Ok(new LessonCompleteResponse(reward));
        });

        app.MapDelete("/api/soft-skills/lessons/{id}/complete", async (string id, ContentCatalog catalog, AppDbContext db, CancellationToken ct) =>
        {
            var lesson = catalog.FindLesson(id);
            if (lesson is null) return Results.NotFound();
            await db.LessonProgress.Where(p => p.LessonId == lesson.Id).ExecuteDeleteAsync(ct);
            return Results.NoContent();
        });

        return app;
    }

    private static LessonSummaryDto ToSummary(Lesson l, bool completed) =>
        new(l.Id, l.Title, l.Summary, l.Minutes, l.Order, l.RelatedTopicIds, completed);

    private static int IndexOf(ContentCatalog catalog, Lesson lesson)
    {
        for (var i = 0; i < catalog.Lessons.Count; i++)
            if (ReferenceEquals(catalog.Lessons[i], lesson)) return i;
        return -1;
    }

    private static async Task<HashSet<string>> CompletedIds(AppDbContext db, CancellationToken ct) =>
        (await db.LessonProgress.AsNoTracking().Select(p => p.LessonId).ToListAsync(ct))
        .ToHashSet(StringComparer.OrdinalIgnoreCase);
}
