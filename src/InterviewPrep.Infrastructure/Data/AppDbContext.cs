using Microsoft.EntityFrameworkCore;

namespace InterviewPrep.Infrastructure.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Submission> Submissions => Set<Submission>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Submission>(e =>
        {
            e.HasIndex(s => s.ProblemId);
            e.Property(s => s.Status).HasConversion<string>();
        });
    }
}
