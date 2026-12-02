# Merge Intervals

A calendar app stores busy periods as `[start, end]` pairs (inclusive). Merge every group of overlapping periods into one. Two intervals overlap when they share at least one point, so `[1,4]` and `[4,5]` merge into `[1,5]`.

Return the merged intervals sorted by start. The input is not necessarily sorted.

## Constraints

- `0 <= intervals.length <= 10000`
- `intervals[i].length == 2` and `start <= end`

## Examples

- `intervals = [[1,3],[2,6],[8,10],[15,18]]` returns `[[1,6],[8,10],[15,18]]`.
- `intervals = [[1,4],[4,5]]` returns `[[1,5]]`.
