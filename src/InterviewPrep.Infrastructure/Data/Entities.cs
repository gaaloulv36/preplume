using InterviewPrep.Core.Execution;

namespace InterviewPrep.Infrastructure.Data;

public class Submission
{
    public int Id { get; set; }
    public string ProblemId { get; set; } = "";
    public string Code { get; set; } = "";
    public RunStatus Status { get; set; }
    public DateTime CreatedUtc { get; set; }
}

public class ReviewStateEntity
{
    public string CardId { get; set; } = "";
    public double EaseFactor { get; set; }
    public int Repetitions { get; set; }
    public int IntervalDays { get; set; }
    public DateOnly DueDate { get; set; }
    public DateTime LastReviewedUtc { get; set; }
}

public class LessonProgress
{
    public string LessonId { get; set; } = "";
    public DateTime CompletedUtc { get; set; }
}

public class InterviewSession
{
    public Guid Id { get; set; }
    public DateTime StartedUtc { get; set; }
    public DateTime EndsUtc { get; set; }
    public string? JobDescription { get; set; }
    /// <summary>Comma-joined topic ids the session was built from.</summary>
    public string TopicIdsCsv { get; set; } = "";
    public List<SessionQuestion> Questions { get; set; } = [];
    public List<SessionAnswer> Answers { get; set; } = [];
}

public class SessionQuestion
{
    public int Id { get; set; }
    public Guid SessionId { get; set; }
    public int Order { get; set; }
    public string CardId { get; set; } = "";
}

public class SessionAnswer
{
    public int Id { get; set; }
    public Guid SessionId { get; set; }
    public string CardId { get; set; } = "";
    public string AnswerText { get; set; } = "";
    public int SelfScore { get; set; }
    public DateTime AnsweredUtc { get; set; }
    public bool Late { get; set; }
}
