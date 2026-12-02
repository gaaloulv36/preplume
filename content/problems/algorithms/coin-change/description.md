# Coin Change

A vending machine holds unlimited coins of several denominations. Given the denominations `coins` and a target `amount`, return the **fewest** coins that sum to exactly `amount`, or `-1` if no combination works. An amount of `0` needs `0` coins.

Note that always taking the largest coin first does not always give the fewest coins.

## Constraints

- `0 <= coins.length <= 12`, `1 <= coins[i] <= 100000`
- `0 <= amount <= 10000`

## Examples

- `coins = [1,2,5]`, `amount = 11` returns `3` (`5 + 5 + 1`).
- `coins = [2]`, `amount = 3` returns `-1`.
- `coins = [1,3,4]`, `amount = 6` returns `2` (`3 + 3`), not `3` (`4 + 1 + 1`).
