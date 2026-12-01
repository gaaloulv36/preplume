using System.Text.Json;
using System.Text.Json.Serialization;

namespace InterviewPrep.Core.Execution;

/// <summary>Shared wire-protocol JSON options for the Runner process and its host.</summary>
public static class ExecutionJson
{
    public static JsonSerializerOptions Options { get; } = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };
}
