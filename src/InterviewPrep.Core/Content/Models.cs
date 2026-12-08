using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace InterviewPrep.Core.Content;

/// <summary>Coding-problem difficulty; drives solved-XP. Cards use <see cref="CardLevel"/> instead.</summary>
public enum Difficulty { Easy, Medium, Hard }

/// <summary>Interview level of a card, lowest to highest. Serialised lower-case (junior, mid, senior, olympian).</summary>
public enum CardLevel
{
    [JsonStringEnumMemberName("junior")] Junior,
    [JsonStringEnumMemberName("mid")] Mid,
    [JsonStringEnumMemberName("senior")] Senior,
    [JsonStringEnumMemberName("olympian")] Olympian,
}

public static class CardLevels
{
    /// <summary>The wire names, in level order.</summary>
    public static readonly string[] Names = ["junior", "mid", "senior", "olympian"];

    public static string Name(CardLevel level) => Names[(int)level];

    /// <summary>Parses a level by name (case-insensitive). Numbers and other names are rejected.</summary>
    public static bool TryParse([NotNullWhen(true)] string? text, out CardLevel level)
    {
        level = default;
        if (text is null) return false;
        var i = Array.FindIndex(Names, n => string.Equals(n, text, StringComparison.OrdinalIgnoreCase));
        if (i < 0) return false;
        level = (CardLevel)i;
        return true;
    }

    public static string Expected => "one of: " + string.Join(", ", Names);
}

public enum CardKind { Technical, Concept, Behavioral }

public record Section(string Id, string Name, string Icon, string Description);

public record Topic(string Id, string Name, string SectionId, string[] Synonyms, int ProfileWeight);

public record QuestionCard(
    string Id,
    string TopicId,
    CardKind Kind,
    string Question,
    string ShortAnswer,
    string AnswerMarkdown,
    string[] Tags,
    CardLevel Level);

public record TestCase(string Name, JsonElement[] Args, JsonElement Expected, bool Hidden);

public record CodingProblem(
    string Id,
    string Title,
    string Section,
    string Pattern,
    Difficulty Difficulty,
    string[] Tags,
    string MethodName,
    bool OrderInsensitive,
    TestCase[] Tests,
    string DescriptionMarkdown,
    string StarterCode,
    string ReferenceSolution);
