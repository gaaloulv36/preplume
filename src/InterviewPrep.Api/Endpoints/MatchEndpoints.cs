using InterviewPrep.Core.Matching;

namespace InterviewPrep.Api.Endpoints;

public record MatchRequest(string? JobDescription);

public static class MatchEndpoints
{
    public static IEndpointRouteBuilder MapMatchEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/match", (MatchRequest? request, JobMatcher matcher) =>
            Results.Ok(matcher.Match(request?.JobDescription)));
        return app;
    }
}
