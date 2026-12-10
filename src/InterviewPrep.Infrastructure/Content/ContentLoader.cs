using System.Text.Json;
using System.Text.Json.Serialization;
using InterviewPrep.Core.Content;
using InterviewPrep.Core.Rewards;

namespace InterviewPrep.Infrastructure.Content;

public static class ContentLoader
{
    /// <summary>Upper bound for a card's spoken short answer, measured after trimming.</summary>
    private const int ShortAnswerMaxLength = 400;

    private static readonly string[] ValidSections = ["algorithms", "dotnet-internals"];

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
        AllowTrailingCommas = true,
        ReadCommentHandling = JsonCommentHandling.Skip,
    };

    // DTOs use nullable members so a missing field is detected explicitly (no silent defaults).
    private sealed record TopicDto(string? Id, string? Name, string? Section, string[]? Synonyms, int? ProfileWeight);

    private sealed record SectionDto(string? Id, string? Name, string? Icon, string? Description, string? Track);

    private sealed record TrackDto(
        string? Id, string? Name, string? Icon, string? Accent, string? Description, string[]? Features, string? Status);

    private sealed record CardDto(
        string? Id, CardKind? Kind, string? Question, string? ShortAnswer, string? AnswerMarkdown, string[]? Tags, string? Level);

    // A missing "expected" deserializes to a JsonElement with ValueKind Undefined; an explicit null is allowed.
    private sealed record TestCaseDto(string? Name, JsonElement[]? Args, JsonElement Expected, bool? Hidden);

    private sealed record ProblemDto(
        string? Title, string? Pattern, Difficulty? Difficulty, string[]? Tags, string? MethodName,
        bool OrderInsensitive, TestCaseDto[]? Tests);

    private sealed record LessonDto(
        string? Id, string? Title, string? Summary, int? Minutes, int? Order, string[]? RelatedTopicIds);

    private sealed record RankDto(string? Id, string? Name, string? Title, int? MinXp, string? Icon, string? Lore);

    public static ContentCatalog Load(string contentRoot)
    {
        if (!Directory.Exists(contentRoot))
            throw new ContentValidationException(contentRoot, "content directory not found");

        var tracks = LoadTracks(Path.Combine(contentRoot, "tracks.json"));
        var sections = LoadSections(Path.Combine(contentRoot, "sections.json"), tracks);
        var topics = LoadTopics(Path.Combine(contentRoot, "topics.json"), sections);
        var cards = LoadCards(Path.Combine(contentRoot, "cards"), topics);
        var problems = LoadProblems(Path.Combine(contentRoot, "problems"));
        var lessons = LoadLessons(Path.Combine(contentRoot, "soft-skills"), topics);
        var ranks = LoadRanks(Path.Combine(contentRoot, "ranks.json"));
        return new ContentCatalog(sections, topics, cards, problems, lessons, ranks, tracks);
    }

    private static List<Track> LoadTracks(string path)
    {
        var raw = ReadJson<TrackDto[]>(path);
        var tracks = new List<Track>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var t in raw)
        {
            if (string.IsNullOrWhiteSpace(t?.Id)) throw new ContentValidationException(path, "track missing id");
            if (string.Equals(t.Id, Tracks.Core, StringComparison.OrdinalIgnoreCase))
                throw new ContentValidationException(path, $"track id '{t.Id}' is reserved");
            if (string.IsNullOrWhiteSpace(t.Name)) throw new ContentValidationException(path, $"track '{t.Id}' missing name");
            if (string.IsNullOrWhiteSpace(t.Icon)) throw new ContentValidationException(path, $"track '{t.Id}' missing icon");
            if (string.IsNullOrWhiteSpace(t.Accent)) throw new ContentValidationException(path, $"track '{t.Id}' missing accent");
            if (string.IsNullOrWhiteSpace(t.Description)) throw new ContentValidationException(path, $"track '{t.Id}' missing description");
            if (string.IsNullOrEmpty(t.Status)) throw new ContentValidationException(path, $"track '{t.Id}' missing status");
            var statusIndex = Array.IndexOf(Tracks.StatusNames, t.Status);
            if (statusIndex < 0)
                throw new ContentValidationException(path,
                    $"track '{t.Id}' has unknown status '{t.Status}' (expected one of: {string.Join(", ", Tracks.StatusNames)})");
            var features = t.Features ?? [];
            foreach (var feature in features)
                if (!Tracks.KnownFeatures.Contains(feature))
                    throw new ContentValidationException(path,
                        $"track '{t.Id}' has unknown feature '{feature}' (expected one of: {string.Join(", ", Tracks.KnownFeatures)})");
            if (!seen.Add(t.Id)) throw new ContentValidationException(path, $"duplicate id '{t.Id}'");
            tracks.Add(new Track(t.Id, t.Name, t.Icon, t.Accent, t.Description, features.Distinct().ToArray(), (TrackStatus)statusIndex));
        }
        var ready = tracks.Count(t => t.Status == TrackStatus.Ready);
        if (ready != 1)
            throw new ContentValidationException(path, $"exactly one track must be ready (found {ready})");
        return tracks;
    }

    private static List<Section> LoadSections(string path, List<Track> tracks)
    {
        var trackIds = new HashSet<string>(tracks.Select(t => t.Id).Append(Tracks.Core), StringComparer.OrdinalIgnoreCase);
        var raw = ReadJson<SectionDto[]>(path);
        var sections = new List<Section>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var s in raw)
        {
            if (string.IsNullOrWhiteSpace(s?.Id)) throw new ContentValidationException(path, "section missing id");
            if (string.IsNullOrWhiteSpace(s.Name)) throw new ContentValidationException(path, $"section '{s.Id}' missing name");
            if (string.IsNullOrWhiteSpace(s.Icon)) throw new ContentValidationException(path, $"section '{s.Id}' missing icon");
            if (string.IsNullOrWhiteSpace(s.Description)) throw new ContentValidationException(path, $"section '{s.Id}' missing description");
            if (string.IsNullOrWhiteSpace(s.Track)) throw new ContentValidationException(path, $"section '{s.Id}' missing track");
            if (!trackIds.Contains(s.Track))
                throw new ContentValidationException(path, $"section '{s.Id}' has unknown track '{s.Track}'");
            if (!seen.Add(s.Id)) throw new ContentValidationException(path, $"duplicate id '{s.Id}'");
            // Store the canonical id (tracks.json spelling, or "core") so comparisons stay simple.
            var track = tracks.FirstOrDefault(t => string.Equals(t.Id, s.Track, StringComparison.OrdinalIgnoreCase))?.Id ?? Tracks.Core;
            sections.Add(new Section(s.Id, s.Name, s.Icon, s.Description, track));
        }
        return sections;
    }

    private static List<Rank> LoadRanks(string path)
    {
        var raw = ReadJson<RankDto[]>(path);
        if (raw.Length == 0) throw new ContentValidationException(path, "at least one rank is required");
        var ranks = new List<Rank>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var r in raw)
        {
            if (string.IsNullOrWhiteSpace(r?.Id)) throw new ContentValidationException(path, "rank missing id");
            if (string.IsNullOrWhiteSpace(r.Name)) throw new ContentValidationException(path, $"rank '{r.Id}' missing name");
            if (string.IsNullOrWhiteSpace(r.Title)) throw new ContentValidationException(path, $"rank '{r.Id}' missing title");
            if (r.MinXp is not { } minXp) throw new ContentValidationException(path, $"rank '{r.Id}' missing minXp");
            if (string.IsNullOrWhiteSpace(r.Icon)) throw new ContentValidationException(path, $"rank '{r.Id}' missing icon");
            if (string.IsNullOrWhiteSpace(r.Lore)) throw new ContentValidationException(path, $"rank '{r.Id}' missing lore");
            if (!seen.Add(r.Id)) throw new ContentValidationException(path, $"duplicate id '{r.Id}'");
            if (ranks.Count == 0 && minXp != 0)
                throw new ContentValidationException(path, $"first rank '{r.Id}' must have minXp 0");
            if (ranks.Count > 0 && minXp <= ranks[^1].MinXp)
                throw new ContentValidationException(path, $"rank '{r.Id}' minXp must be strictly increasing");
            ranks.Add(new Rank(r.Id, r.Name, r.Title, minXp, r.Icon, r.Lore));
        }
        return ranks;
    }

    private static List<Topic> LoadTopics(string path, List<Section> sections)
    {
        var sectionIds = new HashSet<string>(sections.Select(s => s.Id), StringComparer.OrdinalIgnoreCase);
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
            if (string.IsNullOrWhiteSpace(t.Section) || !sectionIds.Contains(t.Section))
                throw new ContentValidationException(path, $"topic '{t.Id}' has unknown section '{t.Section}'");
            if (!seen.Add(t.Id)) throw new ContentValidationException(path, $"duplicate id '{t.Id}'");
            topics.Add(new Topic(t.Id, t.Name, t.Section, t.Synonyms ?? [], weight));
        }
        return topics;
    }

    private static List<Lesson> LoadLessons(string dir, List<Topic> topics)
    {
        var lessons = new List<Lesson>();
        var path = Path.Combine(dir, "lessons.json");
        if (!File.Exists(path)) return lessons;

        var topicIds = new HashSet<string>(topics.Select(t => t.Id), StringComparer.OrdinalIgnoreCase);
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var dto in ReadJson<LessonDto[]>(path))
        {
            if (dto is null || string.IsNullOrWhiteSpace(dto.Id)) throw new ContentValidationException(path, "lesson missing id");
            if (!IsKebab(dto.Id)) throw new ContentValidationException(path, $"lesson id '{dto.Id}' is not kebab-case");
            if (string.IsNullOrWhiteSpace(dto.Title)) throw new ContentValidationException(path, $"lesson '{dto.Id}' missing title");
            if (string.IsNullOrWhiteSpace(dto.Summary)) throw new ContentValidationException(path, $"lesson '{dto.Id}' missing summary");
            if (dto.Minutes is not { } minutes || minutes <= 0) throw new ContentValidationException(path, $"lesson '{dto.Id}' missing or invalid minutes");
            if (dto.Order is not { } order) throw new ContentValidationException(path, $"lesson '{dto.Id}' missing order");
            if (!seen.Add(dto.Id)) throw new ContentValidationException(path, $"duplicate id '{dto.Id}'");
            var related = dto.RelatedTopicIds ?? [];
            foreach (var topicId in related)
                if (!topicIds.Contains(topicId))
                    throw new ContentValidationException(path, $"lesson '{dto.Id}' has unknown topic '{topicId}'");
            var markdown = ReadText(Path.Combine(dir, dto.Id + ".md"));
            lessons.Add(new Lesson(dto.Id, dto.Title, dto.Summary, minutes, order, related, markdown));
        }
        return lessons;
    }

    private static bool IsKebab(string id) =>
        id.All(c => c is >= 'a' and <= 'z' or >= '0' and <= '9' or '-') && !id.StartsWith('-') && !id.EndsWith('-');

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
                var shortAnswer = dto.ShortAnswer?.Trim();
                if (string.IsNullOrEmpty(shortAnswer)) throw new ContentValidationException(file, $"card '{dto.Id}' missing shortAnswer");
                if (shortAnswer.Length > ShortAnswerMaxLength)
                    throw new ContentValidationException(file, $"card '{dto.Id}' shortAnswer is {shortAnswer.Length} characters (max {ShortAnswerMaxLength})");
                if (string.IsNullOrWhiteSpace(dto.AnswerMarkdown)) throw new ContentValidationException(file, $"card '{dto.Id}' missing answerMarkdown");
                if (dto.Kind is not { } kind) throw new ContentValidationException(file, $"card '{dto.Id}' missing kind");
                if (string.IsNullOrEmpty(dto.Level)) throw new ContentValidationException(file, $"card '{dto.Id}' missing level");
                if (!CardLevels.TryParse(dto.Level, out var level))
                    throw new ContentValidationException(file,
                        $"card '{dto.Id}' has unknown level '{dto.Level}' (expected {CardLevels.Expected})");
                if (!seen.Add(dto.Id)) throw new ContentValidationException(file, $"duplicate id '{dto.Id}'");
                cards.Add(new QuestionCard(dto.Id, topic.Id, kind, dto.Question, shortAnswer, dto.AnswerMarkdown,
                    dto.Tags ?? [], level));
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
