using InterviewPrep.Core.Execution;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;

namespace InterviewPrep.Compilation;

public record CompileOutput(byte[]? Assembly, CompileDiagnostic[] Diagnostics);

public static class CSharpCompiler
{
    private const string Preamble =
        "global using System;\n" +
        "global using System.Collections.Generic;\n" +
        "global using System.Linq;\n" +
        "global using System.Text;\n" +
        "global using System.Buffers;\n" +
        "global using System.Threading;\n" +
        "global using System.Threading.Tasks;\n" +
        "global using System.Runtime.CompilerServices;\n" +
        "global using System.Runtime.InteropServices;\n";

    private static readonly Lazy<MetadataReference[]> References = new(() =>
    {
        var tpa = (string?)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES") ?? string.Empty;
        return tpa.Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries)
            .Select(p => (MetadataReference)MetadataReference.CreateFromFile(p))
            .ToArray();
    });

    public static CompileOutput Compile(string userCode, bool optimize)
    {
        var parseOptions = new CSharpParseOptions(LanguageVersion.Latest);
        var preambleTree = CSharpSyntaxTree.ParseText(Preamble, parseOptions, path: "preamble.cs");
        var userTree = CSharpSyntaxTree.ParseText(userCode, parseOptions, path: "solution.cs");

        var options = new CSharpCompilationOptions(
            OutputKind.DynamicallyLinkedLibrary,
            optimizationLevel: optimize ? OptimizationLevel.Release : OptimizationLevel.Debug,
            allowUnsafe: true,
            nullableContextOptions: NullableContextOptions.Enable);

        var compilation = CSharpCompilation.Create(
            "UserSolution_" + Guid.NewGuid().ToString("N"),
            [preambleTree, userTree],
            References.Value,
            options);

        using var ms = new MemoryStream();
        var emit = compilation.Emit(ms);

        var diagnostics = emit.Diagnostics
            .Where(d => d.Severity == DiagnosticSeverity.Error)
            .Select(d => ToDiagnostic(d, userTree))
            .OrderBy(d => d.Line)
            .ThenBy(d => d.Column)
            .ToArray();

        return emit.Success && diagnostics.Length == 0
            ? new CompileOutput(ms.ToArray(), [])
            : new CompileOutput(null, diagnostics);
    }

    private static CompileDiagnostic ToDiagnostic(Diagnostic d, SyntaxTree userTree)
    {
        if (d.Location.SourceTree == userTree)
        {
            var pos = d.Location.GetLineSpan().StartLinePosition;
            return new CompileDiagnostic(pos.Line + 1, pos.Character + 1, d.GetMessage());
        }
        return new CompileDiagnostic(0, 0, d.GetMessage());
    }
}
