using System.Text.RegularExpressions;
using InterviewPrep.Core.Content;

namespace InterviewPrep.Core.Matching;

public sealed class JobMatcher
{
    private const string BehavioralId = "behavioral";

    private readonly (Topic Topic, Regex[] Patterns)[] _compiled;

    public JobMatcher(IReadOnlyList<Topic> topics)
    {
        _compiled = topics
            .Select(t => (t, t.Synonyms.Append(t.Name)
                .Where(term => !string.IsNullOrWhiteSpace(term))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Select(term => new Regex(
                    @"(?<![\w#+.])" + Regex.Escape(term) + @"(?![\w#+])",
                    RegexOptions.IgnoreCase | RegexOptions.CultureInvariant | RegexOptions.Compiled))
                .ToArray()))
            .ToArray();
    }

    public JobMatch Match(string? jobDescription)
    {
        var text = jobDescription ?? "";
        var hits = new List<TopicHit>();
        foreach (var (topic, patterns) in _compiled)
        {
            var mentions = patterns.Sum(p => p.Count(text));
            if (mentions > 0)
                hits.Add(new TopicHit(topic.Id, topic.Name, mentions, topic.ProfileWeight));
        }

        var strengths = hits.Where(h => h.ProfileWeight > 0).OrderByDescending(h => h.Mentions).ToList();
        var gaps = hits.Where(h => h.ProfileWeight == 0).OrderByDescending(h => h.Mentions).ToList();

        var study = hits.OrderByDescending(h => h.Mentions).ThenBy(h => h.ProfileWeight)
            .Select(h => h.TopicId).ToList();
        if (!study.Contains(BehavioralId)) study.Add(BehavioralId);

        var total = strengths.Count + gaps.Count;
        var coverage = total == 0 ? 0 : (int)Math.Round(100.0 * strengths.Count / total, MidpointRounding.AwayFromZero);

        return new JobMatch(strengths, gaps, study, coverage);
    }
}
