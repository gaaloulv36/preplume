public sealed class CharBuilder
{
    // TODO: char[] buffer (initial capacity 16) and a length.

    public int Length => 0;

    public int Capacity => 0;

    public void Append(char c)
    {
    }

    public void Append(string s)
    {
    }

    public void Append(int value)
    {
    }

    public void Trim(int count)
    {
    }

    public override string ToString() => "";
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
