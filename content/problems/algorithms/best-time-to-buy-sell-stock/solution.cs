public class Solution
{
    // Time O(n), space O(1): track the cheapest price so far and the best sale against it.
    public int MaxProfit(int[] prices)
    {
        var best = 0;
        var cheapest = int.MaxValue;
        foreach (var p in prices)
        {
            cheapest = Math.Min(cheapest, p);
            best = Math.Max(best, p - cheapest);
        }
        return best;
    }
}
