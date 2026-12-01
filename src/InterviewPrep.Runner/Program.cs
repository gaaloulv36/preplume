using System.Text;
using System.Text.Json;
using InterviewPrep.Core.Execution;
using InterviewPrep.Runner;

// Capture the real stdout before Judge.Run redirects Console.Out.
var stdout = Console.OpenStandardOutput();

RunRequest? request;
try
{
    using var stdin = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false));
    var input = stdin.ReadToEnd();
    if (string.IsNullOrWhiteSpace(input))
    {
        Console.Error.WriteLine("No request received on stdin.");
        return 2;
    }
    request = JsonSerializer.Deserialize<RunRequest>(input, ExecutionJson.Options);
}
catch (JsonException ex)
{
    Console.Error.WriteLine($"Malformed request JSON: {ex.Message}");
    return 2;
}

if (request is null)
{
    Console.Error.WriteLine("Request JSON deserialized to null.");
    return 2;
}

var result = Judge.Run(request);

using (var writer = new StreamWriter(stdout, new UTF8Encoding(false)))
{
    writer.Write(JsonSerializer.Serialize(result, ExecutionJson.Options));
    writer.Flush();
}
return 0;
