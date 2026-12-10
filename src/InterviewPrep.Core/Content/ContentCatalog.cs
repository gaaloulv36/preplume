using InterviewPrep.Core.Rewards;

namespace InterviewPrep.Core.Content;

public sealed class ContentCatalog(
    IReadOnlyList<Section> sections,
    IReadOnlyList<Topic> topics,
    IReadOnlyList<QuestionCard> cards,
    IReadOnlyList<CodingProblem> problems,
    IReadOnlyList<Lesson> lessons,
    IReadOnlyList<Rank> ranks,
    IReadOnlyList<Track> tracks)
{
    private readonly Dictionary<string, Section> _sections = Index(sections, s => s.Id);
    private readonly Dictionary<string, Topic> _topics = Index(topics, t => t.Id);
    private readonly Dictionary<string, QuestionCard> _cards = Index(cards, c => c.Id);
    private readonly Dictionary<string, CodingProblem> _problems = Index(problems, p => p.Id);

    private readonly Dictionary<string, Lesson> _lessons = Index(lessons, l => l.Id);
    private readonly Dictionary<string, Track> _tracks = Index(tracks, t => t.Id);

    public IReadOnlyList<Section> Sections { get; } = sections;
    public IReadOnlyList<Topic> Topics { get; } = topics;
    public IReadOnlyList<QuestionCard> Cards { get; } = cards;
    public IReadOnlyList<CodingProblem> Problems { get; } = problems;

    public IReadOnlyList<Lesson> Lessons { get; } = lessons.OrderBy(l => l.Order).ThenBy(l => l.Id, StringComparer.Ordinal).ToList();

    public IReadOnlyList<Rank> Ranks { get; } = ranks.OrderBy(r => r.MinXp).ToList();

    /// <summary>The fields in file order. The reserved <see cref="Content.Tracks.Core"/> is not one of them.</summary>
    public IReadOnlyList<Track> Tracks { get; } = tracks;

    public Track? FindTrack(string id) => _tracks.GetValueOrDefault(id);

    /// <summary>The ids of the track's sections plus every core section (case-insensitive set).</summary>
    public IReadOnlySet<string> SectionIdsFor(string trackId) =>
        Sections
            .Where(s => string.Equals(s.Track, trackId, StringComparison.OrdinalIgnoreCase)
                || string.Equals(s.Track, Content.Tracks.Core, StringComparison.OrdinalIgnoreCase))
            .Select(s => s.Id)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

    public Lesson? FindLesson(string id) => _lessons.GetValueOrDefault(id);
    public Section? FindSection(string id) => _sections.GetValueOrDefault(id);
    public IReadOnlyList<Topic> TopicsInSection(string sectionId) =>
        Topics.Where(t => string.Equals(t.SectionId, sectionId, StringComparison.OrdinalIgnoreCase)).ToList();
    public Topic? FindTopic(string id) => _topics.GetValueOrDefault(id);
    public QuestionCard? FindCard(string id) => _cards.GetValueOrDefault(id);
    public CodingProblem? FindProblem(string id) => _problems.GetValueOrDefault(id);

    private static Dictionary<string, T> Index<T>(IReadOnlyList<T> items, Func<T, string> key)
    {
        var map = new Dictionary<string, T>(StringComparer.OrdinalIgnoreCase);
        foreach (var item in items) map.TryAdd(key(item), item);
        return map;
    }
}
