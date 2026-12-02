# Two Sum

A payments team wants to find two line items that add up to a refund amount. Given an array of integers `nums` and an integer `target`, return the indices of the two numbers that add up to `target`.

Each input has exactly one solution, and the same element may not be used twice. The indices may be returned in any order.

## Constraints

- `2 <= nums.length <= 100000`
- `-2^31 <= nums[i] <= 2^31 - 1`
- Aim for better than O(n^2).

## Examples

- `nums = [2,7,11,15]`, `target = 9` returns `[0,1]`.
- `nums = [3,2,4]`, `target = 6` returns `[1,2]`.
