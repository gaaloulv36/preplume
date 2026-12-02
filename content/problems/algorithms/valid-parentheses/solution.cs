public class Solution
{
    // Time O(n), space O(n): the stack holds the closers we still expect.
    public bool IsValid(string s)
    {
        var expected = new Stack<char>();
        foreach (var c in s)
        {
            switch (c)
            {
                case '(': expected.Push(')'); break;
                case '[': expected.Push(']'); break;
                case '{': expected.Push('}'); break;
                default:
                    if (expected.Count == 0 || expected.Pop() != c) return false;
                    break;
            }
        }
        return expected.Count == 0;
    }
}
