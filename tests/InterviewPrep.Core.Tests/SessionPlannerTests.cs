using InterviewPrep.Core.Content;
using InterviewPrep.Core.Sessions;

namespace InterviewPrep.Core.Tests;

public class SessionPlannerTests
{
    private static QuestionCard Card(string id, string topic, CardLevel level = CardLevel.Junior) =>
        new(id, topic, CardKind.Concept, "q " + id, "s " + id, "a " + id, [], level);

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

    // ---- levels ----

    private static List<QuestionCard> Leveled() =>
    [
        Card("j1", "a", CardLevel.Junior), Card("j2", "b", CardLevel.Junior),
        Card("m1", "a", CardLevel.Mid), Card("m2", "b", CardLevel.Mid),
        Card("s1", "a", CardLevel.Senior), Card("s2", "b", CardLevel.Senior), Card("s3", "a", CardLevel.Senior),
        Card("o1", "a", CardLevel.Olympian),
        Card("x1", "other", CardLevel.Olympian),
    ];

    [TestCase(CardLevel.Junior, new[] { CardLevel.Junior, CardLevel.Mid, CardLevel.Senior, CardLevel.Olympian })]
    [TestCase(CardLevel.Mid, new[] { CardLevel.Mid, CardLevel.Junior, CardLevel.Senior, CardLevel.Olympian })]
    [TestCase(CardLevel.Senior, new[] { CardLevel.Senior, CardLevel.Mid, CardLevel.Olympian, CardLevel.Junior })]
    [TestCase(CardLevel.Olympian, new[] { CardLevel.Olympian, CardLevel.Senior, CardLevel.Mid, CardLevel.Junior })]
    public void FillOrder_SameThenNearestLowerThenNearestHigher(CardLevel level, CardLevel[] expected) =>
        Assert.That(SessionPlanner.FillOrder(level), Is.EqualTo(expected));

    [Test]
    public void PickAtLevel_EnoughCards_UsesOnlyThatLevel()
    {
        var result = SessionPlanner.PickAtLevel(Leveled(), ["a", "b"], 3, CardLevel.Senior, new Random(1));
        Assert.That(result.Cards.Select(c => c.Id), Is.EquivalentTo(new[] { "s1", "s2", "s3" }));
        Assert.That(result.LevelFilled, Is.False);
    }

    [Test]
    public void PickAtLevel_TooFew_FillsFromNearestLowerFirst_AndSaysSo()
    {
        var result = SessionPlanner.PickAtLevel(Leveled(), ["a", "b"], 3, CardLevel.Olympian, new Random(1));
        Assert.That(result.Cards[0].Id, Is.EqualTo("o1"));
        Assert.That(result.Cards.Skip(1).Select(c => c.Level), Has.All.EqualTo(CardLevel.Senior));
        Assert.That(result.Cards, Has.Count.EqualTo(3));
        Assert.That(result.LevelFilled, Is.True);
    }

    [Test]
    public void PickAtLevel_LowerExhausted_FillsFromHigher()
    {
        // Mid: 2 mid, then 2 junior (nearest lower), then senior (nearest higher).
        var result = SessionPlanner.PickAtLevel(Leveled(), ["a", "b"], 5, CardLevel.Mid, new Random(2));
        Assert.That(result.Cards.Take(2).Select(c => c.Level), Has.All.EqualTo(CardLevel.Mid));
        Assert.That(result.Cards.Skip(2).Take(2).Select(c => c.Level), Has.All.EqualTo(CardLevel.Junior));
        Assert.That(result.Cards[4].Level, Is.EqualTo(CardLevel.Senior));
        Assert.That(result.LevelFilled, Is.True);
    }

    [Test]
    public void PickAtLevel_OnlyChosenTopics_NoDuplicates()
    {
        var result = SessionPlanner.PickAtLevel(Leveled(), ["a", "b"], 30, CardLevel.Olympian, new Random(4));
        Assert.That(result.Cards.Select(c => c.Id), Is.EquivalentTo(new[] { "j1", "j2", "m1", "m2", "s1", "s2", "s3", "o1" }));
    }

    [Test]
    public void PickAtLevel_NullLevel_BehavesLikePick()
    {
        var mixed = SessionPlanner.PickAtLevel(Leveled(), ["a", "b"], 4, null, new Random(5));
        var plain = SessionPlanner.Pick(Leveled(), ["a", "b"], 4, new Random(5));
        Assert.That(mixed.Cards.Select(c => c.Id), Is.EqualTo(plain.Select(c => c.Id)));
        Assert.That(mixed.LevelFilled, Is.False);
    }

    [Test]
    public void PickAtLevel_NothingElseToFillWith_IsNotFilled()
    {
        var cards = new List<QuestionCard> { Card("s1", "a", CardLevel.Senior) };
        var result = SessionPlanner.PickAtLevel(cards, ["a"], 5, CardLevel.Senior, new Random(1));
        Assert.That(result.Cards.Select(c => c.Id), Is.EqualTo(new[] { "s1" }));
        Assert.That(result.LevelFilled, Is.False);
    }
}
