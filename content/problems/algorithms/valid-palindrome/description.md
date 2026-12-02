# Valid Palindrome

A phrase is a palindrome if, after converting every letter to lower case and removing every character that is not a letter or digit, it reads the same forwards and backwards.

Given a string `s`, return `true` if it is a palindrome under that rule. Use two pointers moving towards each other rather than building a reversed copy.

## Constraints

- `0 <= s.length <= 200000`
- `s` contains printable ASCII characters.

## Examples

- `s = "A man, a plan, a canal: Panama"` returns `true`.
- `s = "race a car"` returns `false`.
- `s = " "` returns `true` (nothing is left after cleaning).
