// Key internals point: the struct holds only a reference to its array plus two ints, so it is
// cheap to embed. Mutating members change the struct they are called on, which is why the
// driver keeps it in a local variable instead of a readonly field or a foreach variable.
public struct RingBuffer
{
    private readonly int[] _items;
    private int _head;
    private int _count;

    public RingBuffer(int capacity)
    {
        _items = new int[capacity];
        _head = 0;
        _count = 0;
    }

    public readonly int Count => _count;

    public bool Push(int value, out int dropped)
    {
        if (_count == _items.Length)
        {
            dropped = _items[_head];
            _items[_head] = value;
            _head = (_head + 1) % _items.Length;
            return true;
        }

        _items[(_head + _count) % _items.Length] = value;
        _count++;
        dropped = 0;
        return false;
    }

    public bool TryPop(out int value)
    {
        if (_count == 0)
        {
            value = 0;
            return false;
        }

        value = _items[_head];
        _head = (_head + 1) % _items.Length;
        _count--;
        return true;
    }

    public readonly bool TryPeek(out int value)
    {
        value = _count == 0 ? 0 : _items[_head];
        return _count > 0;
    }

    public readonly int[] ToArray()
    {
        var result = new int[_count];
        for (var i = 0; i < _count; i++)
        {
            result[i] = _items[(_head + i) % _items.Length];
        }

        return result;
    }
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
