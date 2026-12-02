// Key internals point: List<T>'s indexer and foreach hand back copies of value types.
// CollectionsMarshal.AsSpan exposes the list's backing storage so we can take a ref to each element.
public struct Counter
{
    public int Value;

    public void Increment() => Value++;
}

public class Solution
{
    public int[] IncrementAll(int[] start, int by)
    {
        var counters = new List<Counter>(start.Length);
        foreach (var value in start)
        {
            counters.Add(new Counter { Value = value });
        }

        foreach (ref var counter in CollectionsMarshal.AsSpan(counters))
        {
            for (var i = 0; i < by; i++)
            {
                counter.Increment();
            }
        }

        return counters.Select(c => c.Value).ToArray();
    }
}
