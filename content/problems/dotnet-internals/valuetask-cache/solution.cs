// Key internals point: a non-async method returning new ValueTask<int>(value) allocates nothing on the
// hit path; only the miss path pays for the async state machine. Because a failed factory throws before
// the store, nothing is cached for that key.
public sealed class ValueTaskCache
{
    private readonly Dictionary<int, int> _values = new();

    public ValueTask<int> GetAsync(int key, Func<int, Task<int>> factory) =>
        _values.TryGetValue(key, out var cached)
            ? new ValueTask<int>(cached)
            : LoadAsync(key, factory);

    private async ValueTask<int> LoadAsync(int key, Func<int, Task<int>> factory)
    {
        var value = await factory(key);
        _values[key] = value;
        return value;
    }
}

public class Solution
{
    public async Task<int[]> Run(int[] keys)
    {
        var cache = new ValueTaskCache();
        int calls = 0, sum = 0, synchronous = 0, failures = 0;

        Func<int, Task<int>> factory = async key =>
        {
            await Task.Yield();
            calls++;
            if (key < 0)
            {
                throw new InvalidOperationException("negative key");
            }

            return key * key;
        };

        foreach (var key in keys)
        {
            var pending = cache.GetAsync(key, factory);
            if (pending.IsCompletedSuccessfully)
            {
                synchronous++;
            }

            try
            {
                sum += await pending;
            }
            catch (InvalidOperationException)
            {
                failures++;
            }
        }

        return new[] { calls, sum, synchronous, failures };
    }
}
