using InterviewPrep.Core.Content;
using InterviewPrep.Infrastructure.Content;

namespace InterviewPrep.Core.Tests;

public class ContentLoaderTests
{
    private static string Fixture => Path.Combine(AppContext.BaseDirectory, "TestContent");

    private string _temp = null!;

    [SetUp]
    public void SetUp()
    {
        _temp = Path.Combine(Path.GetTempPath(), "ip-content-" + Guid.NewGuid().ToString("N"));
        CopyDir(Fixture, _temp);
    }

    [TearDown]
    public void TearDown()
    {
        if (Directory.Exists(_temp)) Directory.Delete(_temp, true);
    }

    private static void CopyDir(string src, string dst)
    {
        Directory.CreateDirectory(dst);
        foreach (var f in Directory.GetFiles(src)) File.Copy(f, Path.Combine(dst, Path.GetFileName(f)));
        foreach (var d in Directory.GetDirectories(src)) CopyDir(d, Path.Combine(dst, Path.GetFileName(d)));
    }

    [Test]
    public void Load_ValidFixture_ReturnsAllItems()
    {
        var catalog = ContentLoader.Load(Fixture);

        Assert.That(catalog.Topics, Has.Count.EqualTo(2));
        Assert.That(catalog.Cards, Has.Count.EqualTo(2));
        Assert.That(catalog.Problems, Has.Count.EqualTo(1));
        var problem = catalog.FindProblem("TWO-SUM");
        Assert.That(problem, Is.Not.Null);
        Assert.That(problem!.StarterCode, Is.Not.Empty);
        Assert.That(problem.Section, Is.EqualTo("algorithms"));
        Assert.That(problem.Tests, Has.Length.EqualTo(3));
        Assert.That(catalog.FindCard("CS-ASYNC-AWAIT")!.TopicId, Is.EqualTo("csharp-language"));
        Assert.That(catalog.FindTopic("Kubernetes")!.ProfileWeight, Is.EqualTo(0));
    }

    [Test]
    public void Load_InvalidJson_ThrowsWithFilePath()
    {
        File.WriteAllText(Path.Combine(_temp, "cards", "csharp-language.json"), "{ not json");

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("cards" + Path.DirectorySeparatorChar + "csharp-language.json"));
    }

    [Test]
    public void Load_DuplicateCardId_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "cards", "kubernetes.json"),
            """[ { "id": "cs-async-await", "kind": "Concept", "question": "q", "answerMarkdown": "a", "tags": [], "difficulty": "Easy" } ]""");

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.Reason, Does.Contain("duplicate id"));
    }

    [Test]
    public void Load_CardFileForUnknownTopic_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "cards", "nope.json"), "[]");

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.Reason, Does.Contain("unknown topic"));
    }

    [Test]
    public void Load_ProblemMissingSolution_Throws()
    {
        File.Delete(Path.Combine(_temp, "problems", "algorithms", "two-sum", "solution.cs"));

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("solution.cs"));
    }

    [Test]
    public void Load_ProblemWithInvalidSection_Throws()
    {
        Directory.Move(Path.Combine(_temp, "problems", "algorithms"), Path.Combine(_temp, "problems", "bogus"));

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.Reason, Does.Contain("section"));
    }

    [Test]
    public void Message_CombinesPathAndReason()
    {
        var ex = new ContentValidationException("a/b.json", "bad");
        Assert.That(ex.Message, Is.EqualTo("a/b.json: bad"));
    }
}
