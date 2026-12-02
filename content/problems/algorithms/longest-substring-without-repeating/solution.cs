public class Solution
{
    // Time O(n), space O(alphabet): remember the last index of each character and slide the left edge past repeats.
    public int LengthOfLongestSubstring(string s)
    {
        var lastSeen = new Dictionary<char, int>();
        int best = 0, left = 0;
        for (var right = 0; right < s.Length; right++)
        {
            if (lastSeen.TryGetValue(s[right], out var prev) && prev >= left)
                left = prev + 1;
            lastSeen[s[right]] = right;
            best = Math.Max(best, right - left + 1);
        }
        return best;
    }
}
