using InterviewPrep.Compilation;

namespace InterviewPrep.Runner.Tests;

public class IlDisassemblerTests
{
    private const string AddCode = "public static class Solution { public static int Add(int a, int b) { return a + b; } }";

    [Test]
    public void Disassemble_SimpleAdd_ContainsAddOpcode()
    {
        var result = IlDisassembler.Disassemble(AddCode, optimize: true);

        Assert.That(result.Diagnostics, Is.Empty);
        var add = result.Methods.Single(m => m.MethodName == "Add");
        Assert.That(add.Il, Does.Contain("add"));
        Assert.That(add.Il, Does.Contain("ret"));
    }

    [Test]
    public void Disassemble_AsyncMethod_IncludesStateMachineType()
    {
        const string code = "public static class Solution { public static async Task<int> RunAsync() { await Task.Delay(1); return 1; } }";

        var result = IlDisassembler.Disassemble(code, optimize: false);

        Assert.That(result.Methods.Any(m => m.TypeName.Contains('<') && m.TypeName.Contains(">d__")), Is.True,
            string.Join(", ", result.Methods.Select(m => m.TypeName).Distinct()));
    }

    [Test]
    public void Disassemble_ReleaseVsDebug_Differ()
    {
        var debug = IlDisassembler.Disassemble(AddCode, optimize: false);
        var release = IlDisassembler.Disassemble(AddCode, optimize: true);

        Assert.That(debug.Methods.Any(m => m.Il.Contains("nop")), Is.True);
        Assert.That(release.Methods.Any(m => m.Il.Contains("nop")), Is.False);
    }

    [Test]
    public void Disassemble_CompileError_ReturnsDiagnosticsNoMethods()
    {
        var result = IlDisassembler.Disassemble("public class Broken { int X = ; }", optimize: true);

        Assert.That(result.Diagnostics, Is.Not.Empty);
        Assert.That(result.Methods, Is.Empty);
    }
}
