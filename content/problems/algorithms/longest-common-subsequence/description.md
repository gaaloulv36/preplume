# Longest Common Subsequence

Two versions of a configuration file are compared line by line (here simplified to characters). A **subsequence** keeps the original order of characters but may skip some of them, so `"ace"` is a subsequence of `"abcde"`.

Given strings `text1` and `text2`, return the length of their longest common subsequence, or `0` if they share none.

## Constraints

- `0 <= text1.length, text2.length <= 1000`

## Examples

- `text1 = "abcde"`, `text2 = "ace"` returns `3` (`"ace"`).
- `text1 = "abc"`, `text2 = "def"` returns `0`.
