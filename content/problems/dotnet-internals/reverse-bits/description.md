# Reverse Bits

Reversing the bit order of a word shows up in FFTs, bit-banging protocols and CRC implementations (`BitOperations` has no bit-reverse API; only ARM64 exposes the `RBIT` instruction, as `ArmBase.ReverseElementBits`). The loop that shifts 32 times works, but the idiomatic answer swaps ever smaller blocks in five steps: halves, bytes, nibbles, pairs, single bits. It is a nice test of precise masks and of using `uint` so right shifts are logical, not arithmetic.

Reverse the bits of the unsigned 32-bit integer `n` and return the result as an unsigned integer. For example `00000000000000000000000000000001` becomes `10000000000000000000000000000000`.

## Constraints

- `0 <= n <= 4294967295`
- The judge checks results only; the point of the exercise is to do it in a fixed number of mask-and-shift steps rather than a data-dependent loop.

## Examples

- `n = 43261596` returns `964176192`.
- `n = 1` returns `2147483648`.
- `n = 4294967293` returns `3221225471`.
