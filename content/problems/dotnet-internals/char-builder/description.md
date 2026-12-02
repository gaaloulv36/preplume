# String Builder Without LINQ

Strings are immutable, so `s += x` in a loop copies the whole string every time (O(n^2) overall). `StringBuilder` avoids that with a growable buffer, and the trick behind it is the same as `List<T>`: when the buffer is full, allocate a bigger one (doubling) and copy once, which makes appends amortized O(1). A classic interview exercise is to write that buffer yourself, and to explain why doubling beats growing by a constant.

The driver `Run` is provided. Implement `CharBuilder`, a minimal builder backed by a `char[]`:

```
public sealed class CharBuilder
{
    public int Length { get; }
    public int Capacity { get; }
    public void Append(char c);
    public void Append(string s);
    public void Append(int value);   // decimal digits, with a leading '-' for negatives
    public void Trim(int count);     // removes up to `count` characters from the end
    public override string ToString();
}
```

## Growth rule

The initial capacity is `16`. Whenever an append needs room for a total length greater than the capacity, the new capacity is `max(capacity * 2, requiredLength)`. Trimming never shrinks the capacity.

Do not use `StringBuilder`, `List<char>`, `string.Concat`/`+` for appending, LINQ, or `int.ToString()` inside `Append(int)`: write the digits yourself. `int.MinValue` must work. The judge checks results only; the point of the exercise is the buffer growth and manual digit writing.

`Run(string[] ops)` applies the operations in order (`"s:text"`, `"c:x"`, `"i:123"`, `"trim:3"`) and returns `"{text}|{capacity}"`.

## Constraints

- `0 <= ops.length <= 1000`
- Total built length is at most `100000`.

## Examples

- `["s:Hello", "c:,", "s: world", "i:42"]` returns `"Hello, world42|16"`.
- `["s:0123456789abcdef", "c:X"]` returns `"0123456789abcdefX|32"` because the 17th character forces the capacity from 16 to 32.
- `["i:-305", "trim:2"]` returns `"-3|16"`.
