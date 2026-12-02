# ArrayPool-Style Buffer Reuse

Allocating a fresh `byte[]` for every request puts pressure on the garbage collector, and large arrays (85,000 bytes and up) land on the Large Object Heap, where they are expensive to collect. `ArrayPool<T>.Shared` avoids this by keeping returned arrays in size buckets and handing them out again. Interviewers like this topic because it checks whether you understand why pooling exists, why a rented buffer may be *larger* than requested, and why returning the same buffer twice is a bug.

Implement a tiny pool and drive it with an operations script.

## Pool rules

- Buffers are `byte[]`. A request for `n` bytes is served from the bucket whose size is the smallest power of two that is `>= n`, with a minimum bucket size of `16` (so `rent 0` and `rent 10` both use the 16 bucket).
- `Rent` first looks for a previously returned buffer in that bucket. If there is one, reuse it, otherwise allocate a new array of the bucket size.
- `Return` puts a buffer back into the bucket that matches its length.
- Returning a handle that was already returned, or that was never issued, is ignored.

## Operations

`Run(string[] ops)` processes the operations in order and returns one result string per operation.

- `"rent N"` rents a buffer for `N` bytes. The result is `"{length}:new"` or `"{length}:reused"`, where `length` is the actual buffer length. Handles are numbered `0, 1, 2, ...` in the order of `rent` operations.
- `"return H"` returns the buffer with handle `H`. The result is `"ok"` the first time, and `"ignored"` for a double return or an unknown handle.

The judge checks results only. The point of the exercise is to build a pool where a rent after a return really hands back the same array instance, instead of cloning or reallocating.

## Constraints

- `0 <= ops.length <= 1000`
- `0 <= N <= 1048576`

## Examples

- `["rent 10", "return 0", "rent 12"]` returns `["16:new", "ok", "16:reused"]`.
- `["rent 20", "rent 20"]` returns `["32:new", "32:new"]` because the first buffer was never returned.
