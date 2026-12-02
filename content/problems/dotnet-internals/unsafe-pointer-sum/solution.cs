// Key internals point: fixed pins the array so the GC cannot relocate it while we hold a raw pointer.
// For an empty array the pointer is null, which is harmless only because the loop never runs.
// Nothing checks bounds for us any more, so the range is validated up front (start > Length - count
// also avoids int overflow of start + count).
public class Solution
{
    public unsafe long SumRange(int[] data, int start, int count)
    {
        if (start < 0 || count < 0 || start > data.Length - count)
        {
            return -1;
        }

        long sum = 0;
        fixed (int* origin = data)
        {
            var current = origin + start;
            var end = current + count;
            while (current < end)
            {
                sum += *current++;
            }
        }

        return sum;
    }
}
