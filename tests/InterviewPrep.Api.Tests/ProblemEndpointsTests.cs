using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace InterviewPrep.Api.Tests;

public class ProblemEndpointsTests
{
    private const string TwoSumSolution = """
        public class Solution
        {
            public int[] TwoSum(int[] nums, int target)
            {
                var seen = new System.Collections.Generic.Dictionary<int, int>();
                for (var i = 0; i < nums.Length; i++)
                {
                    if (seen.TryGetValue(target - nums[i], out var j)) return new[] { j, i };
                    seen[nums[i]] = i;
                }
                return new int[0];
            }
        }
        """;

    [Test]
    public async Task ListProblems_FiltersBySection()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var all = await client.GetFromJsonAsync<JsonElement>("/api/problems");
        Assert.That(all.GetArrayLength(), Is.GreaterThanOrEqualTo(2));

        var filtered = await client.GetFromJsonAsync<JsonElement>("/api/problems?section=dotnet-internals");
        var ids = filtered.EnumerateArray().Select(e => e.GetProperty("id").GetString()).ToList();
        Assert.That(ids, Is.EqualTo(new[] { "is-even" }));
        Assert.That(filtered[0].GetProperty("solved").GetBoolean(), Is.False);
    }

    [Test]
    public async Task GetProblem_DoesNotLeakSolutionOrHiddenTests()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/problems/two-sum");
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var json = await response.Content.ReadAsStringAsync();
        Assert.That(json, Does.Not.Contain("seen.TryGetValue"));
        Assert.That(json, Does.Not.Contain("duplicates"));

        using var doc = JsonDocument.Parse(json);
        var visible = doc.RootElement.GetProperty("visibleTests");
        Assert.That(visible.GetArrayLength(), Is.EqualTo(2));
        Assert.That(visible[0].GetProperty("args")[1].GetInt32(), Is.EqualTo(9));
        Assert.That(visible[0].GetProperty("expected")[1].GetInt32(), Is.EqualTo(1));
    }

    [Test]
    public async Task Submit_CorrectCode_PassedAndMarkedSolved()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/problems/two-sum/submit", new { code = TwoSumSolution });
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var result = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.That(result.GetProperty("status").GetString(), Is.EqualTo("Passed"));
        var hidden = result.GetProperty("tests").EnumerateArray().First(t => t.GetProperty("hidden").GetBoolean());
        Assert.That(hidden.GetProperty("actualJson").ValueKind, Is.EqualTo(JsonValueKind.Null));
        Assert.That(hidden.GetProperty("expectedJson").ValueKind, Is.EqualTo(JsonValueKind.Null));

        var list = await client.GetFromJsonAsync<JsonElement>("/api/problems");
        var twoSum = list.EnumerateArray().First(e => e.GetProperty("id").GetString() == "two-sum");
        Assert.That(twoSum.GetProperty("solved").GetBoolean(), Is.True);

        var detail = await client.GetFromJsonAsync<JsonElement>("/api/problems/two-sum");
        Assert.That(detail.GetProperty("lastSubmissionCode").GetString(), Is.EqualTo(TwoSumSolution));
    }

    [Test]
    public async Task Submit_CompileError_Returns200WithDiagnostics()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/problems/two-sum/submit", new { code = "public class Solution { oops }" });
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        var result = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.That(result.GetProperty("status").GetString(), Is.EqualTo("CompileError"));
        Assert.That(result.GetProperty("diagnostics").GetArrayLength(), Is.GreaterThan(0));
    }

    [Test]
    public async Task Submit_UnknownProblem_404()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/problems/nope/submit", new { code = "x" });
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task Submit_EmptyCode_400()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/problems/two-sum/submit", new { code = "  " });
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task Solution_ReturnsReferenceCode_AndUnknown404()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var doc = await client.GetFromJsonAsync<JsonElement>("/api/problems/two-sum/solution");
        Assert.That(doc.GetProperty("code").GetString(), Does.Contain("TwoSum"));
        Assert.That((await client.GetAsync("/api/problems/nope/solution")).StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }
}
