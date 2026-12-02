# Maximum Depth of a Binary Tree

A binary tree is given in **level-order** form: `tree[0]` is the root, then the children of each node appear left to right, level by level. A missing child is written as `null`, and a `null` node has no children listed after it. For example `[3,9,20,null,null,15,7]` is the tree

```
    3
   / \
  9  20
    /  \
   15   7
```

Return the depth of the tree: the number of nodes on the longest path from the root down to a leaf. An empty tree has depth `0`.

In your solution declare your own node class and build the tree from the array first.

## Constraints

- `0 <= tree.length <= 10000`
- Node values are integers.

## Examples

- `tree = [3,9,20,null,null,15,7]` returns `3`.
- `tree = [1,null,2]` returns `2`.
