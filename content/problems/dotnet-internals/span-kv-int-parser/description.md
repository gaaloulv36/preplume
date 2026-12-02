# Allocation-Free Settings Parser

`string.Split` and `Substring` allocate a new string (and an array) for every piece. `ReadOnlySpan<char>` is a stack-only view over existing memory, so slicing it is free: no copy, no garbage. Hot parsing paths in .NET (headers, query strings, log lines) are written this way, and "parse without allocating" is a classic senior-level interview prompt.

Given a settings string made of `key=value` entries separated by `;`, return the integer value stored under `key`.

## Rules

- Entries are separated by `;`. Inside an entry the first `=` separates key and value.
- Spaces around keys and values are ignored.
- Keys are case sensitive. The **first** entry whose key matches wins.
- Entries without `=` and empty entries are skipped.
- If the key is not present, or the first matching entry does not hold a valid `int` (including overflow), return `defaultValue`.

Do not use `Split`, `Substring`, `Trim()` on strings, regular expressions or LINQ. Work on `ReadOnlySpan<char>` slices and `int.TryParse(ReadOnlySpan<char>, NumberStyles, IFormatProvider, out int)` with `CultureInfo.InvariantCulture`. The judge checks results only; the point of the exercise is to finish with zero heap allocations.

## Constraints

- `0 <= input.length <= 100000`
- Keys are non-empty and contain no `;` or `=`.

## Examples

- `input = "a=1;b=22;c=3"`, `key = "b"`, `defaultValue = -1` returns `22`.
- `input = "a=1;b=22"`, `key = "z"`, `defaultValue = -1` returns `-1`.
- `input = " a = 5 ; b=7 "`, `key = "a"`, `defaultValue = 0` returns `5`.
