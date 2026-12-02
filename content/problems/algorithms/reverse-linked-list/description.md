# Reverse Linked List

Lists are given as arrays to keep the input simple: `values[0]` is the head, `values[1]` the next node, and so on. Build a singly linked list from `values`, reverse it **in place** by re-pointing the `next` links, and return the values of the reversed list from head to tail.

In your solution declare your own node class, for example `class ListNode { public int Val; public ListNode? Next; }`.

## Constraints

- `0 <= values.length <= 5000`
- `-1000 <= values[i] <= 1000`

## Examples

- `values = [1,2,3,4,5]` returns `[5,4,3,2,1]`.
- `values = []` returns `[]`.
