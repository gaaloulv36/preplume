public struct Counter
{
    public int Value;

    public void Increment() => Value++;
}

public class Solution
{
    public int[] IncrementAll(int[] start, int by)
    {
        var counters = new List<Counter>();
        foreach (var value in start)
        {
            counters.Add(new Counter { Value = value });
        }

        // BUG: 'counter' is a copy of the list element, so the list never changes.
        foreach (var counter in counters)
        {
            for (var i = 0; i < by; i++)
            {
                counter.Increment();
            }
        }

        return counters.Select(c => c.Value).ToArray();
    }
}
