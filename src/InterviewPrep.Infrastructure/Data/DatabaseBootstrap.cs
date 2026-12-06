using Microsoft.EntityFrameworkCore;

namespace InterviewPrep.Infrastructure.Data;

public static class DatabaseBootstrap
{
    /// <summary>
    /// Creates the schema on a fresh database. EnsureCreated never adds tables to an existing
    /// database, so tables introduced after a database was first created are added idempotently here.
    /// </summary>
    public static void EnsureSchema(AppDbContext db)
    {
        db.Database.EnsureCreated();
        db.Database.ExecuteSqlRaw(
            """
            CREATE TABLE IF NOT EXISTS "LessonProgress" (
                "LessonId" TEXT NOT NULL CONSTRAINT "PK_LessonProgress" PRIMARY KEY,
                "CompletedUtc" TEXT NOT NULL
            )
            """);
        db.Database.ExecuteSqlRaw(
            """
            CREATE TABLE IF NOT EXISTS "XpEvents" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_XpEvents" PRIMARY KEY AUTOINCREMENT,
                "Key" TEXT NOT NULL,
                "Kind" TEXT NOT NULL,
                "SourceId" TEXT NULL,
                "Xp" INTEGER NOT NULL,
                "OccurredUtc" TEXT NOT NULL
            )
            """);
        db.Database.ExecuteSqlRaw("CREATE UNIQUE INDEX IF NOT EXISTS \"IX_XpEvents_Key\" ON \"XpEvents\" (\"Key\")");
    }
}
