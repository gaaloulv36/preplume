// Key internals point: the dictionary and the linked list must change together, so one lock covers
// each whole operation (a ConcurrentDictionary alone cannot keep the two structures consistent).
// Even TryGet needs the lock because a hit mutates the recency list.
public sealed class LruCache
{
    private readonly object _gate = new();
    private readonly int _capacity;
    private readonly Dictionary<int, LinkedListNode<KeyValuePair<int, int>>> _map = new();
    private readonly LinkedList<KeyValuePair<int, int>> _recency = new(); // first = most recent

    public LruCache(int capacity) => _capacity = capacity;

    public int Count
    {
        get
        {
            lock (_gate)
            {
                return _map.Count;
            }
        }
    }

    public bool TryGet(int key, out int value)
    {
        lock (_gate)
        {
            if (!_map.TryGetValue(key, out var node))
            {
                value = 0;
                return false;
            }

            _recency.Remove(node);
            _recency.AddFirst(node);
            value = node.Value.Value;
            return true;
        }
    }

    public void Put(int key, int value)
    {
        lock (_gate)
        {
            if (_map.TryGetValue(key, out var existing))
            {
                _recency.Remove(existing);
                _map.Remove(key);
            }
            else if (_map.Count == _capacity)
            {
                var oldest = _recency.Last!;
                _recency.RemoveLast();
                _map.Remove(oldest.Value.Key);
            }

            _map[key] = _recency.AddFirst(new KeyValuePair<int, int>(key, value));
        }
    }

    public int[] KeysMostRecentFirst()
    {
        lock (_gate)
        {
            return _recency.Select(pair => pair.Key).ToArray();
        }
    }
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
