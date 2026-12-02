# Single Number with XOR

XOR (`^`) has three properties that make it a favourite in low-level interviews: `x ^ x == 0`, `x ^ 0 == x`, and it is commutative and associative. Folding an array with XOR therefore cancels every value that appears twice and leaves the one that appears once, in a single pass with O(1) extra memory (no `HashSet`, no sorting).

Every element of `nums` appears exactly twice, except for one element that appears exactly once. Return that single element.

## Constraints

- `1 <= nums.length <= 100001` and the length is odd.
- `-2^31 <= nums[i] <= 2^31 - 1`
- Use O(n) time and O(1) extra space. The judge checks results only; the point of the exercise is the XOR fold.

## Examples

- `nums = [2,2,1]` returns `1`.
- `nums = [4,1,2,1,2]` returns `4`.
- `nums = [7]` returns `7`.
