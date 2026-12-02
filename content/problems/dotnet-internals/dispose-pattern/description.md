# IDisposable Done Right

`IDisposable` is how .NET releases things the garbage collector cannot: file handles, sockets, database connections, native memory. A correct implementation is **idempotent** (calling `Dispose` twice is harmless and releases only once), makes later use fail loudly with `ObjectDisposedException`, and is reliably invoked by `using` even when an exception is thrown. Interviewers also expect you to know when the full `Dispose(bool)` + finalizer pattern is required (a finalizer is only needed when the class directly owns unmanaged resources, and modern code wraps raw handles in `SafeHandle` instead of writing finalizers). A `protected virtual Dispose(bool)` is recommended for any unsealed disposable class so subclasses can extend cleanup; a `sealed` class holding only managed resources can simply implement `Dispose()`.

The driver `Run` is provided. Implement the `Resource` class it uses:

```
public sealed class Resource : IDisposable
{
    public Resource(string name, List<string> log);
    public string Use();     // returns the name; throws ObjectDisposedException after Dispose
    public void Dispose();   // releases once: appends "release:{name}" to the log the first time only
}
```

## Operations (handled by the provided driver)

- `"new N"` creates resource `N`: `"created N"`.
- `"use N"`: `"used N"`, or `"ObjectDisposedException N"` if it was disposed.
- `"dispose N"`: always `"disposed N"` (a second dispose must not throw and must not release again).
- `"using N"`: creates, uses and disposes via a `using` block: `"using N ok"`.
- `"using-throw N"`: creates a resource in a `using` block and throws inside it; the driver reports `"using-throw N caught released=True"` if the release happened before the exception was caught.
- `"log"`: the release log joined with commas, for example `"release:y,release:x"`.

Use `ObjectDisposedException.ThrowIf`. The judge checks results only.

## Constraints

- `0 <= ops.length <= 1000`
- Resource names do not contain spaces.

## Examples

- `["new a", "use a", "dispose a", "dispose a", "use a", "log"]` returns `["created a", "used a", "disposed a", "disposed a", "ObjectDisposedException a", "release:a"]`.
- `["using b", "log"]` returns `["using b ok", "release:b"]`.
