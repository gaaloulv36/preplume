using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace InterviewPrep.Infrastructure.Data;

/// <summary>Used only by `dotnet ef`. Creating a migration never connects, so no real database is needed here.</summary>
public sealed class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseNpgsql("Host=localhost;Database=design_time_only").Options, new NoUser());

    private sealed class NoUser : ICurrentUser
    {
        public string Id => "";
    }
}
