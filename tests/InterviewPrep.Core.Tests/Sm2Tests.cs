using InterviewPrep.Core.Review;

namespace InterviewPrep.Core.Tests;

public class Sm2Tests
{
    private static readonly DateOnly Today = new(2026, 12, 2);

    private static ReviewState Fresh() => ReviewState.New("c1", Today);

    [Test]
    public void Sm2_FirstGood_Interval1_EF2_5()
    {
        var s = Sm2.Apply(Fresh(), ReviewGrade.Good, Today);
        Assert.That(s.IntervalDays, Is.EqualTo(1));
        Assert.That(s.Repetitions, Is.EqualTo(1));
        Assert.That(s.EaseFactor, Is.EqualTo(2.5).Within(1e-9));
        Assert.That(s.DueDate, Is.EqualTo(Today.AddDays(1)));
    }

    [Test]
    public void Sm2_SecondGood_Interval6()
    {
        var s = Sm2.Apply(Sm2.Apply(Fresh(), ReviewGrade.Good, Today), ReviewGrade.Good, Today);
        Assert.That(s.IntervalDays, Is.EqualTo(6));
        Assert.That(s.Repetitions, Is.EqualTo(2));
    }

    [Test]
    public void Sm2_ThirdGood_Interval15()
    {
        var s = Fresh();
        for (var i = 0; i < 3; i++) s = Sm2.Apply(s, ReviewGrade.Good, Today);
        Assert.That(s.IntervalDays, Is.EqualTo(15));
        Assert.That(s.Repetitions, Is.EqualTo(3));
        Assert.That(s.DueDate, Is.EqualTo(Today.AddDays(15)));
    }

    [Test]
    public void Sm2_Again_ResetsAndLowersEF()
    {
        var s = Sm2.Apply(Fresh(), ReviewGrade.Again, Today);
        Assert.That(s.EaseFactor, Is.EqualTo(1.7).Within(1e-9));
        Assert.That(s.Repetitions, Is.EqualTo(0));
        Assert.That(s.IntervalDays, Is.EqualTo(1));
    }

    [Test]
    public void Sm2_RepeatedAgain_EFFloor1_3()
    {
        var s = Fresh();
        for (var i = 0; i < 5; i++) s = Sm2.Apply(s, ReviewGrade.Again, Today);
        Assert.That(s.EaseFactor, Is.EqualTo(1.3).Within(1e-9));
    }

    [Test]
    public void Sm2_Easy_RaisesEF_By0_1()
    {
        var s = Sm2.Apply(Fresh(), ReviewGrade.Easy, Today);
        Assert.That(s.EaseFactor, Is.EqualTo(2.6).Within(1e-9));
    }
}
