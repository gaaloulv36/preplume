using Microsoft.EntityFrameworkCore;

namespace InterviewPrep.Infrastructure.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Submission> Submissions => Set<Submission>();
    public DbSet<ReviewStateEntity> ReviewStates => Set<ReviewStateEntity>();

    public DbSet<LessonProgress> LessonProgress => Set<LessonProgress>();

    public DbSet<XpEvent> XpEvents => Set<XpEvent>();

    public DbSet<InterviewSession> Sessions => Set<InterviewSession>();
    public DbSet<SessionQuestion> SessionQuestions => Set<SessionQuestion>();
    public DbSet<SessionAnswer> SessionAnswers => Set<SessionAnswer>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ReviewStateEntity>().HasKey(r => r.CardId);

        modelBuilder.Entity<LessonProgress>().HasKey(l => l.LessonId);

        modelBuilder.Entity<XpEvent>().HasIndex(x => x.Key).IsUnique();

        modelBuilder.Entity<InterviewSession>(e =>
        {
            e.HasMany(s => s.Questions).WithOne().HasForeignKey(q => q.SessionId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(s => s.Answers).WithOne().HasForeignKey(a => a.SessionId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<SessionAnswer>().HasIndex(a => new { a.SessionId, a.CardId }).IsUnique();

        modelBuilder.Entity<Submission>(e =>
        {
            e.HasIndex(s => s.ProblemId);
            e.Property(s => s.Status).HasConversion<string>();
        });
    }
}
