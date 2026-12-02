# Next Power of Two

Hash tables, ring buffers and `ArrayPool` bucket sizes are often rounded up to a power of two, because then `index % size` becomes the much cheaper `index & (size - 1)`. The standard trick is to "smear" the highest set bit of `n - 1` into every lower position and add one. .NET exposes this as `BitOperations.RoundUpToPowerOf2`, but you are expected to know how it works.

Return the smallest power of two that is greater than or equal to `n`. By convention `NextPowerOfTwo(0)` is `1`.

Do not use loops that double a value, `Math.Pow`, `Math.Log2` or `BitOperations`. The judge checks results only; the point of the exercise is the bit smearing.

## Constraints

- `0 <= n <= 2^30` (1073741824)

## Examples

- `n = 5` returns `8`.
- `n = 16` returns `16`.
- `n = 17` returns `32`.
- `n = 0` returns `1`.
