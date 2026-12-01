using Microsoft.EntityFrameworkCore;

namespace InterviewPrep.Infrastructure.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Submission> Submissions => Set<Submission>();
    public DbSet<ReviewStateEntity> ReviewStates => Set<ReviewStateEntity>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ReviewStateEntity>().HasKey(r => r.CardId);

        modelBuilder.Entity<Submission>(e =>
        {
            e.HasIndex(s => s.ProblemId);
            e.Property(s => s.Status).HasConversion<string>();
        });
    }
}
