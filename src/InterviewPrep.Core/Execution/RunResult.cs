namespace InterviewPrep.Core.Execution;

public enum RunStatus { Passed, Failed, CompileError, RuntimeError, TimeLimitExceeded, Crashed }

public record CompileDiagnostic(int Line, int Column, string Message);

public record TestOutcome(
    string Name,
    bool Passed,
    bool Hidden,
    string? ActualJson,
    string? ExpectedJson,
    string? Error,
    long ElapsedMs);

public record RunResult(RunStatus Status, CompileDiagnostic[] Diagnostics, TestOutcome[] Tests, string Stdout);
