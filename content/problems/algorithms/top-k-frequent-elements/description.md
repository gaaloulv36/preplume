# Top K Frequent Elements

A monitoring dashboard shows the `k` most common error codes. Given an integer array `nums` and an integer `k`, return the `k` values that occur most often.

To make the answer unique, return them in canonical order: by frequency from highest to lowest, and between values with the same frequency, by value from smallest to largest. A heap of size `k` gives O(n log k).

## Constraints

- `0 <= nums.length <= 100000`
- `0 <= k <=` the number of distinct values in `nums`

## Examples

- `nums = [1,1,1,2,2,3]`, `k = 2` returns `[1,2]`.
- `nums = [4,4,5,5,6]`, `k = 2` returns `[4,5]` (tie on frequency, smaller value first).
