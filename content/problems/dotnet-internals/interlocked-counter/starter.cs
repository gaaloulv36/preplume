public sealed class CasCounter
{
    private int _value;

    public int Value => Volatile.Read(ref _value);

    public bool TryIncrementBelow(int limit)
    {
        // TODO: CompareExchange retry loop; never go past 'limit'.
        return false;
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
