namespace InterviewPrep.Core.Matching;

public record TopicHit(string TopicId, string Name, int Mentions, int ProfileWeight);

public record JobMatch(
    IReadOnlyList<TopicHit> Strengths,
    IReadOnlyList<TopicHit> Gaps,
    IReadOnlyList<string> StudyTopicIds,
    int CoveragePercent);
