public class Solution
{
    // Time O(m * n), space O(n): row i of the classic table only needs row i-1.
    public int LongestCommonSubsequence(string text1, string text2)
    {
        var dp = new int[text2.Length + 1];
        for (var i = 1; i <= text1.Length; i++)
        {
            var diagonal = 0;
            for (var j = 1; j <= text2.Length; j++)
            {
                var above = dp[j];
                dp[j] = text1[i - 1] == text2[j - 1] ? diagonal + 1 : Math.Max(above, dp[j - 1]);
                diagonal = above;
            }
        }
        return dp[text2.Length];
    }
}
