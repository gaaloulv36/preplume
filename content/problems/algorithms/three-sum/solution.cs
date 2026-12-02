public class Solution
{
    // Time O(n^2), space O(1) extra: sort, fix the smallest value, then close in with two pointers.
    // Sorting first also yields the triplets already in lexicographic order.
    public IList<IList<int>> ThreeSum(int[] nums)
    {
        var sorted = (int[])nums.Clone();
        Array.Sort(sorted);
        var result = new List<IList<int>>();

        for (var i = 0; i < sorted.Length - 2; i++)
        {
            if (sorted[i] > 0) break;
            if (i > 0 && sorted[i] == sorted[i - 1]) continue;

            int lo = i + 1, hi = sorted.Length - 1;
            while (lo < hi)
            {
                var sum = sorted[i] + sorted[lo] + sorted[hi];
                if (sum < 0) lo++;
                else if (sum > 0) hi--;
                else
                {
                    result.Add(new List<int> { sorted[i], sorted[lo], sorted[hi] });
                    lo++;
                    hi--;
                    while (lo < hi && sorted[lo] == sorted[lo - 1]) lo++;
                    while (lo < hi && sorted[hi] == sorted[hi + 1]) hi--;
                }
            }
        }
        return result;
    }
}
