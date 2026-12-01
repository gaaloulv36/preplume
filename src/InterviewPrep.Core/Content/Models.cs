using System.Text.Json;

namespace InterviewPrep.Core.Content;

public enum Difficulty { Easy, Medium, Hard }

public enum CardKind { Technical, Concept, Behavioral }

public record Topic(string Id, string Name, string Category, string[] Synonyms, int ProfileWeight);

public record QuestionCard(
    string Id,
    string TopicId,
    CardKind Kind,
    string Question,
    string AnswerMarkdown,
    string[] Tags,
    Difficulty Difficulty);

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
