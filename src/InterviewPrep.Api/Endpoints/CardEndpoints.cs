using System.Text.Json;
using InterviewPrep.Core.Content;
using InterviewPrep.Core.Review;
using InterviewPrep.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace InterviewPrep.Api.Endpoints;

public record CardDto(
    string Id,
    string TopicId,
    CardKind Kind,
    string Question,
    string AnswerMarkdown,
    string[] Tags,
    Difficulty Difficulty,
    DateOnly? DueDate);

public record ReviewRequest(JsonElement? Grade);

public static class CardEndpoints
{
    public static IEndpointRouteBuilder MapCardEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/cards", async (string? topicId, CardKind? kind, ContentCatalog catalog, AppDbContext db) =>
        {
            var states = await LoadStates(db);
            var cards = catalog.Cards
                .Where(c => topicId is null || string.Equals(c.TopicId, topicId, StringComparison.OrdinalIgnoreCase))
                .Where(c => kind is null || c.Kind == kind)
                .Select(c => ToDto(c, states))
                .ToList();
            return Results.Ok(cards);
        });

        app.MapGet("/api/cards/due", async (string? topicId, int? limit, ContentCatalog catalog, AppDbContext db, TimeProvider time) =>
        {
            var today = Today(time);
            var max = Math.Clamp(limit ?? 20, 1, 100);
            var states = await LoadStates(db);
            var due = catalog.Cards
                .Where(c => topicId is null || string.Equals(c.TopicId, topicId, StringComparison.OrdinalIgnoreCase))
                .Select(c => ToDto(c, states))
                .Where(d => d.DueDate is null || d.DueDate <= today)
                .OrderBy(d => d.DueDate ?? today)
                .ThenBy(d => d.Id, StringComparer.Ordinal)
                .Take(max)
                .ToList();
            return Results.Ok(due);
        });

        app.MapPost("/api/cards/{id}/review", async (string id, ReviewRequest? request, ContentCatalog catalog, AppDbContext db, TimeProvider time) =>
        {
            var card = catalog.FindCard(id);
            if (card is null) return Results.NotFound();
            if (!TryParseGrade(request?.Grade, out var grade))
                return Results.BadRequest(new { error = "grade must be one of: Again, Hard, Good, Easy." });

            var now = time.GetUtcNow().UtcDateTime;
            var today = DateOnly.FromDateTime(now);
            var entity = await db.ReviewStates.FindAsync(card.Id);
            var current = entity is null
                ? ReviewState.New(card.Id, today)
                : new ReviewState(entity.CardId, entity.EaseFactor, entity.Repetitions, entity.IntervalDays, entity.DueDate);
            var next = Sm2.Apply(current, grade, today);

            if (entity is null)
            {
                entity = new ReviewStateEntity { CardId = card.Id };
                db.ReviewStates.Add(entity);
            }
            entity.EaseFactor = next.EaseFactor;
            entity.Repetitions = next.Repetitions;
            entity.IntervalDays = next.IntervalDays;
            entity.DueDate = next.DueDate;
            entity.LastReviewedUtc = now;
            await db.SaveChangesAsync();
            return Results.Ok(next);
        });

        return app;
    }

    private static DateOnly Today(TimeProvider time) => DateOnly.FromDateTime(time.GetUtcNow().UtcDateTime);

    private static async Task<Dictionary<string, DateOnly>> LoadStates(AppDbContext db) =>
        await db.ReviewStates.AsNoTracking()
            .ToDictionaryAsync(r => r.CardId, r => r.DueDate, StringComparer.OrdinalIgnoreCase);

    private static CardDto ToDto(QuestionCard c, Dictionary<string, DateOnly> states) =>
        new(c.Id, c.TopicId, c.Kind, c.Question, c.AnswerMarkdown, c.Tags, c.Difficulty,
            states.TryGetValue(c.Id, out var due) ? due : null);

    private static bool TryParseGrade(JsonElement? element, out ReviewGrade grade)
    {
        grade = default;
        if (element is not { ValueKind: JsonValueKind.String } e) return false;
        var text = e.GetString();
        return Enum.TryParse(text, ignoreCase: true, out grade)
            && Enum.IsDefined(grade)
            && !int.TryParse(text, out _);
    }
}
