public sealed class ValueTaskCache
{
    public ValueTask<int> GetAsync(int key, Func<int, Task<int>> factory)
    {
        // TODO: hit -> new ValueTask<int>(value); miss -> call an async ValueTask<int> helper.
        return new ValueTask<int>(0);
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
