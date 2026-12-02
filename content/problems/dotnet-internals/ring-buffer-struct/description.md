# Ring Buffer as a Struct

A fixed-capacity ring (circular) buffer keeps the last `N` items and silently drops the oldest when full, which makes it ideal for log tails, moving averages and telemetry windows. Writing it as a `struct` is a favourite .NET interview twist: a struct lives inline in its owner (no object header, no extra allocation), but it is copied on assignment and on pass-by-value, so mutating a copy does not change the original.

The driver method `Run` is provided. Implement the `RingBuffer` struct it uses.

## Contract

```
public struct RingBuffer
{
    public RingBuffer(int capacity);
    public int Count { get; }
    public bool Push(int value, out int dropped); // true when the oldest item was overwritten
    public bool TryPop(out int value);            // removes the oldest item
    public bool TryPeek(out int value);           // reads the oldest item
    public int[] ToArray();                       // oldest to newest
}
```

`Run(int capacity, string[] ops)` creates one `RingBuffer` and executes the operations:

- `"push X"`: `"ok"`, or `"dropped Y"` when the buffer was full and `Y` was the overwritten oldest value.
- `"pop"` and `"peek"`: the oldest value, or `"empty"`.
- `"count"`: the number of stored items.
- `"dump"`: the items from oldest to newest as `"[1,2,3]"`, or `"[]"`.

Think about what happens when this struct is copied: the copy shares the backing array but has its own head and count. That is a good thing to be able to explain. The judge only checks the behaviour above.

## Constraints

- `1 <= capacity <= 1000`
- `0 <= ops.length <= 10000`

## Examples

- Capacity `3`, `["push 1", "push 2", "push 3", "push 4", "dump"]` returns `["ok", "ok", "ok", "dropped 1", "[2,3,4]"]`.
- Capacity `2`, `["pop", "push 5", "pop", "pop"]` returns `["empty", "ok", "5", "empty"]`.
