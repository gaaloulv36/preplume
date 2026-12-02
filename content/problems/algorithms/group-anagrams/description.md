# Group Anagrams

A search index wants to cluster words that are made of exactly the same letters. Given an array of strings `words`, group the anagrams together. Two words are anagrams when one can be rearranged into the other (the same letters with the same counts).

The groups may be found in any order internally, but the **returned value must be in canonical form** so it can be compared:

- inside each group, words are sorted in ascending ordinal (`string.CompareOrdinal`) order;
- the groups themselves are sorted by their first word, ascending ordinal order.

Repeated words stay repeated in their group.

## Constraints

- `0 <= words.length <= 10000`
- `0 <= words[i].length <= 100`, lower-case English letters only.

## Examples

- `words = ["eat","tea","tan","ate","nat","bat"]` returns `[["ate","eat","tea"],["bat"],["nat","tan"]]`.
- `words = [""]` returns `[[""]]`.
