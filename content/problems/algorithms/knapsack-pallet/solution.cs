public class Solution
{
    // 0/1 knapsack, one-dimensional DP. Time O(n * capacity), space O(capacity).
    // best[c] = highest value achievable with at most c kg; iterate c downwards so each parcel is used once.
    public int MaxPalletValue(int capacity, int[] weights, int[] values)
    {
        var best = new int[capacity + 1];
        for (var i = 0; i < weights.Length; i++)
            for (var c = capacity; c >= weights[i]; c--)
                best[c] = Math.Max(best[c], best[c - weights[i]] + values[i]);
        return best[capacity];
    }
}
