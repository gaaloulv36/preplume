using System.Numerics;

// Key internals point: ArrayPool hands out buffers from power-of-two buckets, so a rent
// can return a larger array than requested and callers must track the logical length
// themselves. Reuse only pays off if returned arrays are the very same instances.
public class Solution
{
    private sealed class BufferPool
    {
        private const int MinSize = 16;
        private readonly Stack<byte[]>?[] _buckets = new Stack<byte[]>?[32];

        public byte[] Rent(int minimumLength, out bool reused)
        {
            var size = (int)Math.Max(MinSize, BitOperations.RoundUpToPowerOf2((uint)minimumLength));
            var bucket = _buckets[BitOperations.Log2((uint)size)];
            if (bucket is { Count: > 0 })
            {
                reused = true;
                return bucket.Pop();
            }

            reused = false;
            return new byte[size];
        }

        public void Return(byte[] buffer)
        {
            var index = BitOperations.Log2((uint)buffer.Length);
            (_buckets[index] ??= new Stack<byte[]>()).Push(buffer);
        }
    }

    public string[] Run(string[] ops)
    {
        var pool = new BufferPool();
        var handles = new List<byte[]>();
        var returned = new List<bool>();
        var results = new string[ops.Length];

        for (var i = 0; i < ops.Length; i++)
        {
            var op = ops[i];
            var space = op.IndexOf(' ');
            var number = int.Parse(op.AsSpan(space + 1));

            if (op.StartsWith("rent", StringComparison.Ordinal))
            {
                var buffer = pool.Rent(number, out var reused);
                handles.Add(buffer);
                returned.Add(false);
                results[i] = $"{buffer.Length}:{(reused ? "reused" : "new")}";
            }
            else if (number < 0 || number >= handles.Count || returned[number])
            {
                results[i] = "ignored";
            }
            else
            {
                returned[number] = true;
                pool.Return(handles[number]);
                results[i] = "ok";
            }
        }

        return results;
    }
}
