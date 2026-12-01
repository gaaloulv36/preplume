namespace InterviewPrep.Infrastructure.Content;

public class ContentValidationException(string filePath, string reason)
    : Exception($"{filePath}: {reason}")
{
    public string FilePath { get; } = filePath;
    public string Reason { get; } = reason;
}
