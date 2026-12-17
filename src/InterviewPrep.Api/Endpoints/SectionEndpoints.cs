using InterviewPrep.Api.Stats;
using InterviewPrep.Api.Users;
using InterviewPrep.Core.Content;
using InterviewPrep.Infrastructure.Data;

namespace InterviewPrep.Api.Endpoints;

public record SectionTopicDto(string Id, string Name, int ProfileWeight, SectionStatsDto Stats);

/// <summary><see cref="Track"/> is the section's field id, or "core" for sections shown in every field.</summary>
public record SectionDto(
    string Id, string Name, string Icon, string Description, SectionTopicDto[] Topics, SectionStatsDto Stats, string Track);

public static class SectionEndpoints
{
    public static IEndpointRouteBuilder MapSectionEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/sections", async (string? track, ContentCatalog catalog, AppDbContext db, UserClock clock, CancellationToken ct) =>
        {
            if (TrackFilter.Resolve(catalog, track, out var scope) is { } invalid) return invalid;
            var states = await CardStats.LoadStates(db, ct);
            var today = clock.Today;
            return Results.Ok(catalog.Sections
                .Where(s => scope is null || scope.SectionIds.Contains(s.Id))
                .Select(s => ToDto(s, catalog, states, today)).ToArray());
        });

        app.MapGet("/api/sections/{id}", async (string id, ContentCatalog catalog, AppDbContext db, UserClock clock, CancellationToken ct) =>
        {
            var section = catalog.FindSection(id);
            if (section is null) return Results.NotFound();
            var states = await CardStats.LoadStates(db, ct);
            return Results.Ok(ToDto(section, catalog, states, clock.Today));
        });

        return app;
    }

    private static SectionDto ToDto(
        Section section, ContentCatalog catalog, IReadOnlyDictionary<string, ReviewStateEntity> states, DateOnly today)
    {
        var topics = catalog.TopicsInSection(section.Id);
        var topicDtos = topics.Select(t => new SectionTopicDto(t.Id, t.Name, t.ProfileWeight,
            CardStats.Compute(CardsOf(catalog, t.Id), states, today))).ToArray();
        var sectionCards = topics.SelectMany(t => CardsOf(catalog, t.Id));
        return new SectionDto(section.Id, section.Name, section.Icon, section.Description, topicDtos,
            CardStats.Compute(sectionCards, states, today), section.Track);
    }

    private static IEnumerable<QuestionCard> CardsOf(ContentCatalog catalog, string topicId) =>
        catalog.Cards.Where(c => string.Equals(c.TopicId, topicId, StringComparison.OrdinalIgnoreCase));
}
