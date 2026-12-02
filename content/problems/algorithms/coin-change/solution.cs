public class Solution
{
    // Bottom-up DP. Time O(amount * coins), space O(amount).
    // best[a] = fewest coins for amount a = 1 + min(best[a - coin]).
    public int CoinChange(int[] coins, int amount)
    {
        var unreachable = amount + 1;
        var best = new int[amount + 1];
        Array.Fill(best, unreachable);
        best[0] = 0;

        for (var a = 1; a <= amount; a++)
            foreach (var coin in coins)
                if (coin <= a)
                    best[a] = Math.Min(best[a], best[a - coin] + 1);

        return best[amount] == unreachable ? -1 : best[amount];
    }
}
