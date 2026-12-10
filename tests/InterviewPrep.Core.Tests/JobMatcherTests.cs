using InterviewPrep.Core.Content;
using InterviewPrep.Core.Matching;

namespace InterviewPrep.Core.Tests;

public class JobMatcherTests
{
    private static readonly Topic[] Topics =
    [
        new("csharp-language", "C# Language", "dotnet", ["c#", "csharp", ".net"], 3),
        new("aspnet-core-webapi", "ASP.NET Core Web API", "dotnet", ["asp.net core", "asp.net", "web api"], 2),
        new("docker-cicd", "Docker and CI/CD", "devops", ["docker", "ci/cd"], 1),
        new("kubernetes", "Kubernetes", "devops", ["kubernetes", "k8s"], 0),
        new("behavioral", "Behavioral", "soft", ["behavioral"], 2),
    ];

    private static JobMatcher Matcher() => new(Topics);

    [Test]
    public void Match_RealWorldSpellings()
    {
        var m = Matcher().Match("We need C# / .NET 8, ASP.NET Core Web API, CI/CD and K8s.");

        Assert.That(m.Strengths.Select(s => s.TopicId),
            Is.SupersetOf(new[] { "csharp-language", "aspnet-core-webapi", "docker-cicd" }));
        Assert.That(m.Gaps.Select(s => s.TopicId), Is.EqualTo(new[] { "kubernetes" }));
        Assert.That(m.CoveragePercent, Is.EqualTo(75));
    }

    [Test]
    public void Match_DotNetInsideAspNet_NotCountedTwiceForCSharp()
    {
        var m = Matcher().Match("asp.net");

        Assert.That(m.Strengths.Select(s => s.TopicId), Does.Not.Contain("csharp-language"));
        Assert.That(m.Strengths.Select(s => s.TopicId), Does.Contain("aspnet-core-webapi"));
    }

    [TestCase("")]
    [TestCase("We sell bakery goods")]
    public void Match_EmptyOrIrrelevant_ReturnsEmpty(string text)
    {
        var m = Matcher().Match(text);

        Assert.That(m.Strengths, Is.Empty);
        Assert.That(m.Gaps, Is.Empty);
        Assert.That(m.CoveragePercent, Is.EqualTo(0));
        Assert.That(m.StudyTopicIds, Is.EqualTo(new[] { "behavioral" }));
    }

    [Test]
    public void Match_StudyOrder_MoreMentionsFirst()
    {
        var m = Matcher().Match("docker docker docker, c#, c# and k8s");

        Assert.That(m.StudyTopicIds, Is.EqualTo(new[] { "docker-cicd", "csharp-language", "kubernetes", "behavioral" }));
    }

    [Test]
    public void Match_WithTopicScope_IgnoresTopicsOutsideIt()
    {
        var scope = new HashSet<string>(["csharp-language", "behavioral"], StringComparer.OrdinalIgnoreCase);

        var m = Matcher().Match("C# with Docker and K8s", scope);

        Assert.That(m.Strengths.Select(s => s.TopicId), Is.EqualTo(new[] { "csharp-language" }));
        Assert.That(m.Gaps, Is.Empty);
        Assert.That(m.StudyTopicIds, Is.EqualTo(new[] { "csharp-language", "behavioral" }));
        Assert.That(m.CoveragePercent, Is.EqualTo(100));
    }

    [Test]
    public void Match_WithScopeWithoutBehavioral_DoesNotAddIt()
    {
        var m = Matcher().Match("K8s", new HashSet<string>(["kubernetes"]));

        Assert.That(m.StudyTopicIds, Is.EqualTo(new[] { "kubernetes" }));
    }
}
