using InterviewPrep.Core.Content;
using InterviewPrep.Core.Matching;
using Microsoft.AspNetCore.Mvc;

namespace InterviewPrep.Api.Endpoints;

public record MatchRequest(string? JobDescription);

public static class MatchEndpoints
{
    public static IEndpointRouteBuilder MapMatchEndpoints(this IEndpointRouteBuilder app)
    {
        // With ?track=, only topics in the field plus core are scored.
        app.MapPost("/api/match", (MatchRequest? request, [FromQuery] string? track, ContentCatalog catalog, JobMatcher matcher) =>
            TrackFilter.Resolve(catalog, track, out var scope) is { } invalid
                ? invalid
                : Results.Ok(matcher.Match(request?.JobDescription, scope?.TopicIds)));
        return app;
    }
}
