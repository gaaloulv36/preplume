# Binary Tree Level Order Traversal

A binary tree is given in level-order form: `tree[0]` is the root and the children of each node follow left to right, level by level. A missing child is `null`, and a `null` node has no children listed after it (so `[1,2,3,4,null,null,5]` has node `4` as the left child of `2` and node `5` as the right child of `3`).

Return the node values grouped by depth: the first list holds the root, the second its children from left to right, and so on. An empty tree returns an empty list.

In your solution declare your own node class and rebuild the tree before traversing it.

## Constraints

- `0 <= tree.length <= 10000`

## Examples

- `tree = [3,9,20,null,null,15,7]` returns `[[3],[9,20],[15,7]]`.
- `tree = [1]` returns `[[1]]`.
