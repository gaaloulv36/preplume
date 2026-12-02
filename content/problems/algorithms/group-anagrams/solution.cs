public class Solution
{
    // Time O(n * k log k) for n words of length k, space O(n * k): sorted letters are the grouping key.
    public IList<IList<string>> GroupAnagrams(string[] words)
    {
        var groups = new Dictionary<string, List<string>>();
        foreach (var word in words)
        {
            var letters = word.ToCharArray();
            Array.Sort(letters);
            var key = new string(letters);
            if (!groups.TryGetValue(key, out var list))
                groups[key] = list = new List<string>();
            list.Add(word);
        }

        foreach (var list in groups.Values)
            list.Sort(StringComparer.Ordinal);

        return groups.Values
            .OrderBy(g => g[0], StringComparer.Ordinal)
            .Select(g => (IList<string>)g)
            .ToList();
    }
}
