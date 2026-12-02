# Channel Producer/Consumer Sum

`System.Threading.Channels` is the modern async-friendly producer/consumer queue in .NET. A **bounded** channel gives you backpressure: when the buffer is full, `WriteAsync` asynchronously waits instead of letting memory grow without limit. The two details that trip people up are completion (the consumer only finishes when the writer is told `Complete()`, and only after *all* producers are done) and reading with `ReadAllAsync` in an `await foreach`.

Implement `SumThroughChannel(int producers, int itemsPerProducer, int capacity)`:

- Create a bounded `Channel<int>` with the given `capacity`.
- Start `producers` producer tasks. Each writes the integers `1, 2, ..., itemsPerProducer` to the channel with `WriteAsync`.
- Start one consumer that reads everything and sums it into a `long`.
- Complete the channel writer exactly once, after every producer has finished, and return the consumer's sum.

The result is deterministic: `producers * itemsPerProducer * (itemsPerProducer + 1) / 2`. Make sure it never deadlocks, including with `capacity = 1` and with zero producers. The judge checks results only; the point of the exercise is correct completion and backpressure. Add `using System.Threading.Channels;` at the top of your code.

## Constraints

- `0 <= producers <= 8`
- `0 <= itemsPerProducer <= 5000`
- `1 <= capacity <= 1000`

## Examples

- `producers = 1`, `itemsPerProducer = 5`, `capacity = 2` returns `15`.
- `producers = 3`, `itemsPerProducer = 100`, `capacity = 4` returns `15150`.
- `producers = 0`, `itemsPerProducer = 10`, `capacity = 1` returns `0`.
