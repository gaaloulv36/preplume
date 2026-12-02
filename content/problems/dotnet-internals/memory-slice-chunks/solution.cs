// Key internals point: the lambda handed to Task.Run outlives this stack frame, so it cannot capture
// a Span<int>. Memory<int> is a normal struct, so each task captures its own slice; .Span is
// materialised only inside the task. No element is ever copied.
public class Solution
{
    public async Task<int[]> SumChunksAsync(int[] data, int chunkSize)
    {
        if (chunkSize <= 0)
        {
            return [];
        }

        Memory<int> all = data;
        var tasks = new List<Task<int>>();
        for (var offset = 0; offset < all.Length; offset += chunkSize)
        {
            var chunk = all.Slice(offset, Math.Min(chunkSize, all.Length - offset));
            tasks.Add(Task.Run(() => Sum(chunk.Span)));
        }

        return await Task.WhenAll(tasks);
    }

    private static int Sum(ReadOnlySpan<int> values)
    {
        var sum = 0;
        foreach (var value in values)
        {
            sum += value;
        }

        return sum;
    }
}
