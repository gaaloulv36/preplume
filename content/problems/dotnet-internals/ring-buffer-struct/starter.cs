public struct RingBuffer
{
    // TODO: backing array, head index and count.

    public RingBuffer(int capacity)
    {
    }

    public int Count => 0;

    public bool Push(int value, out int dropped)
    {
        dropped = 0;
        return false;
    }

    public bool TryPop(out int value)
    {
        value = 0;
        return false;
    }

    public bool TryPeek(out int value)
    {
        value = 0;
        return false;
    }

    public int[] ToArray() => new int[0];
}

public class Solution
{
    public string[] Run(int capacity, string[] ops)
    {
        var buffer = new RingBuffer(capacity);
        var results = new List<string>();
        foreach (var op in ops)
        {
            var parts = op.Split(' ');
            switch (parts[0])
            {
                case "push":
                    results.Add(buffer.Push(int.Parse(parts[1]), out var dropped) ? $"dropped {dropped}" : "ok");
                    break;
                case "pop":
                    results.Add(buffer.TryPop(out var popped) ? popped.ToString() : "empty");
                    break;
                case "peek":
                    results.Add(buffer.TryPeek(out var peeked) ? peeked.ToString() : "empty");
                    break;
                case "count":
                    results.Add(buffer.Count.ToString());
                    break;
                case "dump":
                    results.Add("[" + string.Join(",", buffer.ToArray()) + "]");
                    break;
            }
        }

        return results.ToArray();
    }
}
