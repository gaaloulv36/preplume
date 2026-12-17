using InterviewPrep.Api.Stats;
using InterviewPrep.Api.Users;
using InterviewPrep.Core.Content;
using InterviewPrep.Infrastructure.Data;

namespace InterviewPrep.Api.Endpoints;

/// <summary>A field with its card counts over the field plus core (both 0 while the field is coming soon).</summary>
public record TrackDto(
    string Id, string Name, string Icon, string Accent, string Description, string[] Features, TrackStatus Status,
    int CardCount, int DueCount);

/// <summary>What a <c>?track=</c> filter keeps: the track's sections plus core, and their topics.</summary>
public sealed class TrackScope
{
    public TrackScope(ContentCatalog catalog, Track track)
    {
        Track = track;
        SectionIds = catalog.SectionIdsFor(track.Id);
        TopicIds = catalog.Topics.Where(t => SectionIds.Contains(t.SectionId))
            .Select(t => t.Id).ToHashSet(StringComparer.OrdinalIgnoreCase);
    }

    public Track Track { get; }
    public IReadOnlySet<string> SectionIds { get; }
    public IReadOnlySet<string> TopicIds { get; }

    public bool HasFeature(string feature) => Track.Features.Contains(feature, StringComparer.Ordinal);
    public bool Includes(QuestionCard card) => TopicIds.Contains(card.TopicId);
}

public static class TrackFilter
{
    /// <summary>
    /// Resolves an optional track filter. Returns null (no error) with a null scope when no track was given, so
    /// callers behave exactly as before. An unknown, empty or coming-soon track is a 400.
    /// </summary>
    public static IResult? Resolve(ContentCatalog catalog, string? track, out TrackScope? scope)
    {
        scope = null;
        if (track is null) return null;
        var found = string.IsNullOrWhiteSpace(track) ? null : catalog.FindTrack(track);
        if (found is null)
        {
            var ready = catalog.Tracks.Where(t => t.Status == TrackStatus.Ready).Select(t => t.Id);
            return Results.BadRequest(new { error = $"track must be one of: {string.Join(", ", ready)}." });
        }
        if (found.Status != TrackStatus.Ready)
            return Results.BadRequest(new { error = $"track '{found.Id}' is coming soon." });
        scope = new TrackScope(catalog, found);
        return null;
    }
}

public static class TrackEndpoints
{
    public static IEndpointRouteBuilder MapTrackEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/tracks", async (ContentCatalog catalog, AppDbContext db, UserClock clock, CancellationToken ct) =>
        {
            var states = await CardStats.LoadStates(db, ct);
            var today = clock.Today;
            var result = catalog.Tracks.Select(t =>
            {
                var stats = t.Status == TrackStatus.Ready
                    ? CardStats.Compute(catalog.Cards.Where(new TrackScope(catalog, t).Includes), states, today)
                    : null;
                return new TrackDto(t.Id, t.Name, t.Icon, t.Accent, t.Description, t.Features, t.Status,
                    stats?.Cards ?? 0, stats?.DueToday ?? 0);
            }).ToArray();
            return Results.Ok(result);
        });

        return app;
    }
}
