# Permutations

A scheduler wants to try every possible ordering of a set of jobs. Given an array `nums` of **distinct** integers, return all permutations of it.

The result must be in canonical form: the permutations sorted lexicographically (compare the first elements, then the second, and so on) by value, regardless of the order of `nums`. The empty array has exactly one permutation, the empty one.

## Constraints

- `0 <= nums.length <= 6`
- All values are distinct.

## Examples

- `nums = [1,2,3]` returns `[[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]]`.
- `nums = [1]` returns `[[1]]`.
