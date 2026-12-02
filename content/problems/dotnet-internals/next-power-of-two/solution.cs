// Key internals point: after OR-ing v with its right shifts by 1, 2, 4, 8 and 16, every bit below
// the highest set bit is 1, so v + 1 is the next power of two. The n - 1 makes exact powers map to themselves.
public class Solution
{
    public int NextPowerOfTwo(int n)
    {
        if (n <= 1)
        {
            return 1;
        }

        var v = (uint)(n - 1);
        v |= v >> 1;
        v |= v >> 2;
        v |= v >> 4;
        v |= v >> 8;
        v |= v >> 16;
        return (int)(v + 1);
    }
}
