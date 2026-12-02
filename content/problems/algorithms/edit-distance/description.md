# Edit Distance

A spell checker ranks suggestions by how many single-character edits turn the typed word into the candidate. Given strings `word1` and `word2`, return the minimum number of operations needed to convert `word1` into `word2`. The allowed operations are:

- insert one character,
- delete one character,
- replace one character with another.

## Constraints

- `0 <= word1.length, word2.length <= 500`
- Both strings contain lower-case English letters.

## Examples

- `word1 = "horse"`, `word2 = "ros"` returns `3` (replace `h` with `r`, delete `r`, delete `e`).
- `word1 = ""`, `word2 = "abc"` returns `3`.
