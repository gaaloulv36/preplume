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
