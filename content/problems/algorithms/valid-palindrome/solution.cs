public class Solution
{
    // Time O(n), space O(1): two pointers skip non-alphanumeric characters.
    public bool IsPalindrome(string s)
    {
        int i = 0, j = s.Length - 1;
        while (i < j)
        {
            if (!char.IsAsciiLetterOrDigit(s[i])) { i++; continue; }
            if (!char.IsAsciiLetterOrDigit(s[j])) { j--; continue; }
            if (char.ToLowerInvariant(s[i]) != char.ToLowerInvariant(s[j])) return false;
            i++;
            j--;
        }
        return true;
    }
}
