using InterviewPrep.Core.Content;
using InterviewPrep.Core.Rewards;

namespace InterviewPrep.Core.Tests;

public class XpRulesTests
{
    private static readonly DateOnly Day = new(2026, 12, 6);
    private static readonly Guid Session = Guid.Parse("AABBCCDD-0000-0000-0000-000000000001");

    [TestCase("Again", 0)]
    [TestCase("Hard", 2)]
    [TestCase("Good", 5)]
    [TestCase("Easy", 5)]
    [TestCase("good", 5)]
    public void Review_XpAndKey(string grade, int xp)
    {
        var r = XpRules.Review("c1", grade, Day);
        Assert.That(r.Key, Is.EqualTo("review:c1:2026-12-06"));
        Assert.That(r.Xp, Is.EqualTo(xp));
        Assert.That(r.Kind, Is.EqualTo("review"));
    }

    [Test]
    public void Review_UnknownGrade_Throws() =>
        Assert.Throws<ArgumentException>(() => XpRules.Review("c1", "Meh", Day));

    [Test]
    public void Mastered() =>
        Assert.That(XpRules.Mastered("c1"), Is.EqualTo(("mastered:c1", 10, "mastered")));

    [TestCase(Difficulty.Easy, 40)]
    [TestCase(Difficulty.Medium, 60)]
    [TestCase(Difficulty.Hard, 90)]
    public void Solved(Difficulty d, int xp) =>
        Assert.That(XpRules.Solved("p1", d), Is.EqualTo(("solved:p1", xp, "solved")));

    [Test]
    public void Lesson() =>
        Assert.That(XpRules.Lesson("l1"), Is.EqualTo(("lesson:l1", 25, "lesson")));

    [Test]
    public void Answer() =>
        Assert.That(XpRules.Answer(Session, "c1"),
            Is.EqualTo(($"answer:{Session:D}:c1", 8, "answer")));

    [Test]
    public void SessionDone() =>
        Assert.That(XpRules.SessionDone(Session), Is.EqualTo(($"session:{Session:D}", 20, "session")));

    [Test]
    public void DailyGoal() =>
        Assert.That(XpRules.DailyGoal(Day), Is.EqualTo(("daily:2026-12-06", 10, "daily")));

    [Test]
    public void Constants()
    {
        Assert.That(XpRules.DailyGoalXp, Is.EqualTo(50));
        Assert.That(XpRules.StarXp, Is.EqualTo(3000));
    }
}
