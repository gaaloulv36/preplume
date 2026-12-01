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
