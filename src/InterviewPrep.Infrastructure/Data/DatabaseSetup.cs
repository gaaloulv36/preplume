using Microsoft.EntityFrameworkCore;

namespace InterviewPrep.Infrastructure.Data;

public static class DatabaseSetup
{
    public static DbContextOptionsBuilder UsePreplumeDatabase(this DbContextOptionsBuilder options, string connectionString) =>
        options
            // Neon suspends idle databases and drops their connections, so the first query after a pause may need a retry.
            .UseNpgsql(connectionString, pg => pg.EnableRetryOnFailure(maxRetryCount: 3))
            .AddInterceptors(new UserSessionInterceptor());

    /// <summary>Applies migrations with the owner's connection, which the running app never uses for anything else.</summary>
    public static async Task MigrateAsync(string ownerConnectionString, CancellationToken ct = default)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>();
        options.UsePreplumeDatabase(ownerConnectionString);
        await using var db = new AppDbContext(options.Options, new NoUser());
        await db.Database.MigrateAsync(ct);
    }

    /// <summary>Stops startup when the schema is out of date or the app's login could ignore row-level security.</summary>
    public static async Task VerifyAsync(AppDbContext db, CancellationToken ct = default)
    {
        var unsafeLogin = await db.Database.SqlQueryRaw<bool>(
            """
            SELECT (r.rolsuper OR r.rolbypassrls OR EXISTS (
                SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                WHERE n.nspname = 'public' AND c.relkind = 'r' AND pg_has_role(current_user, c.relowner, 'MEMBER'))) AS "Value"
            FROM pg_roles r WHERE r.rolname = current_user
            """).SingleAsync(ct);
        if (unsafeLogin)
            throw new InvalidOperationException(
                "ConnectionStrings:Default uses a database login that can bypass row-level security. " +
                "Use the restricted login; see the Database section of docs/development.md.");

        if ((await db.Database.GetPendingMigrationsAsync(ct)).Any())
            throw new InvalidOperationException(
                "The database schema is out of date. Set ConnectionStrings:Migrations to the owner's connection string " +
                "and start again; see the Database section of docs/development.md.");
    }

    private sealed class NoUser : ICurrentUser
    {
        public string Id => "";
    }
}
