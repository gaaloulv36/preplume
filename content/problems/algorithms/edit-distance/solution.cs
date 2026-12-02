public class Solution
{
    // Time O(m * n), space O(n): dp[j] is the distance between the first i letters of word1 and the first j of word2.
    public int MinDistance(string word1, string word2)
    {
        var dp = new int[word2.Length + 1];
        for (var j = 0; j <= word2.Length; j++) dp[j] = j;

        for (var i = 1; i <= word1.Length; i++)
        {
            var diagonal = dp[0];
            dp[0] = i;
            for (var j = 1; j <= word2.Length; j++)
            {
                var above = dp[j];
                dp[j] = word1[i - 1] == word2[j - 1]
                    ? diagonal
                    : 1 + Math.Min(diagonal, Math.Min(above, dp[j - 1]));
                diagonal = above;
            }
        }
        return dp[word2.Length];
    }
}
