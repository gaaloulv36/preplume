// Key internals point: XOR is its own inverse, so pairs cancel regardless of order.
// This works on the raw two's complement bits, so negative numbers need no special handling.
public class Solution
{
    public int SingleNumber(int[] nums)
    {
        var result = 0;
        foreach (var n in nums)
        {
            result ^= n;
        }

        return result;
    }
}
