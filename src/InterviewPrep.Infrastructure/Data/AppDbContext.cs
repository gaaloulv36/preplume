using Microsoft.EntityFrameworkCore;

namespace InterviewPrep.Infrastructure.Data;

/// <summary>Every query and write is limited to <see cref="CurrentUserId"/>; row-level security enforces the same rule again.</summary>
public class AppDbContext(DbContextOptions<AppDbContext> options, ICurrentUser user) : DbContext(options)
{
    public string CurrentUserId => user.Id;

    public DbSet<Submission> Submissions => Set<Submission>();
    public DbSet<ReviewStateEntity> ReviewStates => Set<ReviewStateEntity>();

    public DbSet<UserSettings> UserSettings => Set<UserSettings>();

    public DbSet<LessonProgress> LessonProgress => Set<LessonProgress>();

    public DbSet<XpEvent> XpEvents => Set<XpEvent>();

    public DbSet<InterviewSession> Sessions => Set<InterviewSession>();
    public DbSet<SessionQuestion> SessionQuestions => Set<SessionQuestion>();
    public DbSet<SessionAnswer> SessionAnswers => Set<SessionAnswer>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ReviewStateEntity>(e =>
        {
            e.HasKey(r => new { r.UserId, r.CardId });
            e.HasQueryFilter(r => r.UserId == CurrentUserId);
        });

        modelBuilder.Entity<UserSettings>(e =>
        {
            e.HasKey(s => s.UserId);
            e.HasQueryFilter(s => s.UserId == CurrentUserId);
        });

        modelBuilder.Entity<LessonProgress>(e =>
        {
            e.HasKey(l => new { l.UserId, l.LessonId });
            e.HasQueryFilter(l => l.UserId == CurrentUserId);
        });

        modelBuilder.Entity<XpEvent>(e =>
        {
            e.HasIndex(x => new { x.UserId, x.Key }).IsUnique();
            e.HasIndex(x => new { x.UserId, x.OccurredUtc });
            e.HasQueryFilter(x => x.UserId == CurrentUserId);
        });

        // The user is part of the session's key, so a question or answer can never belong to another user's session.
        modelBuilder.Entity<InterviewSession>(e =>
        {
            e.HasKey(s => new { s.UserId, s.Id });
            e.HasMany(s => s.Questions).WithOne().HasForeignKey(q => new { q.UserId, q.SessionId }).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(s => s.Answers).WithOne().HasForeignKey(a => new { a.UserId, a.SessionId }).OnDelete(DeleteBehavior.Cascade);
            e.HasQueryFilter(s => s.UserId == CurrentUserId);
        });
        modelBuilder.Entity<SessionQuestion>().HasQueryFilter(q => q.UserId == CurrentUserId);
        modelBuilder.Entity<SessionAnswer>(e =>
        {
            e.HasIndex(a => new { a.UserId, a.SessionId, a.CardId }).IsUnique();
            e.HasQueryFilter(a => a.UserId == CurrentUserId);
        });

        modelBuilder.Entity<Submission>(e =>
        {
            e.HasIndex(s => new { s.UserId, s.ProblemId });
            e.Property(s => s.Status).HasConversion<string>();
            e.HasQueryFilter(s => s.UserId == CurrentUserId);
        });
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        RejectOtherUsersRows();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken ct = default)
    {
        RejectOtherUsersRows();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, ct);
    }

    private void RejectOtherUsersRows()
    {
        if (ChangeTracker.Entries<IUserOwned>().Any(e => e.State != EntityState.Unchanged
                && (e.Entity.UserId.Length == 0 || e.Entity.UserId != CurrentUserId)))
            throw new InvalidOperationException("Refused to save a row that does not belong to the current user.");
    }
}
