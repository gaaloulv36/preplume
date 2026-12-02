using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using ICSharpCode.Decompiler;
using ICSharpCode.Decompiler.Disassembler;
using ICSharpCode.Decompiler.Metadata;
using InterviewPrep.Core.Execution;

namespace InterviewPrep.Compilation;

public record IlMethod(string TypeName, string MethodName, string Il);

public record IlResult(CompileDiagnostic[] Diagnostics, IlMethod[] Methods);

public static class IlDisassembler
{
    public static IlResult Disassemble(string code, bool optimize)
    {
        var output = CSharpCompiler.Compile(code, optimize);
        if (output.Assembly is null)
            return new IlResult(output.Diagnostics, []);

        using var stream = new MemoryStream(output.Assembly);
        using var file = new PEFile("user.dll", stream, PEStreamOptions.PrefetchEntireImage);
        var md = file.Metadata;

        var types = md.TypeDefinitions
            .Select(h => (Handle: h, Name: FullName(md, h)))
            .Where(t => !IsSkipped(md, t.Handle))
            .OrderBy(t => t.Name, StringComparer.Ordinal);

        var methods = new List<IlMethod>();
        foreach (var (handle, name) in types)
        {
            var type = md.GetTypeDefinition(handle);
            foreach (var mh in type.GetMethods())
            {
                var text = new PlainTextOutput();
                var disassembler = new ReflectionDisassembler(text, CancellationToken.None);
                disassembler.DisassembleMethod(file, mh);
                methods.Add(new IlMethod(name, md.GetString(md.GetMethodDefinition(mh).Name), text.ToString()));
            }
        }

        return new IlResult(output.Diagnostics, methods.ToArray());
    }

    private static bool IsSkipped(MetadataReader md, TypeDefinitionHandle handle)
    {
        var type = md.GetTypeDefinition(handle);
        var name = md.GetString(type.Name);
        if (name == "<Module>") return true;
        // Walk to the outermost type so nested types of injected attributes are skipped too.
        var outer = type;
        while (outer.IsNested)
            outer = md.GetTypeDefinition(outer.GetDeclaringType());
        var outerNs = md.GetString(outer.Namespace);
        return outerNs.StartsWith("Microsoft.CodeAnalysis", StringComparison.Ordinal)
            || outerNs == "System.Runtime.CompilerServices";
    }

    private static string FullName(MetadataReader md, TypeDefinitionHandle handle)
    {
        var type = md.GetTypeDefinition(handle);
        var name = md.GetString(type.Name);
        if (type.IsNested)
            return FullName(md, type.GetDeclaringType()) + "+" + name;
        var ns = md.GetString(type.Namespace);
        return ns.Length == 0 ? name : ns + "." + name;
    }
}
