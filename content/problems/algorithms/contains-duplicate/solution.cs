public class Solution
{
    // Time O(n), space O(n): HashSet.Add returns false when the value is already present.
    public bool ContainsDuplicate(int[] nums)
    {
        var seen = new HashSet<int>();
        foreach (var n in nums)
            if (!seen.Add(n)) return true;
        return false;
    }
}
