# Lock-Free Bounded Counter

`counter++` on a shared field is a read, an add and a write, so two threads can read the same value and lose an update. `Interlocked.Increment` fixes the plain case, but a *bounded* counter ("increment only if still below the limit") cannot be expressed with a single atomic increment: checking and incrementing must happen atomically together. The standard lock-free answer is a compare-and-swap loop with `Interlocked.CompareExchange`: read the current value, compute the new one, and publish it only if nobody changed the value in the meantime, otherwise retry. This is the foundation of most lock-free data structures and a very common senior interview topic.

The driver `Run` is provided. It starts `workers` parallel workers (via `Parallel.For`), each calling `TryIncrementBelow(limit)` `incrementsPerWorker` times on one shared counter, and returns `[finalValue, successfulIncrements]`. Implement `CasCounter`:

```
public sealed class CasCounter
{
    public int Value { get; }
    public bool TryIncrementBelow(int limit); // true if it incremented, false if Value >= limit
}
```

The result is deterministic regardless of thread scheduling: `finalValue == successfulIncrements == min(limit, workers * incrementsPerWorker)`. Do not use `lock`, `Monitor`, `SpinLock` or `Mutex`. The judge cannot enforce that, and the point of the exercise is the CAS retry loop.

## Constraints

- `1 <= workers <= 16`
- `0 <= incrementsPerWorker <= 5000`
- `0 <= limit <= 2147483647`

## Examples

- `workers = 4`, `incrementsPerWorker = 1000`, `limit = 2147483647` returns `[4000, 4000]`.
- `workers = 8`, `incrementsPerWorker = 500`, `limit = 1000` returns `[1000, 1000]`.
