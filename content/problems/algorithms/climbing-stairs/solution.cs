public class Solution
{
    // Time O(n), space O(1): ways(n) = ways(n-1) + ways(n-2), keeping only the last two values.
    public int ClimbStairs(int n)
    {
        int prev = 1, curr = 1;
        for (var i = 2; i <= n; i++)
            (prev, curr) = (curr, prev + curr);
        return curr;
    }
}
