public class Solution
{
    // Time O(n log k), space O(n): count, then keep the k best (frequency, then smaller value) in a min-heap.
    public int[] TopKFrequent(int[] nums, int k)
    {
        var counts = new Dictionary<int, int>();
        foreach (var n in nums)
            counts[n] = counts.GetValueOrDefault(n) + 1;

        // The heap root is the weakest candidate: lowest frequency, and among equals the largest value.
        var heap = new PriorityQueue<int, (int Freq, long NegValue)>();
        foreach (var (value, freq) in counts)
        {
            heap.Enqueue(value, (freq, -(long)value));
            if (heap.Count > k) heap.Dequeue();
        }

        var result = new int[heap.Count];
        for (var i = result.Length - 1; i >= 0; i--)
            result[i] = heap.Dequeue();
        return result;
    }
}
