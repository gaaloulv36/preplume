public class Solution
{
    // Time O(|s| + |t|), space O(alphabet): grow the right edge until the window is valid, then shrink from the left.
    public string MinWindow(string s, string t)
    {
        if (t.Length == 0 || s.Length < t.Length) return "";

        var need = new Dictionary<char, int>();
        foreach (var c in t)
            need[c] = need.GetValueOrDefault(c) + 1;

        var missing = t.Length;
        int bestStart = 0, bestLength = int.MaxValue, left = 0;
        for (var right = 0; right < s.Length; right++)
        {
            if (need.TryGetValue(s[right], out var n))
            {
                if (n > 0) missing--;
                need[s[right]] = n - 1;
            }

            while (missing == 0)
            {
                if (right - left + 1 < bestLength)
                {
                    bestStart = left;
                    bestLength = right - left + 1;
                }
                if (need.TryGetValue(s[left], out var m))
                {
                    need[s[left]] = m + 1;
                    if (m + 1 > 0) missing++;
                }
                left++;
            }
        }
        return bestLength == int.MaxValue ? "" : s.Substring(bestStart, bestLength);
    }
}
