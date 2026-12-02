# 3Sum

A bookkeeping tool looks for three adjustments whose total is exactly zero. Given an integer array `nums`, return every **unique** triplet `[a, b, c]` of values taken from three different positions such that `a + b + c = 0`.

The result must be in canonical form: each triplet is sorted ascending, no triplet is repeated, and the triplets are sorted lexicographically (compare the first values, then the second, then the third). Return an empty list when there is none.

## Constraints

- `0 <= nums.length <= 3000`
- `-100000 <= nums[i] <= 100000`

## Examples

- `nums = [-1,0,1,2,-1,-4]` returns `[[-1,-1,2],[-1,0,1]]`.
- `nums = [0,1,1]` returns `[]`.
- `nums = [0,0,0]` returns `[[0,0,0]]`.
