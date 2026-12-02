# Thread-Safe LRU Cache

An LRU (least recently used) cache pairs a hash map with a doubly linked list: the map gives O(1) lookup and the list keeps keys in recency order, so both `Get` and `Put` run in O(1) and eviction removes the list tail. In a real service the cache is shared by many threads, and the data structure is **not** safe on its own: two concurrent `Put`s can corrupt the dictionary or break the invariant that the map and the list describe the same keys. Interviewers want to hear that a single lock around the compound operation is the right first answer, and why `ConcurrentDictionary` alone is not enough (the map and list must change together).

The driver `Run` is provided. Implement `LruCache`:

```
public sealed class LruCache
{
    public LruCache(int capacity);
    public bool TryGet(int key, out int value);   // a hit makes the key most recently used
    public void Put(int key, int value);          // insert or update; makes the key most recently used; evicts the least recently used key when over capacity
    public int Count { get; }
    public int[] KeysMostRecentFirst();           // keys from most to least recently used
}
```

All members must be safe to call from many threads at once. The driver also runs a concurrency check: `"stress N"` runs `Parallel.For` over `N` iterations, each doing a `Put` of key `i % 50` and a `TryGet` of key `(i * 7) % 50`, and then reports the resulting size. The final size is `min(capacity, distinctKeysInserted)`; for `N >= 50` on an empty cache that is `min(capacity, 50)`.

## Operations (handled by the provided driver)

- `"put K V"`: `"ok"`.
- `"get K"`: the value, or `"miss"`.
- `"size"`: the number of entries.
- `"keys"`: keys from most to least recently used, like `"[3,1,2]"`.
- `"stress N"`: `"stress size={Count}"` after the parallel run.

The judge cannot detect a race, but a missing lock will usually surface as an exception or a wrong size in the stress test. Keep the critical section small and never expose the internal list.

## Constraints

- `1 <= capacity <= 1000`
- `0 <= ops.length <= 1000`; stress runs use `N <= 1000`.

## Examples

- Capacity `2`: `["put 1 10", "put 2 20", "get 1", "put 3 30", "get 2", "get 3", "get 1"]` returns `["ok", "ok", "10", "ok", "miss", "30", "10"]`.
- Capacity `3`: `["put 1 1", "put 2 2", "put 3 3", "get 1", "keys"]` ends with `"[1,3,2]"`.
