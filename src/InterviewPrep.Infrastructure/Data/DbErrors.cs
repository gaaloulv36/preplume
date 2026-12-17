using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace InterviewPrep.Infrastructure.Data;

public static class DbErrors
{
    /// <summary>True when the save failed because a primary key or unique index value already exists.</summary>
    public static bool IsUniqueViolation(DbUpdateException ex) =>
        ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation };
}
