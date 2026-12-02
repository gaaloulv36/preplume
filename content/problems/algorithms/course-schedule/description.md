# Course Schedule

A university has `numCourses` courses labelled `0` to `numCourses - 1`. Each entry `[a, b]` in `prerequisites` means course `b` must be completed **before** course `a`.

Return `true` if it is possible to finish every course, that is, if the prerequisites contain no cycle. Return `false` otherwise.

## Constraints

- `0 <= numCourses <= 2000`
- `0 <= prerequisites.length <= 5000`
- `0 <= a, b < numCourses`; a pair may be repeated, and `a` may equal `b` (a course that needs itself can never be taken).

## Examples

- `numCourses = 2`, `prerequisites = [[1,0]]` returns `true`.
- `numCourses = 2`, `prerequisites = [[1,0],[0,1]]` returns `false`.
