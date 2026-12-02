// Key internals point: CompareExchange(ref x, newValue, comparand) atomically writes newValue only
// if x still equals comparand and returns the previous value. If another thread won the race the
// returned value differs, and we simply re-read and retry. No thread ever blocks.
public sealed class CasCounter
{
    private int _value;

    public int Value => Volatile.Read(ref _value);

    public bool TryIncrementBelow(int limit)
    {
        while (true)
        {
            var current = Volatile.Read(ref _value);
            if (current >= limit)
            {
                return false;
            }

            if (Interlocked.CompareExchange(ref _value, current + 1, current) == current)
            {
                return true;
            }
        }
    }
}

public class Solution
{
    public int[] Run(int workers, int incrementsPerWorker, int limit)
    {
        var counter = new CasCounter();
        var successes = 0;

        Parallel.For(0, workers, new ParallelOptions { MaxDegreeOfParallelism = 8 }, _ =>
        {
            var local = 0;
            for (var i = 0; i < incrementsPerWorker; i++)
            {
                if (counter.TryIncrementBelow(limit))
                {
                    local++;
                }
            }

            Interlocked.Add(ref successes, local);
        });

        return new[] { counter.Value, successes };
    }
}
