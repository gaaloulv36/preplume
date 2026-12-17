using InterviewPrep.Core.Content;
using InterviewPrep.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace InterviewPrep.Api.Endpoints;

/// <summary>The user's saved choices. <c>FieldId</c> is null until they choose a field.</summary>
public record SettingsDto(string? FieldId);

public static class SettingsEndpoints
{
    public static IEndpointRouteBuilder MapSettingsEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/settings", async (AppDbContext db, CancellationToken ct) =>
            Results.Ok(new SettingsDto(await db.UserSettings.Select(s => s.FieldId).SingleOrDefaultAsync(ct))));

        app.MapPut("/api/settings", async (SettingsDto req, ContentCatalog catalog, AppDbContext db, CancellationToken ct) =>
        {
            if (TrackFilter.Resolve(catalog, req.FieldId ?? "", out var scope) is { } error) return error;
            var fieldId = scope!.Track.Id;
            // One statement, so two first choices at the same moment cannot collide.
            await db.Database.ExecuteSqlAsync(
                $"""
                INSERT INTO "UserSettings" ("UserId", "FieldId") VALUES ({db.CurrentUserId}, {fieldId})
                ON CONFLICT ("UserId") DO UPDATE SET "FieldId" = EXCLUDED."FieldId"
                """, ct);
            return Results.Ok(new SettingsDto(fieldId));
        });

        return app;
    }
}
