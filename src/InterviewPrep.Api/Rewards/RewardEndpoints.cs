namespace InterviewPrep.Api.Rewards;

public static class RewardEndpoints
{
    public static IEndpointRouteBuilder MapRewardEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/rewards", async (XpService xp, CancellationToken ct) => Results.Ok(await xp.GetAsync(ct)));
        return app;
    }
}
