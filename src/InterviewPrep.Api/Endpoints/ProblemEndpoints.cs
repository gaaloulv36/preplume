using InterviewPrep.Api.Users;
using System.Text.Json;
using InterviewPrep.Api.Rewards;
using InterviewPrep.Core.Content;
using InterviewPrep.Core.Execution;
using InterviewPrep.Core.Rewards;
using InterviewPrep.Infrastructure.Data;
using InterviewPrep.Infrastructure.Execution;
using Microsoft.EntityFrameworkCore;

namespace InterviewPrep.Api.Endpoints;

public record ProblemSummary(
    string Id, string Title, string Section, string Pattern, Difficulty Difficulty, string[] Tags, bool Solved);

public record VisibleTest(string Name, JsonElement[] Args, JsonElement Expected);

public record ProblemDetail(
    string Id, string Title, string Section, string Pattern, Difficulty Difficulty, string[] Tags, bool Solved,
    string DescriptionMarkdown, string StarterCode, string MethodName,
    VisibleTest[] VisibleTests, string? LastSubmissionCode);

public record SubmitRequest(string? Code);

public record SolutionResponse(string Code);

/// <summary>Mirrors <see cref="RunResult"/> field-for-field (same JSON names) plus the optional reward.</summary>
public record SubmitResponse(
    RunStatus Status, CompileDiagnostic[] Diagnostics, TestOutcome[] Tests, string Stdout, RewardDto? Reward);

public static class ProblemEndpoints
{
    public static IEndpointRouteBuilder MapProblemEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/problems", async (string? section, ContentCatalog catalog, AppDbContext db, CancellationToken ct) =>
        {
            var solvedIds = (await db.Submissions
                    .Where(s => s.Status == RunStatus.Passed)
                    .Select(s => s.ProblemId)
                    .Distinct()
                    .ToListAsync(ct))
                .ToHashSet(StringComparer.OrdinalIgnoreCase);

            var problems = catalog.Problems.AsEnumerable();
            if (!string.IsNullOrWhiteSpace(section))
                problems = problems.Where(p => string.Equals(p.Section, section, StringComparison.OrdinalIgnoreCase));

            return Results.Ok(problems.Select(p => Summarize(p, solvedIds.Contains(p.Id))).ToArray());
        });

        app.MapGet("/api/problems/{id}", async (string id, ContentCatalog catalog, AppDbContext db, CancellationToken ct) =>
        {
            var p = catalog.FindProblem(id);
            if (p is null) return Results.NotFound();

            var solved = await db.Submissions.AnyAsync(s => s.ProblemId == p.Id && s.Status == RunStatus.Passed, ct);
            var last = await db.Submissions
                .Where(s => s.ProblemId == p.Id)
                .OrderByDescending(s => s.Id)
                .Select(s => s.Code)
                .FirstOrDefaultAsync(ct);

            var visible = p.Tests.Where(t => !t.Hidden)
                .Select(t => new VisibleTest(t.Name, t.Args, t.Expected))
                .ToArray();
            var s0 = Summarize(p, solved);
            return Results.Ok(new ProblemDetail(
                s0.Id, s0.Title, s0.Section, s0.Pattern, s0.Difficulty, s0.Tags, s0.Solved,
                p.DescriptionMarkdown, p.StarterCode, p.MethodName, visible, last));
        });

        app.MapPost("/api/problems/{id}/submit", async (
            string id, SubmitRequest? body, ContentCatalog catalog, AppDbContext db,
            ICodeExecutionService executor, UserClock clock, XpService xp, CancellationToken ct) =>
        {
            var p = catalog.FindProblem(id);
            if (p is null) return Results.NotFound();
            if (string.IsNullOrWhiteSpace(body?.Code))
                return Results.BadRequest(new { error = "Code is required." });

            var result = await executor.RunAsync(
                new RunRequest(body.Code, p.MethodName, p.Tests, p.OrderInsensitive), ct);

            db.Submissions.Add(new Submission
            {
                UserId = db.CurrentUserId,
                ProblemId = p.Id,
                Code = body.Code,
                Status = result.Status,
                CreatedUtc = clock.UtcNow,
            });
            await db.SaveChangesAsync(ct);

            var sanitized = result with
            {
                Tests = result.Tests
                    .Select(t => t.Hidden ? t with { ActualJson = null, ExpectedJson = null } : t)
                    .ToArray(),
            };

            RewardDto? reward = null;
            if (result.Status == RunStatus.Passed)
            {
                var solved = XpRules.Solved(p.Id, p.Difficulty);
                reward = await xp.AwardSafelyAsync([(solved.Key, solved.Xp, solved.Kind, p.Id)], ct);
            }
            return Results.Ok(new SubmitResponse(sanitized.Status, sanitized.Diagnostics, sanitized.Tests, sanitized.Stdout, reward));
        });

        app.MapGet("/api/problems/{id}/solution", (string id, ContentCatalog catalog) =>
        {
            var p = catalog.FindProblem(id);
            return p is null ? Results.NotFound() : Results.Ok(new SolutionResponse(p.ReferenceSolution));
        });

        return app;
    }

    private static ProblemSummary Summarize(CodingProblem p, bool solved) =>
        new(p.Id, p.Title, p.Section, p.Pattern, p.Difficulty, p.Tags, solved);
}
