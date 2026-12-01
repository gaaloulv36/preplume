using System.Text.Json;
using InterviewPrep.Core.Content;
using InterviewPrep.Core.Execution;

namespace InterviewPrep.Runner.Tests;

public class JudgeTests
{
    private static JsonElement J(string json) => JsonDocument.Parse(json).RootElement.Clone();

    private static TestCase T(string name, string[] args, string expected, bool hidden = false) =>
        new(name, args.Select(J).ToArray(), J(expected), hidden);

    private const string TwoSum = @"
public class Solution
{
    public int[] TwoSum(int[] nums, int target)
    {
        var map = new Dictionary<int,int>();
        for (int i = 0; i < nums.Length; i++)
        {
            if (map.TryGetValue(target - nums[i], out var j)) return new[] { j, i };
            map[nums[i]] = i;
        }
        return new int[0];
    }
}";

    [Test]
    public void Run_CorrectTwoSum_Passed()
    {
        var r = Judge.Run(new RunRequest(TwoSum, "TwoSum",
            [T("a", ["[2,7,11,15]", "9"], "[0,1]"), T("b", ["[3,2,4]", "6"], "[1,2]", true)], false));
        Assert.That(r.Status, Is.EqualTo(RunStatus.Passed));
        Assert.That(r.Tests, Has.Length.EqualTo(2));
        Assert.That(r.Tests.All(t => t.Passed), Is.True);
        Assert.That(r.Tests[1].Hidden, Is.True);
    }

    [Test]
    public void Run_WrongAnswer_FailedWithActualAndExpected()
    {
        const string code = "public class Solution { public int[] TwoSum(int[] n, int t) => new[] {0,0}; }";
        var r = Judge.Run(new RunRequest(code, "TwoSum", [T("a", ["[2,7]", "9"], "[0,1]")], false));
        Assert.That(r.Status, Is.EqualTo(RunStatus.Failed));
        Assert.That(r.Tests[0].ActualJson, Is.EqualTo("[0,0]"));
        Assert.That(r.Tests[0].ExpectedJson, Is.EqualTo("[0,1]"));
    }

    [Test]
    public void Run_CompileError_ReportsUserLine()
    {
        const string code = "public class Solution\n{\n    public int F(int x) { return \"s\"; }\n}";
        var r = Judge.Run(new RunRequest(code, "F", [T("a", ["1"], "1")], false));
        Assert.That(r.Status, Is.EqualTo(RunStatus.CompileError));
        Assert.That(r.Tests, Is.Empty);
        Assert.That(r.Diagnostics[0].Line, Is.EqualTo(3));
    }

    [Test]
    public void Run_ThrowingMethod_RuntimeErrorWithMessage()
    {
        const string code = "public class Solution { public int F(int[] a) => a[5]; }";
        var r = Judge.Run(new RunRequest(code, "F", [T("a", ["[1]"], "1")], false));
        Assert.That(r.Status, Is.EqualTo(RunStatus.RuntimeError));
        Assert.That(r.Tests[0].Error, Does.Contain("IndexOutOfRangeException"));
    }

    [Test]
    public void Run_MissingSolutionClass_RuntimeError()
    {
        const string code = "public class Other { public int F(int x) => x; }";
        var r = Judge.Run(new RunRequest(code, "F", [T("a", ["1"], "1")], false));
        Assert.That(r.Status, Is.EqualTo(RunStatus.RuntimeError));
        Assert.That(r.Tests.Single().Error, Does.Contain("Solution"));
    }

    [Test]
    public void Run_OrderInsensitive_AcceptsPermutation()
    {
        const string code = "public class Solution { public int[] F(int x) => new[] {1,0}; }";
        var tests = new[] { T("a", ["1"], "[0,1]") };
        Assert.That(Judge.Run(new RunRequest(code, "F", tests, true)).Status, Is.EqualTo(RunStatus.Passed));
        Assert.That(Judge.Run(new RunRequest(code, "F", tests, false)).Status, Is.EqualTo(RunStatus.Failed));
    }

    [Test]
    public void Run_UnsafeAndSpanCode_Compiles()
    {
        const string code = @"
public class Solution
{
    public int Sum(int n)
    {
        Span<int> s = stackalloc int[n];
        for (int i = 0; i < n; i++) s[i] = i;
        int t = 0;
        foreach (var v in s) t += v;
        return t;
    }
}";
        var r = Judge.Run(new RunRequest(code, "Sum", [T("a", ["4"], "6")], false));
        Assert.That(r.Status, Is.EqualTo(RunStatus.Passed));
    }

