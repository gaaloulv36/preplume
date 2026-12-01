using InterviewPrep.Core.Content;

namespace InterviewPrep.Core.Execution;

public record RunRequest(string Code, string MethodName, TestCase[] Tests, bool OrderInsensitive, int TimeoutMs = 5000);
