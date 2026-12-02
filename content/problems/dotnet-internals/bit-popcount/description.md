# Count Set Bits Without BitOperations

`BitOperations.PopCount` compiles down to a single `POPCNT` instruction on modern CPUs, but interviewers still ask you to count set bits by hand because it tests whether you are comfortable with bitwise operators and with unsigned arithmetic. The neat trick is Brian Kernighan's: `n & (n - 1)` clears the lowest set bit, so the loop runs once per set bit instead of once per bit position.

Return the number of `1` bits in the binary representation of the unsigned 32-bit integer `value`.

Do not call `BitOperations.PopCount`, `uint.PopCount`, `Convert.ToString(value, 2)` or LINQ. The judge checks results only; the point of the exercise is the bit trick.

## Constraints

- `0 <= value <= 4294967295`

## Examples

- `value = 7` (binary `111`) returns `3`.
- `value = 1024` returns `1`.
- `value = 4294967295` returns `32`.