    [Test]
    public void Run_HugeConsoleOutput_Truncated()
    {
        const string code = "public class Solution { public int F(int x) { for (int i = 0; i < 20000; i++) Console.Write(\"abcdefgh\"); return x; } }";
        var original = Console.Out;
        var r = Judge.Run(new RunRequest(code, "F", [T("a", ["1"], "1")], false));
        Assert.That(r.Stdout.Length, Is.EqualTo(65536));
        Assert.That(Console.Out, Is.SameAs(original));
    }

    private static RunResult One(string code, string method, string[] args, string expected, bool order = false) =>
        Judge.Run(new RunRequest(code, method, [T("a", args, expected)], order));

    [Test]
    public void Run_AsyncTaskOfInt_Passed()
    {
        var r = One("public class Solution { public async Task<int> F(int x) { await Task.Delay(1); return x * 2; } }", "F", ["3"], "6");
        Assert.That(r.Status, Is.EqualTo(RunStatus.Passed));
    }

    [Test]
    public void Run_ValueTaskOfInt_Passed()
    {
        var r = One("public class Solution { public async ValueTask<int> F(int x) { await Task.Yield(); return x + 1; } }", "F", ["3"], "4");
        Assert.That(r.Status, Is.EqualTo(RunStatus.Passed));
    }

    [Test]
    public void Run_PlainTask_Passed()
    {
        var r = One("public class Solution { public async Task F(int x) { await Task.Yield(); } }", "F", ["3"], "null");
        Assert.That(r.Status, Is.EqualTo(RunStatus.Passed));
    }

    [Test]
    public void Run_AsyncThrows_RuntimeErrorWithType()
    {
        var r = One("public class Solution { public async Task<int> F(int x) { await Task.Yield(); throw new InvalidOperationException(\"boom\"); } }", "F", ["3"], "1");
        Assert.That(r.Status, Is.EqualTo(RunStatus.RuntimeError));
        Assert.That(r.Tests[0].Error, Does.Contain("InvalidOperationException").And.Contain("boom"));
    }

    [Test]
    public void Run_IListAndJaggedArrayArgs_Work()
    {
        const string code = "public class Solution { public int F(IList<int> a, int[][] g) => a.Sum() + g.Sum(r => r.Sum()); }";
        var r = One(code, "F", ["[1,2]", "[[3],[4,5]]"], "15");
        Assert.That(r.Status, Is.EqualTo(RunStatus.Passed));
    }

    [Test]
    public void Run_RecordArgAndResult_CaseInsensitiveCamelCase()
    {
        const string code = "public record P(int X, string Name); public class Solution { public P F(P p) => new P(p.X + 1, p.Name + \"!\"); }";
        var r = One(code, "F", ["{\"x\":1,\"NAME\":\"a\"}"], "{\"x\":2,\"name\":\"a!\"}");
        Assert.That(r.Status, Is.EqualTo(RunStatus.Passed), r.Tests.FirstOrDefault()?.Error ?? r.Tests.FirstOrDefault()?.ActualJson);
    }

    [Test]
    public void Run_NullResult_SerializesAsNull()
    {
        var r = One("public class Solution { public string? F(int x) => null; }", "F", ["1"], "null");
        Assert.That(r.Status, Is.EqualTo(RunStatus.Passed));
        Assert.That(r.Tests[0].ActualJson, Is.EqualTo("null"));
    }

    [Test]
    public void Run_ObjectReturnType_UsesRuntimeType()
    {
        var r = One("public class Solution { public object F(int x) => new[] { x, x }; }", "F", ["2"], "[2,2]");
        Assert.That(r.Status, Is.EqualTo(RunStatus.Passed));
    }

    [Test]
    public void Run_ConsoleOutRestoredAfterRuntimeError()
    {
        var original = Console.Out;
        var r = One("public class Solution { public int F(int x) { Console.Write(\"hi\"); throw new Exception(\"x\"); } }", "F", ["1"], "1");
        Assert.That(r.Status, Is.EqualTo(RunStatus.RuntimeError));
        Assert.That(r.Stdout, Is.EqualTo("hi"));
        Assert.That(Console.Out, Is.SameAs(original));
    }

    [Test]
    public void Run_CompileError_ReportsColumn()
    {
        const string code = "public class Solution\n{\n    public int F(int x) { return \"s\"; }\n}";
        var r = One(code, "F", ["1"], "1");
        Assert.That(r.Diagnostics[0].Column, Is.EqualTo(34));
    }

    [Test]
    public void Run_UnsafePointerCode_Compiles()
    {
        const string code = "public class Solution { public unsafe int F(int x) { int y = x; int* p = &y; return *p + 1; } }";
        Assert.That(One(code, "F", ["1"], "2").Status, Is.EqualTo(RunStatus.Passed));
    }
}
