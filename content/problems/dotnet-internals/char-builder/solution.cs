// Key internals point: growing to max(2 * capacity, required) makes the total copy work O(n) for n
// appends (amortized O(1) each). Array.Resize allocates once and copies; digits are written backwards
// straight into the buffer so no temporary string is created.
public sealed class CharBuilder
{
    private char[] _buffer = new char[16];
    private int _length;

    public int Length => _length;

    public int Capacity => _buffer.Length;

    public void Append(char c)
    {
        EnsureCapacity(_length + 1);
        _buffer[_length++] = c;
    }

    public void Append(string s)
    {
        EnsureCapacity(_length + s.Length);
        s.AsSpan().CopyTo(_buffer.AsSpan(_length));
        _length += s.Length;
    }

    public void Append(int value)
    {
        var magnitude = Math.Abs((long)value);
        var digits = 1;
        for (var rest = magnitude; rest >= 10; rest /= 10)
        {
            digits++;
        }

        var end = _length + digits + (value < 0 ? 1 : 0);
        EnsureCapacity(end);

        var position = end;
        do
        {
            _buffer[--position] = (char)('0' + magnitude % 10);
            magnitude /= 10;
        }
        while (magnitude > 0);

        if (value < 0)
        {
            _buffer[--position] = '-';
        }

        _length = end;
    }

    public void Trim(int count) => _length = Math.Max(0, _length - count);

    public override string ToString() => new(_buffer, 0, _length);

    private void EnsureCapacity(int required)
    {
        if (required > _buffer.Length)
        {
            Array.Resize(ref _buffer, Math.Max(_buffer.Length * 2, required));
        }
    }
}

public class Solution
{
    public string Run(string[] ops)
    {
        var builder = new CharBuilder();
        foreach (var op in ops)
        {
            var colon = op.IndexOf(':');
            var argument = op[(colon + 1)..];
            switch (op[..colon])
            {
                case "s":
                    builder.Append(argument);
                    break;
                case "c":
                    builder.Append(argument[0]);
                    break;
                case "i":
                    builder.Append(int.Parse(argument));
                    break;
                case "trim":
                    builder.Trim(int.Parse(argument));
                    break;
            }
        }

        return builder.ToString() + "|" + builder.Capacity;
    }
}
