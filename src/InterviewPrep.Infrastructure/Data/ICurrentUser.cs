namespace InterviewPrep.Infrastructure.Data;

/// <summary>Whose data the current operation may touch.</summary>
public interface ICurrentUser
{
    string Id { get; }
}

/// <summary>A row that belongs to exactly one user. Filtered in <see cref="AppDbContext"/> and by row-level security.</summary>
public interface IUserOwned
{
    string UserId { get; }
}
