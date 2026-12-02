# Build a Custom Awaitable

`await` is not tied to `Task`. The compiler accepts any type with a `GetAwaiter()` method that returns an awaiter with three members: `bool IsCompleted`, `void OnCompleted(Action)` (from `INotifyCompletion`), and `T GetResult()`. The async state machine first checks `IsCompleted`; if the operation is already done it continues synchronously, otherwise it hands its "rest of the method" to `OnCompleted` and returns. Being able to write one explains what `await` really does, and the classic bug here is a race between checking `IsCompleted` and registering the continuation.

The driver `SumViaSignals` is provided: for each value it creates a `Signal<int>` and completes it with `value * 2`. For even indices it sets the signal **before** awaiting it (the synchronous path), for odd indices it sets it later from `Task.Run` (the asynchronous path, which may even race with the await). It sums the awaited results.

Implement `Signal<T>`:

```
public sealed class Signal<T>
{
    public void Set(T value);            // completes the signal; throws InvalidOperationException if already set
    public Awaiter GetAwaiter();         // makes `await signal` compile
    public struct Awaiter : INotifyCompletion { bool IsCompleted { get; } void OnCompleted(Action continuation); T GetResult(); }
}
```

Requirements:

- Each signal is awaited at most once, so a single stored continuation is enough.
- If `OnCompleted` is called after `Set` already happened, it must run the continuation immediately; otherwise `Set` must run it. A continuation must never be lost or run twice, so guard the state with a lock (or an interlocked state machine).
- Do not wrap a `Task` or `TaskCompletionSource`. The judge checks results only; the point of the exercise is the awaiter protocol and avoiding the lost-wakeup race.

## Constraints

- `0 <= values.length <= 1000`
- `|values[i]| <= 1000000`, so the sum fits in an `int`.

## Examples

- `[1, 2, 3]` returns `12`.
- `[5]` returns `10`.
- `[]` returns `0`.
