using InterviewPrep.Core.Content;

namespace InterviewPrep.Core.Sessions;

/// <summary>Cards picked for a session; <see cref="LevelFilled"/> is true when cards from other levels were used.</summary>
public sealed record LevelPick(IReadOnlyList<QuestionCard> Cards, bool LevelFilled);

public static class SessionPlanner
{
    /// <summary>The chosen level first, then by distance, the nearest lower level before the nearest higher one.</summary>
    public static IReadOnlyList<CardLevel> FillOrder(CardLevel level)
    {
        var order = new List<CardLevel> { level };
        var max = Enum.GetValues<CardLevel>().Length - 1;
        for (var d = 1; d <= max; d++)
        {
            if ((int)level - d >= 0) order.Add(level - d);
            if ((int)level + d <= max) order.Add(level + d);
        }
        return order;
    }

    /// <summary>
    /// Like <see cref="Pick"/>, but at an interview level: cards at <paramref name="level"/> first; if there are too few,
    /// fills in <see cref="FillOrder"/>. A null level means Mixed and is exactly <see cref="Pick"/>.
    /// </summary>
    public static LevelPick PickAtLevel(
        IReadOnlyList<QuestionCard> cards, IReadOnlyList<string> topicIds, int count, CardLevel? level, Random rng)
    {
        if (level is not { } chosen) return new LevelPick(Pick(cards, topicIds, count, rng), false);

        var picked = new List<QuestionCard>();
        var filled = false;
        foreach (var l in FillOrder(chosen))
        {
            var remaining = count - picked.Count;
            if (remaining <= 0) break;
            var more = Pick(cards.Where(c => c.Level == l).ToList(), topicIds, remaining, rng);
            if (more.Count > 0 && l != chosen) filled = true;
            picked.AddRange(more);
        }
        return new LevelPick(picked, filled);
    }

    /// <summary>
    /// Round-robin over <paramref name="topicIds"/> in order, taking a random remaining card from each topic.
    /// No duplicates; topics with no cards left are skipped; returns fewer than <paramref name="count"/> if cards run out.
    /// </summary>
    public static IReadOnlyList<QuestionCard> Pick(
        IReadOnlyList<QuestionCard> cards, IReadOnlyList<string> topicIds, int count, Random rng)
    {
        var pools = topicIds
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Select(t => cards.Where(c => string.Equals(c.TopicId, t, StringComparison.OrdinalIgnoreCase)).ToList())
            .Where(p => p.Count > 0)
            .ToList();

        var picked = new List<QuestionCard>();
        while (picked.Count < count && pools.Count > 0)
        {
            foreach (var pool in pools.ToList())
            {
                if (picked.Count >= count) break;
                var i = rng.Next(pool.Count);
                picked.Add(pool[i]);
                pool.RemoveAt(i);
                if (pool.Count == 0) pools.Remove(pool);
            }
        }
        return picked;
    }
}
