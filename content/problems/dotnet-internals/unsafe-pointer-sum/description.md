# Sum a Range with Pointers

C# lets you drop to raw pointers inside an `unsafe` context. The garbage collector may move managed arrays during compaction, so before taking a pointer you must pin the array with a `fixed` statement; the pin lasts only for the body of the block. Knowing why `fixed` exists, what a pointer into an empty array looks like (null), and why bounds checks are now **your** job is classic senior-level .NET material.

Implement `SumRange(int[] data, int start, int count)`: return the sum of `count` elements beginning at index `start`, as a `long` (the sum can exceed `int.MaxValue`). If the range is invalid, that is `start < 0`, `count < 0`, or `start + count > data.Length`, return `-1`.

Use a `fixed` pointer and pointer arithmetic for the summing loop; the starter already declares the method `unsafe`. The judge checks results only; the point of the exercise is to validate the range yourself before touching memory.

## Constraints

- `0 <= data.length <= 100000`
- Elements fit in `int`.

## Examples

- `data = [1,2,3,4]`, `start = 1`, `count = 2` returns `5`.
- `data = [1]`, `start = 0`, `count = 2` returns `-1`.
- `data = [1,2,3]`, `start = 3`, `count = 0` returns `0`.
