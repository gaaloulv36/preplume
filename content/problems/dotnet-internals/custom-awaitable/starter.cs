public sealed class Signal<T>
{
    public void Set(T value)
    {
        // TODO: store the value, mark completed, run the registered continuation (if any).
    }

    public Awaiter GetAwaiter() => new Awaiter();

    public struct Awaiter : INotifyCompletion
    {
        public bool IsCompleted => true;

        public void OnCompleted(Action continuation)
        {
            // TODO: run now if already completed, otherwise store it for Set.
        }

        public T GetResult() => default!;
    }
}

public class Solution
{
    public async Task<int> SumViaSignals(int[] values)
    {
        var total = 0;
        for (var i = 0; i < values.Length; i++)
        {
            var signal = new Signal<int>();
            var doubled = values[i] * 2;
            if (i % 2 == 0)
            {
                signal.Set(doubled);
            }
            else
            {
                _ = Task.Run(() => signal.Set(doubled));
            }

            total += await signal;
        }

        return total;
    }
}
