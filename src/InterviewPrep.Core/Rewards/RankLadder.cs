namespace InterviewPrep.Core.Rewards;

public sealed record RankStatus(Rank Rank, Rank? NextRank, int Stars, int ProgressPercent);

public static class RankLadder
{
    /// <summary>Rank for an XP total. `ranks` must be ordered by MinXp ascending and non-empty.</summary>
    public static RankStatus Evaluate(IReadOnlyList<Rank> ranks, int totalXp)
    {
        if (ranks.Count == 0) throw new ArgumentException("At least one rank is required.", nameof(ranks));
        var xp = Math.Max(0, totalXp);

        var index = 0;
        for (var i = 0; i < ranks.Count; i++)
            if (ranks[i].MinXp <= xp) index = i;
        var current = ranks[index];

        if (index == ranks.Count - 1)
        {
            var beyond = xp - current.MinXp;
            return new RankStatus(current, null, beyond / XpRules.StarXp,
                (int)(100L * (beyond % XpRules.StarXp) / XpRules.StarXp));
        }

        var next = ranks[index + 1];
        var percent = (int)(100L * (xp - current.MinXp) / (next.MinXp - current.MinXp));
        return new RankStatus(current, next, 0, percent);
    }
}
