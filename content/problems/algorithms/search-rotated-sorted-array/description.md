# Search in a Rotated Sorted Array

A sorted array of **distinct** integers was rotated at an unknown pivot, so that `[0,1,2,4,5,6,7]` might become `[4,5,6,7,0,1,2]`. Given the rotated array `nums` and a `target`, return the index of `target`, or `-1` if it is absent.

Your solution must run in O(log n) time.

## Constraints

- `0 <= nums.length <= 5000`
- All values of `nums` are distinct. The array may also be un-rotated.

## Examples

- `nums = [4,5,6,7,0,1,2]`, `target = 0` returns `4`.
- `nums = [4,5,6,7,0,1,2]`, `target = 3` returns `-1`.
