# Chunk Sums with `Memory<T>`

`Span<T>` is a `ref struct`: it can only live on the stack, so it cannot be a field of a normal class, cannot be captured by a lambda, and cannot cross an `await`. `Memory<T>` is the heap-friendly sibling: an ordinary struct that wraps an array (or other memory) plus an offset and length, can be stored and captured, and gives you a `Span<T>` on demand through `.Span`. Slicing either one is a window onto the same memory, never a copy. Knowing when to reach for `Memory<T>` instead of `Span<T>` is a standard .NET interview question.

Implement `SumChunksAsync(int[] data, int chunkSize)`. Split `data` into consecutive chunks of `chunkSize` elements (the last chunk may be shorter), sum every chunk on the thread pool with `Task.Run`, and return the sums in chunk order.

Slice a `Memory<int>` (`Slice(offset, length)`) instead of copying sub-arrays with `Array.Copy`, `ToArray`, `Skip/Take`, or `GetRange`, and read the elements through `.Span` inside the task. If `chunkSize <= 0`, return an empty array. The judge checks results only; the point of the exercise is the zero-copy slicing and why `Memory<T>` is needed for the lambda.

## Constraints

- `0 <= data.length <= 100000`
- `|data[i]| <= 1000`, so every sum fits in an `int`.

## Examples

- `data = [1,2,3,4,5]`, `chunkSize = 2` returns `[3,7,5]`.
- `data = [5]`, `chunkSize = 10` returns `[5]`.
- `data = []`, `chunkSize = 3` returns `[]`.
