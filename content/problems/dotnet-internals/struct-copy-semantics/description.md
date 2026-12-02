# Mutable Struct Copy Trap

A `struct` is a value type: assigning it, passing it, and reading it out of a `List<T>` indexer or a `foreach` variable all produce a **copy**. Calling a mutating method on that copy compiles fine and silently changes nothing, which is one of the most common .NET bugs and one of the most common interview questions ("why is my counter still zero?").

The starter code stores `Counter` structs in a `List<Counter>` and tries to increment each one with a `foreach` loop. It compiles and returns the unchanged values. Fix `IncrementAll` so that every counter is incremented `by` times, and return the final values in order. Do not change `Counter` into a class.

There are two clean fixes: copy the struct out, mutate it, and write it back (`list[i] = copy`), or get a `ref` to the element in place with `CollectionsMarshal.AsSpan(list)` and `foreach (ref var counter in span)`. The judge checks results only; the point of the exercise is to be able to explain which operations copy.

## Constraints

- `0 <= start.length <= 10000`
- `0 <= by <= 1000`

## Examples

- `start = [1,2,3]`, `by = 1` returns `[2,3,4]`.
- `start = [5,5]`, `by = 2` returns `[7,7]`.
