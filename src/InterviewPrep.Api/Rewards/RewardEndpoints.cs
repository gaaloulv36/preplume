using InterviewPrep.Core.Content;

namespace InterviewPrep.Api.Rewards;

public static class RewardEndpoints
{
    public static IEndpointRouteBuilder MapRewardEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/rewards", async (XpService xp, XpBackfillLog backfilled, CancellationToken ct) =>
        {
            await xp.BackfillOnceAsync(backfilled, ct);
            return Results.Ok(await xp.GetAsync(ct));
        });
        // The whole ladder (ascending by minXp), for the Ranks page.
        app.MapGet("/api/ranks", (ContentCatalog catalog) =>
            Results.Ok(catalog.Ranks.OrderBy(r => r.MinXp).Select(r => new RankDto(r.Id, r.Name, r.Title, r.Icon, r.Lore, r.MinXp)).ToArray()));
        return app;
    }
}
