using System.Diagnostics;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.Loader;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using InterviewPrep.Compilation;
using InterviewPrep.Core.Content;
using InterviewPrep.Core.Execution;

namespace InterviewPrep.Runner;

public static class Judge
{
    public const int MaxStdoutChars = 65_536;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        IncludeFields = true,
    };

    public static RunResult Run(RunRequest request)
    {
        var compiled = CSharpCompiler.Compile(request.Code, optimize: true);
        if (compiled.Assembly is null)
            return new RunResult(RunStatus.CompileError, compiled.Diagnostics, [], "");

        var originalOut = Console.Out;
        var stdout = new CappedWriter(MaxStdoutChars);
        var originalErr = Console.Error;
        Console.SetOut(stdout);
        Console.SetError(new CappedWriter(MaxStdoutChars));
        try
        {
            var outcomes = ExecuteInLoadContext(compiled.Assembly, request);
            var status = outcomes.Any(o => o.Error is not null) ? RunStatus.RuntimeError
                : outcomes.All(o => o.Passed) ? RunStatus.Passed
                : RunStatus.Failed;
            return new RunResult(status, [], outcomes, stdout.ToString());
        }
        finally
        {
            Console.SetOut(originalOut);
            Console.SetError(originalErr);
        }
    }

    // Non-inlined so the collectible context and loaded types are unreachable once it returns.
    [MethodImpl(MethodImplOptions.NoInlining)]
    private static TestOutcome[] ExecuteInLoadContext(byte[] assemblyBytes, RunRequest request)
    {
        var alc = new AssemblyLoadContext("judge-" + Guid.NewGuid().ToString("N"), isCollectible: true);
        try
        {
            Type? solutionType;
            try
            {
                var assembly = alc.LoadFromStream(new MemoryStream(assemblyBytes));
                solutionType = assembly.GetType("Solution");
            }
            catch (Exception ex)
            {
                return AllFailed(request, "Could not load your code: " + Describe(ex));
            }

            if (solutionType is null || !solutionType.IsPublic || !solutionType.IsClass)
                return AllFailed(request, "No `public class Solution` was found in your code.");

            var method = solutionType
                .GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
                .FirstOrDefault(m => m.Name == request.MethodName);
            if (method is null)
                return AllFailed(request, $"No public instance method `{request.MethodName}` was found on class Solution.");

            object instance;
            try
            {
                instance = Activator.CreateInstance(solutionType)!;
            }
            catch (Exception ex)
            {
                var inner = ex is TargetInvocationException { InnerException: { } i } ? i : ex;
                return AllFailed(request, "Could not create Solution: " + Describe(inner));
            }

            return request.Tests.Select(t => RunTest(instance, method, t, request.OrderInsensitive)).ToArray();
        }
        finally
        {
            alc.Unload();
        }
    }

    private static TestOutcome[] AllFailed(RunRequest request, string error) =>
        request.Tests.Select(t => new TestOutcome(t.Name, false, t.Hidden, null, null, error, 0)).ToArray();

    private static TestOutcome RunTest(object instance, MethodInfo method, TestCase test, bool orderInsensitive)
    {
        var sw = Stopwatch.StartNew();
        try
        {
            var parameters = method.GetParameters();
            if (parameters.Length != test.Args.Length)
                throw new ArgumentException(
                    $"Method {method.Name} takes {parameters.Length} parameter(s) but the test supplies {test.Args.Length}.");

            var args = new object?[parameters.Length];
            for (var i = 0; i < args.Length; i++)
                args[i] = test.Args[i].Deserialize(parameters[i].ParameterType, JsonOptions);

            object? result;
            try
            {
                result = method.Invoke(instance, args);
            }
            catch (TargetInvocationException tie)
            {
                return new TestOutcome(test.Name, false, test.Hidden, null, null,
                    Describe(tie.InnerException ?? tie), sw.ElapsedMilliseconds);
            }

            var returnType = method.ReturnType;
            try
            {
                (result, returnType) = Await(result, returnType);
            }
            catch (Exception ex)
            {
                var inner = ex is AggregateException { InnerExceptions.Count: 1 } agg ? agg.InnerExceptions[0] : ex;
                return new TestOutcome(test.Name, false, test.Hidden, null, null, Describe(inner), sw.ElapsedMilliseconds);
            }

            if (returnType == typeof(void)) result = null;
            if (result is not null && returnType == typeof(object)) returnType = result.GetType();
            JsonNode? actual = result is null ? null : JsonSerializer.SerializeToNode(result, returnType, JsonOptions);
            JsonNode? expected = JsonNode.Parse(test.Expected.GetRawText());

            if (orderInsensitive && actual is JsonArray aa && expected is JsonArray ea)
            {
                actual = Sorted(aa);
                expected = Sorted(ea);
            }

            var passed = JsonNode.DeepEquals(actual, expected);
            return new TestOutcome(test.Name, passed, test.Hidden,
                actual?.ToJsonString() ?? "null", expected?.ToJsonString() ?? "null", null, sw.ElapsedMilliseconds);
        }
        catch (Exception ex)
        {
            return new TestOutcome(test.Name, false, test.Hidden, null, null, Describe(ex), sw.ElapsedMilliseconds);
        }
    }

    // Blocks on Task / Task<T> / ValueTask / ValueTask<T> results; returns the inner value and its type.
    private static (object? Value, Type Type) Await(object? result, Type returnType)
    {
        if (result is null) return (null, returnType);

        if (result is Task task)
        {
            task.GetAwaiter().GetResult();
            return returnType.IsGenericType
                ? (returnType.GetProperty("Result")!.GetValue(task), returnType.GetGenericArguments()[0])
                : (null, typeof(void));
        }

        if (returnType == typeof(ValueTask))
        {
            ((ValueTask)result).AsTask().GetAwaiter().GetResult();
            return (null, typeof(void));
        }

        if (returnType.IsGenericType && returnType.GetGenericTypeDefinition() == typeof(ValueTask<>))
        {
            var asTask = (Task)returnType.GetMethod("AsTask")!.Invoke(result, null)!;
            asTask.GetAwaiter().GetResult();
            return (asTask.GetType().GetProperty("Result")!.GetValue(asTask), returnType.GetGenericArguments()[0]);
        }

        return (result, returnType);
    }

    private static JsonArray Sorted(JsonArray array) =>
        new(array.Select(n => n?.ToJsonString() ?? "null")
            .Order(StringComparer.Ordinal)
            .Select(s => JsonNode.Parse(s))
            .ToArray());

    private static string Describe(Exception ex) => $"{ex.GetType().Name}: {ex.Message}";

    private sealed class CappedWriter(int limit) : TextWriter
    {
        private readonly StringBuilder _sb = new();
        public override Encoding Encoding => Encoding.UTF8;

        public override void Write(char value)
        {
            if (_sb.Length < limit) _sb.Append(value);
        }

        public override void Write(char[] buffer, int index, int count)
        {
            var room = limit - _sb.Length;
            if (room > 0) _sb.Append(buffer, index, Math.Min(count, room));
        }

        public override void Write(string? value)
        {
            if (string.IsNullOrEmpty(value)) return;
            var room = limit - _sb.Length;
            if (room > 0) _sb.Append(value, 0, Math.Min(value.Length, room));
        }

        public override string ToString() => _sb.ToString();
    }
}
