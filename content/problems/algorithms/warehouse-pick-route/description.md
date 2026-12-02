# Warehouse Pick Route

A picker starts at the depot, must visit every pick location to collect an item, and then return to the depot. Find the **shortest route length** that does this.

The warehouse is a rectangular grid given as an array of equal-length strings:

- `D` is the depot (exactly one),
- `P` is a pick location,
- `.` is a free aisle cell,
- `#` is a shelf and cannot be entered.

The picker moves one step at a time up, down, left or right through non-shelf cells (pick locations and the depot can be walked through). Every step costs `1`. Locations may be visited in any order.

Return the minimum number of steps for a closed route that starts at `D`, visits all `P` cells and ends at `D`. If there are no pick locations return `0`. If some pick location cannot be reached from the depot, return `-1`.

Hint: compute shortest paths between all important cells with BFS, then solve the visiting order with a bitmask DP over the set of visited picks.

## Constraints

- `1 <= grid.length, grid[r].length <= 12`
- There are at most `10` pick locations.

## Examples

```
D . P
. . .
P . .
```

returns `8`: depot to the top-right pick (2 steps), across to the bottom-left pick (4 steps), then back to the depot (2 steps).

`["D..P"]` returns `6`.
