# Trapping Rain Water

A city model represents a row of buildings with heights `height[i]`, each bar one unit wide. After it rains, water collects in the gaps between taller buildings. Return the total volume of water trapped.

Water above a position is limited by the lower of the tallest building to its left and the tallest to its right (including the position itself); nothing flows off the two ends.

## Constraints

- `0 <= height.length <= 100000`
- `0 <= height[i] <= 100000`

## Examples

- `height = [0,1,0,2,1,0,1,3,2,1,2,1]` returns `6`.
- `height = [4,2,0,3,2,5]` returns `9`.
