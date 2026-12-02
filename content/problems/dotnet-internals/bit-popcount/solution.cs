// Key internals point: value & (value - 1) clears the lowest set bit, so the loop body runs
// once per set bit. In production code prefer BitOperations.PopCount (hardware POPCNT).
public class Solution
{
    public int PopCount(uint value)
    {
        var count = 0;
        while (value != 0)
        {
            value &= value - 1;
            count++;
        }

        return count;
    }
}
