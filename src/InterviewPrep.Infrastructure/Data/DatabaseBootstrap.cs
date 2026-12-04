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
    }
}
