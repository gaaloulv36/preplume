using InterviewPrep.Core.Content;

namespace InterviewPrep.Core.Sessions;

public static class SessionPlanner
{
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
