using InterviewPrep.Core.Execution;

namespace InterviewPrep.Infrastructure.Data;

public class Submission : IUserOwned
{
    public required string UserId { get; set; }
    public int Id { get; set; }
    public string ProblemId { get; set; } = "";
    public string Code { get; set; } = "";
    public RunStatus Status { get; set; }
    public DateTime CreatedUtc { get; set; }
}

public class ReviewStateEntity : IUserOwned
{
    public required string UserId { get; set; }
    public string CardId { get; set; } = "";
    public double EaseFactor { get; set; }
    public int Repetitions { get; set; }
    public int IntervalDays { get; set; }
    public DateOnly DueDate { get; set; }
    public DateTime LastReviewedUtc { get; set; }
}

/// <summary>One row per user, written when they first choose a field. No row means they have not chosen yet.</summary>
public class UserSettings : IUserOwned
{
    public required string UserId { get; set; }
    /// <summary>The chosen track id from content/tracks.json.</summary>
    public required string FieldId { get; set; }
}

public class LessonProgress : IUserOwned
{
    public required string UserId { get; set; }
    public string LessonId { get; set; } = "";
    public DateTime CompletedUtc { get; set; }
}

public class InterviewSession : IUserOwned
{
    public required string UserId { get; set; }
    public Guid Id { get; set; }
    public DateTime StartedUtc { get; set; }
    public DateTime EndsUtc { get; set; }
    public string? JobDescription { get; set; }
    /// <summary>Comma-joined topic ids the session was built from.</summary>
    public string TopicIdsCsv { get; set; } = "";
    public List<SessionQuestion> Questions { get; set; } = [];
    public List<SessionAnswer> Answers { get; set; } = [];
}

public class SessionQuestion : IUserOwned
{
    public required string UserId { get; set; }
    public int Id { get; set; }
    public Guid SessionId { get; set; }
    public int Order { get; set; }
    public string CardId { get; set; } = "";
}

public class SessionAnswer : IUserOwned
{
    public required string UserId { get; set; }
    public int Id { get; set; }
    public Guid SessionId { get; set; }
    public string CardId { get; set; } = "";
    public string AnswerText { get; set; } = "";
    public int SelfScore { get; set; }
    public DateTime AnsweredUtc { get; set; }
    public bool Late { get; set; }
}
