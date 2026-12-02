# Number of Islands

A satellite image has been thresholded into a grid: `1` marks land and `0` marks water. An **island** is a group of land cells connected horizontally or vertically (diagonal neighbours are *not* connected). Return the number of islands in `grid`.

## Constraints

- `0 <= grid.length <= 300`, `0 <= grid[r].length <= 300`
- Every cell is `0` or `1`.
- An empty grid has `0` islands.

## Examples

```
1 1 0 0 0
1 1 0 0 0
0 0 1 0 0
0 0 0 1 1
```

returns `3`.
