// Key internals point: a sealed class with only managed state needs just a guarded Dispose; no
// finalizer and no Dispose(bool). The _disposed flag makes Dispose idempotent, and the using
// statement expands to try/finally so the release also runs when the body throws.
public sealed class Resource : IDisposable
{
    private readonly string _name;
    private readonly List<string> _log;
    private bool _disposed;

    public Resource(string name, List<string> log)
    {
        _name = name;
        _log = log;
    }

    public string Use()
    {
        ObjectDisposedException.ThrowIf(_disposed, this);
        return _name;
    }

    public void Dispose()
    {
        if (_disposed)
        {
            return;
        }

        _disposed = true;
        _log.Add($"release:{_name}");
    }
}

public class Solution
{
    public string[] Run(string[] ops)
    {
        var log = new List<string>();
        var resources = new Dictionary<string, Resource>();
        var results = new List<string>();

        foreach (var op in ops)
        {
            var parts = op.Split(' ');
            var name = parts.Length > 1 ? parts[1] : "";
            switch (parts[0])
            {
                case "new":
                    resources[name] = new Resource(name, log);
                    results.Add($"created {name}");
                    break;
                case "use":
                    try
                    {
                        results.Add($"used {resources[name].Use()}");
                    }
                    catch (ObjectDisposedException)
                    {
                        results.Add($"ObjectDisposedException {name}");
                    }

                    break;
                case "dispose":
                    resources[name].Dispose();
                    results.Add($"disposed {name}");
                    break;
                case "using":
                    using (var resource = new Resource(name, log))
                    {
                        resource.Use();
                    }

                    results.Add($"using {name} ok");
                    break;
                case "using-throw":
                    try
                    {
                        using (new Resource(name, log))
                        {
                            throw new InvalidOperationException("boom");
                        }
                    }
                    catch (InvalidOperationException)
                    {
                        results.Add($"using-throw {name} caught released={log.Contains($"release:{name}")}");
                    }

                    break;
                case "log":
                    results.Add(string.Join(",", log));
                    break;
            }
        }

        return results.ToArray();
    }
}
