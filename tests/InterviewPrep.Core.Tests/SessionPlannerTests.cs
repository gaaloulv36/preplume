using InterviewPrep.Core.Content;
using InterviewPrep.Core.Sessions;

namespace InterviewPrep.Core.Tests;

public class SessionPlannerTests
{
    private static QuestionCard Card(string id, string topic) =>
        new(id, topic, CardKind.Concept, "q " + id, "s " + id, "a " + id, [], Difficulty.Easy);

    private static List<QuestionCard> Cards() =>
    [
        Card("a1", "a"), Card("a2", "a"), Card("a3", "a"),
        Card("b1", "b"), Card("b2", "b"),
        Card("c1", "c"),
    ];

    [Test]
    public void Pick_RoundRobinAcrossTopics()
    {
        var picked = SessionPlanner.Pick(Cards(), ["a", "b", "c"], 6, new Random(1));
        Assert.That(picked.Select(c => c.TopicId), Is.EqualTo(new[] { "a", "b", "c", "a", "b", "a" }));
    }

    [Test]
    public void Pick_NoDuplicates()
    {
        var picked = SessionPlanner.Pick(Cards(), ["a", "b", "c", "a"], 6, new Random(7));
        Assert.That(picked.Select(c => c.Id).Distinct().Count(), Is.EqualTo(picked.Count));
    }

    [Test]
    public void Pick_FewerAvailable_ReturnsAll()
    {
        var picked = SessionPlanner.Pick(Cards(), ["a", "b", "c"], 30, new Random(3));
        Assert.That(picked.Select(c => c.Id), Is.EquivalentTo(new[] { "a1", "a2", "a3", "b1", "b2", "c1" }));
    }

    [Test]
    public void Pick_TopicWithNoCards_Skipped()
    {
        var picked = SessionPlanner.Pick(Cards(), ["zzz", "b", "c"], 3, new Random(3));
        Assert.That(picked.Select(c => c.TopicId), Is.EqualTo(new[] { "b", "c", "b" }));
    }
}
