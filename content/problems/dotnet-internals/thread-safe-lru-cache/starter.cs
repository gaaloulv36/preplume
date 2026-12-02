public sealed class LruCache
{
    public LruCache(int capacity)
    {
        // TODO: Dictionary<int, LinkedListNode<...>> + LinkedList for recency, guarded by one lock.
    }

    public int Count => 0;

    public bool TryGet(int key, out int value)
    {
        value = 0;
        return false;
    }

    public void Put(int key, int value)
    {
    }

    public int[] KeysMostRecentFirst() => new int[0];
}

public class Solution
{
    public string[] Run(int capacity, string[] ops)
    {
        var cache = new LruCache(capacity);
        var results = new List<string>();
        foreach (var op in ops)
        {
            var parts = op.Split(' ');
            switch (parts[0])
            {
                case "put":
                    cache.Put(int.Parse(parts[1]), int.Parse(parts[2]));
                    results.Add("ok");
                    break;
                case "get":
                    results.Add(cache.TryGet(int.Parse(parts[1]), out var value) ? value.ToString() : "miss");
                    break;
                case "size":
                    results.Add(cache.Count.ToString());
                    break;
                case "keys":
                    results.Add("[" + string.Join(",", cache.KeysMostRecentFirst()) + "]");
                    break;
                case "stress":
                    Parallel.For(0, int.Parse(parts[1]), new ParallelOptions { MaxDegreeOfParallelism = 8 }, i =>
                    {
                        cache.Put(i % 50, i);
                        cache.TryGet(i * 7 % 50, out _);
                    });
                    results.Add($"stress size={cache.Count}");
                    break;
            }
        }

        return results.ToArray();
    }
}
