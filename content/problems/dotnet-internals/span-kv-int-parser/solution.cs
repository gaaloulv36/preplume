using System.Globalization;

// Key internals point: slicing a ReadOnlySpan<char> only adjusts a pointer and a length,
// so the whole scan is allocation free. int.TryParse has a span overload for the same reason.
public class Solution
{
    public int GetInt(string input, string key, int defaultValue)
    {
        ReadOnlySpan<char> rest = input;
        ReadOnlySpan<char> wanted = key;

        while (!rest.IsEmpty)
        {
            var separator = rest.IndexOf(';');
            var entry = separator < 0 ? rest : rest[..separator];
            rest = separator < 0 ? ReadOnlySpan<char>.Empty : rest[(separator + 1)..];

            var equals = entry.IndexOf('=');
            if (equals < 0 || !entry[..equals].Trim().SequenceEqual(wanted))
            {
                continue;
            }

            return int.TryParse(entry[(equals + 1)..].Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out var value) ? value : defaultValue;
        }

        return defaultValue;
    }
}
