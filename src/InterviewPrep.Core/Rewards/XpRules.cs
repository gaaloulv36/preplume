using InterviewPrep.Core.Content;

namespace InterviewPrep.Core.Rewards;

/// <summary>XP and idempotency key per rewarding action. A key pays at most once.</summary>
public static class XpRules
{
    public const int DailyGoalXp = 50;
    public const int StarXp = 3000;

    /// <summary>A mock-interview answer earns XP only with at least this many characters after trimming.</summary>
    public const int MinAnswerChars = 20;

    /// <summary>The finished-session bonus needs at least this many questions, all answered.</summary>
    public const int MinSessionQuestions = 3;

    public static bool AnswerQualifies(string? answerText) => (answerText?.Trim().Length ?? 0) >= MinAnswerChars;

    public static bool SessionQualifies(int questionCount, int answeredCount) =>
        questionCount >= MinSessionQuestions && answeredCount >= questionCount;

    /// <param name="grade">Again|Hard|Good|Easy (case-insensitive), as named by the API. Again yields 0 XP; callers skip it.</param>
    public static (string Key, int Xp, string Kind) Review(string cardId, string grade, DateOnly localDay)
    {
        var xp = grade?.ToLowerInvariant() switch
        {
            "again" => 0,
            "hard" => 2,
            "good" => 5,
            "easy" => 5,
            _ => throw new ArgumentException($"Unknown grade '{grade}'.", nameof(grade)),
        };
        return ($"review:{cardId}:{localDay:yyyy-MM-dd}", xp, "review");
    }

    public static (string Key, int Xp, string Kind) Mastered(string cardId) =>
        ($"mastered:{cardId}", 10, "mastered");

    public static (string Key, int Xp, string Kind) Solved(string problemId, Difficulty difficulty) =>
        ($"solved:{problemId}", difficulty switch
        {
            Difficulty.Easy => 40,
            Difficulty.Medium => 60,
            Difficulty.Hard => 90,
            _ => throw new ArgumentOutOfRangeException(nameof(difficulty)),
        }, "solved");

    public static (string Key, int Xp, string Kind) Lesson(string lessonId) =>
        ($"lesson:{lessonId}", 25, "lesson");

    public static (string Key, int Xp, string Kind) Answer(Guid sessionId, string cardId) =>
        ($"answer:{sessionId:D}:{cardId}", 8, "answer");

    public static (string Key, int Xp, string Kind) SessionDone(Guid sessionId) =>
        ($"session:{sessionId:D}", 20, "session");

    public static (string Key, int Xp, string Kind) DailyGoal(DateOnly localDay) =>
        ($"daily:{localDay:yyyy-MM-dd}", 10, "daily");
}
