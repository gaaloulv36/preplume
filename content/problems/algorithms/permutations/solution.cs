public class Solution
{
    // Backtracking. Time O(n * n!), space O(n) besides the output.
    // Sorting first and always trying unused values in ascending order emits permutations lexicographically.
    public IList<IList<int>> Permute(int[] nums)
    {
        var sorted = (int[])nums.Clone();
        Array.Sort(sorted);
        var result = new List<IList<int>>();
        Build(sorted, new bool[sorted.Length], new List<int>(), result);
        return result;
    }

    private static void Build(int[] values, bool[] used, List<int> current, List<IList<int>> result)
    {
        if (current.Count == values.Length)
        {
            result.Add(new List<int>(current));
            return;
        }

        for (var i = 0; i < values.Length; i++)
        {
            if (used[i]) continue;
            used[i] = true;
            current.Add(values[i]);
            Build(values, used, current, result);
            current.RemoveAt(current.Count - 1);
            used[i] = false;
        }
    }
}
