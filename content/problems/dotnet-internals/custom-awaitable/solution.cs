// Key internals point: the state machine calls IsCompleted, and only if false calls OnCompleted. Between
// those two calls another thread may call Set, so OnCompleted must re-check under the same lock that Set
// uses and run the continuation itself when it lost the race. Exactly one side runs the continuation.
public sealed class Signal<T>
{
    private readonly object _gate = new();
    private bool _completed;
    private T _value = default!;
    private Action? _continuation;

    public void Set(T value)
    {
        Action? continuation;
        lock (_gate)
        {
            if (_completed)
            {
                throw new InvalidOperationException("Signal was already set.");
            }

            _value = value;
            _completed = true;
            continuation = _continuation;
            _continuation = null;
        }

        continuation?.Invoke();
    }

    public Awaiter GetAwaiter() => new(this);

    public readonly struct Awaiter(Signal<T> signal) : INotifyCompletion
    {
        public bool IsCompleted
        {
            get
            {
                lock (signal._gate)
                {
                    return signal._completed;
                }
            }
        }

        public void OnCompleted(Action continuation)
        {
            bool runNow;
            lock (signal._gate)
            {
                runNow = signal._completed;
                if (!runNow)
                {
                    signal._continuation = continuation;
                }
            }

            if (runNow)
            {
                continuation();
            }
        }

        public T GetResult()
        {
            lock (signal._gate)
            {
                return signal._value;
            }
        }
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
