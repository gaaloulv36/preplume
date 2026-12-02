# Minimum Window Substring

A text-search tool must find the shortest part of a document that still contains every character of a keyword set, counting repeats. Given strings `s` and `t`, return the shortest **contiguous substring of `s`** that contains every character of `t` (with at least the same multiplicity). Matching is case-sensitive.

If several windows share the minimum length, return the leftmost one. If no window exists, or `t` is empty, return the empty string.

## Constraints

- `0 <= s.length, t.length <= 100000`

## Examples

- `s = "ADOBECODEBANC"`, `t = "ABC"` returns `"BANC"`.
- `s = "a"`, `t = "aa"` returns `""` (only one `a` is available).
