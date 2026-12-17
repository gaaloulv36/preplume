using System.Text.Json;
using InterviewPrep.Api.Rewards;
using InterviewPrep.Api.Stats;
using InterviewPrep.Api.Users;
using InterviewPrep.Core.Rewards;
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
    string ShortAnswer,
    string AnswerMarkdown,
    string[] Tags,
    CardLevel Level,
    DateOnly? DueDate);

public record ReviewRequest(JsonElement? Grade);

/// <summary>Mirrors <see cref="ReviewState"/> field-for-field (same JSON names) plus the optional reward.</summary>
public record ReviewResponse(
    string CardId, double EaseFactor, int Repetitions, int IntervalDays, DateOnly DueDate, RewardDto? Reward);

public static class CardEndpoints
{
    public static IEndpointRouteBuilder MapCardEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/cards", async (string? topicId, string? sectionId, CardKind? kind, string? level, string? track, ContentCatalog catalog, AppDbContext db) =>
        {
            if (!TryParseLevel(level, out var atLevel)) return InvalidLevel();
            if (TrackFilter.Resolve(catalog, track, out var scope) is { } invalid) return invalid;
            if (!TryInSection(catalog, sectionId, out var inSection)) return Results.NotFound();
            var states = await LoadStates(db);
            var cards = catalog.Cards
                .Where(c => topicId is null || string.Equals(c.TopicId, topicId, StringComparison.OrdinalIgnoreCase))
                .Where(inSection)
                .Where(c => scope is null || scope.Includes(c))
                .Where(c => kind is null || c.Kind == kind)
                .Where(c => atLevel is null || c.Level == atLevel)
                .Select(c => ToDto(c, states))
                .ToList();
            return Results.Ok(cards);
        });

        app.MapGet("/api/cards/due", async (string? topicId, string? sectionId, int? limit, string? level, string? track, ContentCatalog catalog, AppDbContext db, UserClock clock) =>
        {
            if (!TryParseLevel(level, out var atLevel)) return InvalidLevel();
            if (TrackFilter.Resolve(catalog, track, out var scope) is { } invalid) return invalid;
            if (!TryInSection(catalog, sectionId, out var inSection)) return Results.NotFound();
            var today = clock.Today;
            var max = Math.Clamp(limit ?? 20, 1, 100);
            var states = await LoadStates(db);
            var due = catalog.Cards
                .Where(c => topicId is null || string.Equals(c.TopicId, topicId, StringComparison.OrdinalIgnoreCase))
                .Where(inSection)
                .Where(c => scope is null || scope.Includes(c))
                .Where(c => atLevel is null || c.Level == atLevel)
                .Select(c => ToDto(c, states))
                .Where(d => CardStats.IsDue(d.DueDate, today))
                .OrderBy(d => d.DueDate ?? today)
                .ThenBy(d => d.Id, StringComparer.Ordinal)
                .Take(max)
                .ToList();
            return Results.Ok(due);
        });

        app.MapPost("/api/cards/{id}/review", async (string id, ReviewRequest? request, ContentCatalog catalog, AppDbContext db, UserClock clock, XpService xp, CancellationToken ct) =>
        {
            var card = catalog.FindCard(id);
            if (card is null) return Results.NotFound();
            if (!TryParseGrade(request?.Grade, out var grade))
                return Results.BadRequest(new { error = "grade must be one of: Again, Hard, Good, Easy." });

            var now = clock.UtcNow;
            var today = clock.Today;
            var entity = await db.ReviewStates.FindAsync([db.CurrentUserId, card.Id], ct);
            var current = entity is null
                ? ReviewState.New(card.Id, today)
                : new ReviewState(entity.CardId, entity.EaseFactor, entity.Repetitions, entity.IntervalDays, entity.DueDate);
            // Only a card that was due (never seen, or due today or earlier) earns XP: cramming a not-due card pays nothing.
            var wasDue = entity is null || entity.DueDate <= today;
            var next = Sm2.Apply(current, grade, today);
            var wasMastered = entity is not null && entity.IntervalDays >= 6;

            if (entity is null)
            {
                entity = new ReviewStateEntity { UserId = db.CurrentUserId, CardId = card.Id };
                db.ReviewStates.Add(entity);
            }
            entity.EaseFactor = next.EaseFactor;
            entity.Repetitions = next.Repetitions;
            entity.IntervalDays = next.IntervalDays;
            entity.DueDate = next.DueDate;
            entity.LastReviewedUtc = now;
            await db.SaveChangesAsync(ct);

            var awards = new List<(string Key, int Xp, string Kind, string? SourceId)>();
            if (wasDue && grade != ReviewGrade.Again)
            {
                var review = XpRules.Review(card.Id, grade.ToString(), today);
                awards.Add((review.Key, review.Xp, review.Kind, card.Id));
            }
            if (wasDue && !wasMastered && next.IntervalDays >= 6)
            {
                var mastered = XpRules.Mastered(card.Id);
                awards.Add((mastered.Key, mastered.Xp, mastered.Kind, card.Id));
            }
            // A not-due review that first reaches mastery pays nothing, and must not be paid later by the backfill either.
            if (!wasDue && !wasMastered && next.IntervalDays >= 6)
            {
                var mastered = XpRules.Mastered(card.Id);
                await xp.ForfeitSafelyAsync(mastered.Key, mastered.Kind, card.Id, ct);
            }
            var reward = await xp.AwardSafelyAsync(awards, ct);
            return Results.Ok(new ReviewResponse(next.CardId, next.EaseFactor, next.Repetitions, next.IntervalDays, next.DueDate, reward));
        });

        return app;
    }

    /// <summary>Parses an optional level filter: absent is "any level"; anything but a level name is invalid.</summary>
    internal static bool TryParseLevel(string? text, out CardLevel? level)
    {
        level = null;
        if (text is null) return true;
        if (!CardLevels.TryParse(text, out var parsed)) return false;
        level = parsed;
        return true;
    }

    internal static IResult InvalidLevel() =>
        Results.BadRequest(new { error = $"level must be {CardLevels.Expected}." });

    // Resolves the optional sectionId filter; false means the section does not exist (404).
    private static bool TryInSection(ContentCatalog catalog, string? sectionId, out Func<QuestionCard, bool> predicate)
    {
        predicate = _ => true;
        if (sectionId is null) return true;
        var section = catalog.FindSection(sectionId);
        if (section is null) return false;
        var topicIds = catalog.TopicsInSection(section.Id).Select(t => t.Id).ToHashSet(StringComparer.OrdinalIgnoreCase);
        predicate = c => topicIds.Contains(c.TopicId);
        return true;
    }

    private static async Task<Dictionary<string, DateOnly>> LoadStates(AppDbContext db) =>
        (await CardStats.LoadStates(db)).ToDictionary(kv => kv.Key, kv => kv.Value.DueDate, StringComparer.OrdinalIgnoreCase);

    private static CardDto ToDto(QuestionCard c, Dictionary<string, DateOnly> states) =>
        new(c.Id, c.TopicId, c.Kind, c.Question, c.ShortAnswer, c.AnswerMarkdown, c.Tags, c.Level,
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
