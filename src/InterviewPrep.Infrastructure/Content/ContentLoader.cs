using System.Text.Json;
using System.Text.Json.Serialization;
using InterviewPrep.Core.Content;

namespace InterviewPrep.Infrastructure.Content;

public static class ContentLoader
{
    private static readonly string[] ValidSections = ["algorithms", "dotnet-internals"];

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
        AllowTrailingCommas = true,
        ReadCommentHandling = JsonCommentHandling.Skip,
    };

    // DTOs use nullable members so a missing field is detected explicitly (no silent defaults).
    private sealed record TopicDto(string? Id, string? Name, string? Category, string[]? Synonyms, int? ProfileWeight);

    private sealed record CardDto(
        string? Id, CardKind? Kind, string? Question, string? AnswerMarkdown, string[]? Tags, Difficulty? Difficulty);

    // A missing "expected" deserializes to a JsonElement with ValueKind Undefined; an explicit null is allowed.
    private sealed record TestCaseDto(string? Name, JsonElement[]? Args, JsonElement Expected, bool? Hidden);

    private sealed record ProblemDto(
        string? Title, string? Pattern, Difficulty? Difficulty, string[]? Tags, string? MethodName,
        bool OrderInsensitive, TestCaseDto[]? Tests);

    public static ContentCatalog Load(string contentRoot)
    {
        if (!Directory.Exists(contentRoot))
            throw new ContentValidationException(contentRoot, "content directory not found");

        var topics = LoadTopics(Path.Combine(contentRoot, "topics.json"));
        var cards = LoadCards(Path.Combine(contentRoot, "cards"), topics);
        var problems = LoadProblems(Path.Combine(contentRoot, "problems"));
        return new ContentCatalog(topics, cards, problems);
    }

    private static List<Topic> LoadTopics(string path)
    {
        var raw = ReadJson<TopicDto[]>(path);
        var topics = new List<Topic>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var t in raw)
        {
            if (string.IsNullOrWhiteSpace(t?.Id)) throw new ContentValidationException(path, "topic missing id");
            if (string.IsNullOrWhiteSpace(t.Name)) throw new ContentValidationException(path, $"topic '{t.Id}' missing name");
            if (t.ProfileWeight is not { } weight) throw new ContentValidationException(path, $"topic '{t.Id}' missing profileWeight");
            if (weight is < 0 or > 3)
                throw new ContentValidationException(path, $"topic '{t.Id}' profileWeight {weight} out of range 0..3");
            if (!seen.Add(t.Id)) throw new ContentValidationException(path, $"duplicate id '{t.Id}'");
            topics.Add(new Topic(t.Id, t.Name, t.Category ?? "", t.Synonyms ?? [], weight));
        }
        return topics;
    }

    private static List<QuestionCard> LoadCards(string dir, List<Topic> topics)
    {
        var cards = new List<QuestionCard>();
        if (!Directory.Exists(dir)) return cards;

        var topicIds = topics.ToDictionary(t => t.Id, StringComparer.OrdinalIgnoreCase);
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var file in Sorted(Directory.GetFiles(dir, "*.json")))
        {
            var fileTopic = Path.GetFileNameWithoutExtension(file);
            if (!topicIds.TryGetValue(fileTopic, out var topic))
                throw new ContentValidationException(file, $"unknown topic '{fileTopic}'");

            foreach (var dto in ReadJson<CardDto[]>(file))
            {
                if (dto is null || string.IsNullOrWhiteSpace(dto.Id)) throw new ContentValidationException(file, "card missing id");
                if (string.IsNullOrWhiteSpace(dto.Question)) throw new ContentValidationException(file, $"card '{dto.Id}' missing question");
                if (string.IsNullOrWhiteSpace(dto.AnswerMarkdown)) throw new ContentValidationException(file, $"card '{dto.Id}' missing answerMarkdown");
                if (dto.Kind is not { } kind) throw new ContentValidationException(file, $"card '{dto.Id}' missing kind");
                if (dto.Difficulty is not { } difficulty) throw new ContentValidationException(file, $"card '{dto.Id}' missing difficulty");
                if (!seen.Add(dto.Id)) throw new ContentValidationException(file, $"duplicate id '{dto.Id}'");
                cards.Add(new QuestionCard(dto.Id, topic.Id, kind, dto.Question, dto.AnswerMarkdown,
                    dto.Tags ?? [], difficulty));
            }
        }
        return cards;
    }

    private static List<CodingProblem> LoadProblems(string dir)
    {
        var problems = new List<CodingProblem>();
        if (!Directory.Exists(dir)) return problems;

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var sectionDir in Sorted(Directory.GetDirectories(dir)))
        {
            var section = Path.GetFileName(sectionDir);
            if (!ValidSections.Contains(section))
                throw new ContentValidationException(sectionDir,
                    $"invalid section '{section}' (expected one of: {string.Join(", ", ValidSections)})");

            foreach (var problemDir in Sorted(Directory.GetDirectories(sectionDir)))
            {
                var id = Path.GetFileName(problemDir);
                var jsonPath = Path.Combine(problemDir, "problem.json");
                var dto = ReadJson<ProblemDto>(jsonPath);

                if (string.IsNullOrWhiteSpace(dto.Title)) throw new ContentValidationException(jsonPath, "missing title");
                if (string.IsNullOrWhiteSpace(dto.MethodName)) throw new ContentValidationException(jsonPath, "missing methodName");
                if (dto.Difficulty is not { } difficulty) throw new ContentValidationException(jsonPath, "missing difficulty");
                if (dto.Tests is null || dto.Tests.Length == 0) throw new ContentValidationException(jsonPath, "problem has no tests");
                var tests = dto.Tests.Select(t => ToTestCase(t, jsonPath)).ToArray();
                if (!seen.Add(id)) throw new ContentValidationException(problemDir, $"duplicate id '{id}'");

                problems.Add(new CodingProblem(
                    id, dto.Title, section, dto.Pattern ?? "", difficulty, dto.Tags ?? [], dto.MethodName,
                    dto.OrderInsensitive, tests,
                    ReadText(Path.Combine(problemDir, "description.md")),
                    ReadText(Path.Combine(problemDir, "starter.cs")),
                    ReadText(Path.Combine(problemDir, "solution.cs"))));
            }
        }
        return problems;
    }

    private static TestCase ToTestCase(TestCaseDto? t, string jsonPath)
    {
        if (t is null || string.IsNullOrWhiteSpace(t.Name) || t.Args is null)
            throw new ContentValidationException(jsonPath, "test case missing name or args");
        if (t.Expected.ValueKind == JsonValueKind.Undefined)
            throw new ContentValidationException(jsonPath, $"test case '{t.Name}' missing expected");
        if (t.Hidden is not { } hidden)
            throw new ContentValidationException(jsonPath, $"test case '{t.Name}' missing hidden");
        return new TestCase(t.Name, t.Args, t.Expected, hidden);
    }

    private static string[] Sorted(string[] paths)
    {
        Array.Sort(paths, StringComparer.Ordinal);
        return paths;
    }

    private static string ReadText(string path)
    {
        string text;
        try
        {
            text = File.ReadAllText(path);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new ContentValidationException(path, e.Message);
        }
        if (string.IsNullOrWhiteSpace(text)) throw new ContentValidationException(path, "file is empty");
        return text;
    }

    private static T ReadJson<T>(string path) where T : class
    {
        T? result;
        try
        {
            result = JsonSerializer.Deserialize<T>(File.ReadAllText(path), Json);
        }
        catch (Exception e) when (e is JsonException or IOException or UnauthorizedAccessException)
        {
            throw new ContentValidationException(path, e.Message);
        }
        return result ?? throw new ContentValidationException(path, "file is empty or null");
    }
}
