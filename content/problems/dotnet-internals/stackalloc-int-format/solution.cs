// Key internals point: 11 chars is enough for "-2147483648". The span points at the stack, so it is
// only valid inside this method; new string(span) copies the used slice to the heap exactly once.
// Widening to long first avoids the int.MinValue negation overflow.
public class Solution
{
    public string[] FormatAll(int[] values)
    {
        var results = new string[values.Length];
        for (var i = 0; i < values.Length; i++)
        {
            results[i] = Format(values[i]);
        }

        return results;
    }

    private static string Format(int value)
    {
        Span<char> buffer = stackalloc char[11];
        var position = buffer.Length;
        var magnitude = Math.Abs((long)value);

        do
        {
            buffer[--position] = (char)('0' + magnitude % 10);
            magnitude /= 10;
        }
        while (magnitude > 0);

        if (value < 0)
        {
            buffer[--position] = '-';
        }

        return new string(buffer[position..]);
    }
}
