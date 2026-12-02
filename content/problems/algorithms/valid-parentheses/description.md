# Valid Parentheses

A code editor needs to check that the brackets in a snippet are balanced. The snippet contains only the characters `(`, `)`, `[`, `]`, `{` and `}`.

A string is valid when every opening bracket is closed by the same kind of bracket, and brackets are closed in the correct order (the most recently opened one closes first).

Return `true` if `s` is valid. The empty string is valid.

## Constraints

- `0 <= s.length <= 10000`

## Examples

- `s = "()[]{}"` returns `true`.
- `s = "([)]"` returns `false` because `[` is still open when `)` arrives.
