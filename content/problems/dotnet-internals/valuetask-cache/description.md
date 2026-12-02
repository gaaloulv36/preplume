# ValueTask Cache

Every `async Task<T>` method that returns a result usually allocates a `Task<T>` object, even when the answer is already available (the async builder caches completed tasks only for a few values such as `bool`, `default(T)` and small integers). For a cache, where most calls are hits, that is pure waste. `ValueTask<T>` is a struct that can hold a ready result (no allocation), a wrapped `Task<T>`, or an `IValueTaskSource<T>` (a reusable, poolable source that lets high-throughput APIs avoid even the per-operation task). The rules are a popular interview topic: only await a `ValueTask` once, never await it concurrently, and do not call `.Result` before it completes. Used correctly it removes allocations on the hot path.

The driver `Run` is provided. It calls `cache.GetAsync(key, factory)` for every key in order, with an asynchronous factory (it yields before producing a value) that computes `key * key` and **throws** `InvalidOperationException` for negative keys. It counts how many times the factory ran, sums the results, counts how many calls returned a `ValueTask` that was already completed successfully (`IsCompletedSuccessfully`, checked before awaiting), and counts failures. It returns `[factoryCalls, sum, syncCompletions, failures]`.

Implement `ValueTaskCache`:

```
public sealed class ValueTaskCache
{
    public ValueTask<int> GetAsync(int key, Func<int, Task<int>> factory);
}
```

Rules:

- A cached key must return an already completed `ValueTask<int>` without allocating a `Task` and without calling the factory.
- A missing key calls `factory(key)`, stores the result, and returns it.
- If the factory throws, nothing is cached, so the next request for that key calls the factory again, and the exception reaches the awaiting caller.
- The driver awaits sequentially, so you do not need to deduplicate concurrent in-flight requests.

Do not make `GetAsync` itself `async`: split it into a non-async method that returns `new ValueTask<int>(value)` on a hit and delegates to an `async ValueTask<int>` helper on a miss. The judge checks the counts only; the point of the exercise is the allocation-free fast path.

## Constraints

- `0 <= keys.length <= 1000`
- `|keys[i]| <= 40000`

## Examples

- `[1, 2, 1, 1, 3, 2]` returns `[3, 20, 3, 0]`: three misses, three hits, no failures.
- `[-1, -1, 2, 2]` returns `[3, 8, 1, 2]`: the failing key is retried, so the factory runs for `-1`, `-1` and `2`.
