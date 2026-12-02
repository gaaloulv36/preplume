# Format Integers with stackalloc

`stackalloc` reserves a small block on the current thread's stack: no heap allocation, no GC work, and it disappears when the method returns. Combined with `Span<char>` it is the standard way to build short temporary text, and the BCL uses stack buffers like this inside its number-formatting internals for format strings, and `TryFormat` lets callers pass their own (often `stackalloc`ed) span. Interviewers ask about it to see whether you know the trade-offs: tiny sizes only (a stack overflow cannot be caught), and a `Span` over stack memory can never escape the method or be stored in a field or captured by a lambda.

Implement `FormatAll`, which converts each integer to its decimal string. Write the digits yourself into a `Span<char>` created with `stackalloc char[11]`, filling from the end backwards, and create the final `string` from the used part of the span.

Do not call `ToString`, `string.Format`, interpolation or `TryFormat` on the integer. Beware `int.MinValue`: its negation does not fit in an `int`. The judge checks results only; the point of the exercise is the stack buffer and the span.

## Constraints

- `0 <= values.length <= 10000`
- `-2^31 <= values[i] <= 2^31 - 1`

## Examples

- `[0, 7, -45, 123456]` returns `["0", "7", "-45", "123456"]`.
- `[-2147483648]` returns `["-2147483648"]`.
