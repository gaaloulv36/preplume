using InterviewPrep.Core.Rewards;

namespace InterviewPrep.Core.Tests;

public class RankLadderTests
{
    private static readonly (string Id, int Min)[] Spec =
    [
        ("mortal", 0), ("hero", 150), ("demigod", 400), ("hermes", 800), ("hephaestus", 1400),
        ("apollo", 2200), ("artemis", 3300), ("poseidon", 4700), ("athena", 6500), ("zeus", 9000),
    ];

    private static readonly IReadOnlyList<Rank> Ranks =
        Spec.Select(s => new Rank(s.Id, s.Id, "t", s.Min, "user", "l")).ToList();

    [Test]
    public void Evaluate_149_Mortal()
    {
        var s = RankLadder.Evaluate(Ranks, 149);
        Assert.That(s.Rank.Id, Is.EqualTo("mortal"));
        Assert.That(s.NextRank!.Id, Is.EqualTo("hero"));
        Assert.That(s.Stars, Is.EqualTo(0));
        Assert.That(s.ProgressPercent, Is.EqualTo(99));
    }

    [Test]
    public void Evaluate_150_Hero()
    {
        var s = RankLadder.Evaluate(Ranks, 150);
        Assert.That(s.Rank.Id, Is.EqualTo("hero"));
        Assert.That(s.NextRank!.Id, Is.EqualTo("demigod"));
        Assert.That(s.ProgressPercent, Is.EqualTo(0));
    }

    [Test]
    public void Evaluate_ProgressPercent()
    {
        var s = RankLadder.Evaluate(Ranks, 275);
        Assert.That(s.Rank.Id, Is.EqualTo("hero"));
        Assert.That(s.ProgressPercent, Is.EqualTo(50));
    }

    [Test]
    public void Evaluate_9000_Zeus_0Stars_NextNull()
    {
        var s = RankLadder.Evaluate(Ranks, 9000);
        Assert.That(s.Rank.Id, Is.EqualTo("zeus"));
        Assert.That(s.NextRank, Is.Null);
        Assert.That(s.Stars, Is.EqualTo(0));
        Assert.That(s.ProgressPercent, Is.EqualTo(0));
    }

    [Test]
    public void Evaluate_15500_Zeus_2Stars()
    {
        var s = RankLadder.Evaluate(Ranks, 15500);
        Assert.That(s.Rank.Id, Is.EqualTo("zeus"));
        Assert.That(s.NextRank, Is.Null);
        Assert.That(s.Stars, Is.EqualTo(2));
        Assert.That(s.ProgressPercent, Is.EqualTo(16)); // 500/3000
    }

    [Test]
    public void Evaluate_BigJump_ReportsFinalRank()
    {
        Assert.That(RankLadder.Evaluate(Ranks, 5000).Rank.Id, Is.EqualTo("poseidon"));
    }

    [Test]
    public void Evaluate_NegativeXp_ClampsToFirstRank()
    {
        Assert.That(RankLadder.Evaluate(Ranks, -5).Rank.Id, Is.EqualTo("mortal"));
    }

    [Test]
    public void Evaluate_8999_Athena_AlmostZeus()
    {
        var s = RankLadder.Evaluate(Ranks, 8999);
        Assert.That(s.Rank.Id, Is.EqualTo("athena"));
        Assert.That(s.NextRank!.Id, Is.EqualTo("zeus"));
        Assert.That(s.Stars, Is.EqualTo(0));
        Assert.That(s.ProgressPercent, Is.EqualTo(99)); // 2499/2500
    }

    [Test]
    public void Evaluate_11999_Zeus_StillZeroStars()
    {
        var s = RankLadder.Evaluate(Ranks, 11999);
        Assert.That(s.Rank.Id, Is.EqualTo("zeus"));
        Assert.That(s.Stars, Is.EqualTo(0));
        Assert.That(s.ProgressPercent, Is.EqualTo(99)); // 2999/3000
    }

    [Test]
    public void Evaluate_12000_Zeus_FirstStar()
    {
        var s = RankLadder.Evaluate(Ranks, 12000);
        Assert.That(s.Rank.Id, Is.EqualTo("zeus"));
        Assert.That(s.Stars, Is.EqualTo(1));
        Assert.That(s.ProgressPercent, Is.EqualTo(0));
    }

    [Test]
    public void Catalog_SortsDescendingMinXp_SoEvaluateStillWorks()
    {
        var catalog = new InterviewPrep.Core.Content.ContentCatalog([], [], [], [], [], Ranks.Reverse().ToList(), []);
        Assert.That(catalog.Ranks.Select(r => r.MinXp), Is.Ordered.Ascending);
        Assert.That(RankLadder.Evaluate(catalog.Ranks, 150).Rank.Id, Is.EqualTo("hero"));
        Assert.That(RankLadder.Evaluate(catalog.Ranks, 9000).Rank.Id, Is.EqualTo("zeus"));
    }
}
