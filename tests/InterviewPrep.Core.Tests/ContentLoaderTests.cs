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
            """[ { "id": "cs-async-await", "kind": "Concept", "question": "q", "shortAnswer": "s", "answerMarkdown": "a", "tags": [], "level": "junior" } ]""");

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.Reason, Does.Contain("duplicate id"));
    }

    [Test]
    public void Load_ValidFixture_LoadsRanksOrdered()
    {
        var catalog = ContentLoader.Load(Fixture);
        Assert.That(catalog.Ranks, Has.Count.EqualTo(10));
        Assert.That(catalog.Ranks.Select(r => r.MinXp), Is.Ordered);
    }

    private static string RanksJson(params (string Id, int Min)[] r) =>
        "[" + string.Join(",", r.Select(x =>
            $$"""{ "id": "{{x.Id}}", "name": "n", "title": "t", "minXp": {{x.Min}}, "icon": "user", "lore": "l" }""")) + "]";

    [Test]
    public void Load_RanksNotIncreasing_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "ranks.json"), RanksJson(("a", 0), ("b", 100), ("c", 100)));
        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;
        Assert.That(ex.FilePath, Does.EndWith("ranks.json"));
        Assert.That(ex.Reason, Does.Contain("increasing"));
    }

    [Test]
    public void Load_FirstRankNotZero_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "ranks.json"), RanksJson(("a", 10), ("b", 100)));
        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;
        Assert.That(ex.Reason, Does.Contain("minXp 0"));
    }

    [Test]
    public void Load_DuplicateRankId_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "ranks.json"), RanksJson(("a", 0), ("a", 100)));
        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;
        Assert.That(ex.Reason, Does.Contain("duplicate id"));
    }

    [Test]
    public void Load_EmptyRanks_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "ranks.json"), "[]");
        Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp));
    }

    [Test]
    public void Load_RankMissingLore_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "ranks.json"),
            """[ { "id": "a", "name": "n", "title": "t", "minXp": 0, "icon": "user" } ]""");
        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;
        Assert.That(ex.Reason, Does.Contain("lore"));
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

    private string ProblemJson => Path.Combine(_temp, "problems", "algorithms", "two-sum", "problem.json");

    private void RewriteProblemTests(string testsJson) =>
        File.WriteAllText(ProblemJson, $$"""
            { "title": "Two Sum", "pattern": "hash-map", "difficulty": "Easy", "tags": [], "methodName": "TwoSum",
              "orderInsensitive": true, "tests": {{testsJson}} }
            """);

    [Test]
    public void Load_TestCaseMissingExpected_Throws()
    {
        RewriteProblemTests("""[ { "name": "a", "args": [[1, 2], 3], "hidden": false } ]""");

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("problem.json"));
        Assert.That(ex.Reason, Does.Contain("expected"));
    }

    [Test]
    public void Load_TestCaseWithNullExpected_IsAllowed()
    {
        RewriteProblemTests("""[ { "name": "a", "args": [[1, 2], 3], "expected": null, "hidden": false } ]""");

        var catalog = ContentLoader.Load(_temp);

        Assert.That(catalog.Problems[0].Tests[0].Expected.ValueKind, Is.EqualTo(System.Text.Json.JsonValueKind.Null));
    }

    [Test]
    public void Load_TestCaseMissingHidden_Throws()
    {
        RewriteProblemTests("""[ { "name": "a", "args": [[1, 2], 3], "expected": [0, 1] } ]""");

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("problem.json"));
        Assert.That(ex.Reason, Does.Contain("hidden"));
    }

    [Test]
    public void Load_ProblemMissingDifficulty_Throws()
    {
        File.WriteAllText(ProblemJson, """
            { "title": "Two Sum", "pattern": "hash-map", "tags": [], "methodName": "TwoSum", "orderInsensitive": true,
              "tests": [ { "name": "a", "args": [[1, 2], 3], "expected": [0, 1], "hidden": false } ] }
            """);

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("problem.json"));
        Assert.That(ex.Reason, Does.Contain("difficulty"));
    }

    [Test]
    public void Load_CardMissingShortAnswer_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "cards", "kubernetes.json"),
            """[ { "id": "k8s-01", "kind": "Concept", "question": "q", "answerMarkdown": "a", "tags": [], "level": "junior" } ]""");

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("kubernetes.json"));
        Assert.That(ex.Reason, Does.Contain("shortAnswer"));
    }

    [TestCase("\"   \"")]
    [TestCase("null")]
    public void Load_CardBlankShortAnswer_Throws(string value)
    {
        File.WriteAllText(Path.Combine(_temp, "cards", "kubernetes.json"),
            $$"""[ { "id": "k8s-01", "kind": "Concept", "question": "q", "shortAnswer": {{value}}, "answerMarkdown": "a", "tags": [], "level": "junior" } ]""");

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("kubernetes.json"));
        Assert.That(ex.Reason, Does.Contain("shortAnswer"));
    }

    [Test]
    public void Load_CardShortAnswerTooLong_Throws()
    {
        var tooLong = new string('x', 401);
        File.WriteAllText(Path.Combine(_temp, "cards", "kubernetes.json"),
            $$"""[ { "id": "k8s-01", "kind": "Concept", "question": "q", "shortAnswer": "{{tooLong}}", "answerMarkdown": "a", "tags": [], "level": "junior" } ]""");

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("kubernetes.json"));
        Assert.That(ex.Reason, Does.Contain("shortAnswer"));
    }

    [Test]
    public void Load_CardShortAnswerAtLimitAfterTrim_IsAllowedAndTrimmed()
    {
        var atLimit = new string('x', 400);
        File.WriteAllText(Path.Combine(_temp, "cards", "kubernetes.json"),
            $$"""[ { "id": "k8s-01", "kind": "Concept", "question": "q", "shortAnswer": "  {{atLimit}}  ", "answerMarkdown": "a", "tags": [], "level": "junior" } ]""");

        var catalog = ContentLoader.Load(_temp);

        Assert.That(catalog.FindCard("k8s-01")!.ShortAnswer, Is.EqualTo(atLimit));
    }

    [Test]
    public void Load_ValidFixture_ExposesShortAnswer()
    {
        var catalog = ContentLoader.Load(Fixture);

        Assert.That(catalog.FindCard("cs-async-await")!.ShortAnswer, Does.StartWith("Await pauses"));
    }

    [TestCase("kind")]
    [TestCase("level")]
    public void Load_CardMissingRequiredEnum_Throws(string field)
    {
        var kind = field == "kind" ? "" : "\"kind\": \"Concept\",";
        var level = field == "level" ? "" : ", \"level\": \"junior\"";
        File.WriteAllText(Path.Combine(_temp, "cards", "kubernetes.json"),
            $$"""[ { "id": "k8s-01", {{kind}} "question": "q", "shortAnswer": "s", "answerMarkdown": "a", "tags": [] {{level}} } ]""");

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("kubernetes.json"));
        Assert.That(ex.Reason, Does.Contain(field));
    }

    [TestCase("\"olympus\"")]
    [TestCase("\"Easy\"")]
    [TestCase("\"\"")]
    [TestCase("null")]
    [TestCase("3")]
    public void Load_CardUnknownLevel_Throws(string value)
    {
        File.WriteAllText(Path.Combine(_temp, "cards", "kubernetes.json"),
            $$"""[ { "id": "k8s-01", "kind": "Concept", "question": "q", "shortAnswer": "s", "answerMarkdown": "a", "tags": [], "level": {{value}} } ]""");

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("kubernetes.json"));
    }

    [Test]
    public void Load_CardLegacyDifficultyWithoutLevel_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "cards", "kubernetes.json"),
            """[ { "id": "k8s-01", "kind": "Concept", "question": "q", "shortAnswer": "s", "answerMarkdown": "a", "tags": [], "difficulty": "Hard" } ]""");

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.Reason, Does.Contain("level"));
    }

    [TestCase("junior", CardLevel.Junior)]
    [TestCase("mid", CardLevel.Mid)]
    [TestCase("senior", CardLevel.Senior)]
    [TestCase("olympian", CardLevel.Olympian)]
    public void Load_CardLevel_IsParsed(string value, CardLevel expected)
    {
        File.WriteAllText(Path.Combine(_temp, "cards", "kubernetes.json"),
            $$"""[ { "id": "k8s-01", "kind": "Concept", "question": "q", "shortAnswer": "s", "answerMarkdown": "a", "tags": [], "level": "{{value}}" } ]""");

        Assert.That(ContentLoader.Load(_temp).FindCard("k8s-01")!.Level, Is.EqualTo(expected));
    }

    [Test]
    public void Load_ValidFixture_ExposesLevels()
    {
        var catalog = ContentLoader.Load(Fixture);

        Assert.That(catalog.FindCard("cs-value-vs-reference")!.Level, Is.EqualTo(CardLevel.Junior));
        Assert.That(catalog.FindCard("cs-async-await")!.Level, Is.EqualTo(CardLevel.Mid));
    }

    [Test]
    public void Load_TopicMissingProfileWeight_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "topics.json"), """
            [
              { "id": "csharp-language", "name": "C# Language", "section": "dotnet", "synonyms": ["c#"], "profileWeight": 3 },
              { "id": "kubernetes", "name": "Kubernetes", "section": "cloud-devops", "synonyms": ["k8s"] }
            ]
            """);

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("topics.json"));
        Assert.That(ex.Reason, Does.Contain("profileWeight"));
    }

    [TestCase(-1)]
    [TestCase(4)]
    public void Load_TopicProfileWeightOutOfRange_Throws(int weight)
    {
        File.WriteAllText(Path.Combine(_temp, "topics.json"), $$"""
            [
              { "id": "csharp-language", "name": "C# Language", "section": "dotnet", "synonyms": ["c#"], "profileWeight": {{weight}} },
              { "id": "kubernetes", "name": "Kubernetes", "section": "cloud-devops", "synonyms": ["k8s"], "profileWeight": 0 }
            ]
            """);

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("topics.json"));
        Assert.That(ex.Reason, Does.Contain("profileWeight"));
    }

    [Test]
    public void Load_ValidFixture_ExposesSectionsInOrder()
    {
        var catalog = ContentLoader.Load(Fixture);

        Assert.That(catalog.Sections.Select(s => s.Id), Is.EqualTo(new[] { "dotnet", "cloud-devops" }));
        Assert.That(catalog.FindSection("DOTNET")!.Icon, Is.EqualTo("code-2"));
        Assert.That(catalog.FindSection("nope"), Is.Null);
        Assert.That(catalog.TopicsInSection("cloud-devops").Select(t => t.Id), Is.EqualTo(new[] { "kubernetes" }));
        Assert.That(catalog.FindTopic("csharp-language")!.SectionId, Is.EqualTo("dotnet"));
    }

    [Test]
    public void Load_TopicWithUnknownSection_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "topics.json"), """
            [
              { "id": "csharp-language", "name": "C# Language", "section": "bogus", "synonyms": ["c#"], "profileWeight": 3 },
              { "id": "kubernetes", "name": "Kubernetes", "section": "cloud-devops", "synonyms": ["k8s"], "profileWeight": 0 }
            ]
            """);

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("topics.json"));
        Assert.That(ex.Reason, Does.Contain("unknown section"));
    }

    [Test]
    public void Load_DuplicateSectionId_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "sections.json"), """
            [
              { "id": "dotnet", "name": "A", "icon": "code-2", "description": "d", "track": "software" },
              { "id": "DotNet", "name": "B", "icon": "cloud", "description": "d", "track": "software" }
            ]
            """);

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("sections.json"));
        Assert.That(ex.Reason, Does.Contain("duplicate id"));
    }

    [Test]
    public void Load_MissingSectionsFile_Throws()
    {
        File.Delete(Path.Combine(_temp, "sections.json"));

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("sections.json"));
    }

    [Test]
    public void Message_CombinesPathAndReason()
    {
        var ex = new ContentValidationException("a/b.json", "bad");
        Assert.That(ex.Message, Is.EqualTo("a/b.json: bad"));
    }

    [Test]
    public void Load_Lessons_OrderedWithMarkdown()
    {
        var catalog = ContentLoader.Load(Fixture);

        Assert.That(catalog.Lessons.Select(l => l.Id), Is.EqualTo(new[] { "first-lesson", "second-lesson" }));
        Assert.That(catalog.FindLesson("FIRST-LESSON")!.Markdown, Does.Contain("First body"));
    }

    [Test]
    public void Load_LessonMissingMarkdown_Throws()
    {
        File.Delete(Path.Combine(_temp, "soft-skills", "first-lesson.md"));

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.FilePath, Does.EndWith("first-lesson.md"));
    }

    [Test]
    public void Load_LessonUnknownRelatedTopic_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "soft-skills", "lessons.json"),
            """[ { "id": "first-lesson", "title": "t", "summary": "s", "minutes": 1, "order": 1, "relatedTopicIds": ["nope"] } ]""");

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.Reason, Does.Contain("unknown topic"));
    }

    [Test]
    public void Load_DuplicateLessonId_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "soft-skills", "lessons.json"),
            """
            [ { "id": "first-lesson", "title": "t", "summary": "s", "minutes": 1, "order": 1, "relatedTopicIds": [] },
              { "id": "first-lesson", "title": "t", "summary": "s", "minutes": 1, "order": 2, "relatedTopicIds": [] } ]
            """);

        var ex = Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

        Assert.That(ex.Reason, Does.Contain("duplicate id"));
    }

    // ---- tracks (fields) ----

    private const string SoftwareTrack =
        """{ "id": "software", "name": "Software", "icon": "code-2", "accent": "violet", "description": "d", "features": ["codeJudge"], "status": "ready" }""";

    private const string MechanicalTrack =
        """{ "id": "mechanical", "name": "Mechanical", "icon": "cog", "accent": "orange", "description": "d", "features": [], "status": "coming-soon" }""";

    private void WriteTracks(params string[] tracks) =>
        File.WriteAllText(Path.Combine(_temp, "tracks.json"), "[" + string.Join(",", tracks) + "]");

    private ContentValidationException LoadFails() =>
        Assert.Throws<ContentValidationException>(() => ContentLoader.Load(_temp))!;

    [Test]
    public void Load_ValidFixture_ExposesTracksInOrder()
    {
        var catalog = ContentLoader.Load(Fixture);

        Assert.That(catalog.Tracks.Select(t => t.Id), Is.EqualTo(new[] { "software", "mechanical" }));
        var software = catalog.FindTrack("SOFTWARE")!;
        Assert.That(software.Status, Is.EqualTo(TrackStatus.Ready));
        Assert.That(software.Features, Is.EqualTo(new[] { "codeJudge", "ilExplorer" }));
        Assert.That(software.Accent, Is.EqualTo("violet"));
        Assert.That(catalog.FindTrack("mechanical")!.Status, Is.EqualTo(TrackStatus.ComingSoon));
        Assert.That(catalog.FindTrack("core"), Is.Null);
        Assert.That(catalog.FindSection("dotnet")!.Track, Is.EqualTo("software"));
        Assert.That(catalog.FindSection("cloud-devops")!.Track, Is.EqualTo("core"));
    }

    [Test]
    public void SectionIdsFor_IsTheTrackPlusCore()
    {
        var catalog = ContentLoader.Load(Fixture);

        Assert.That(catalog.SectionIdsFor("software"), Is.EquivalentTo(new[] { "dotnet", "cloud-devops" }));
        Assert.That(catalog.SectionIdsFor("Mechanical"), Is.EquivalentTo(new[] { "cloud-devops" }));
        Assert.That(catalog.SectionIdsFor("software").Contains("DOTNET"), Is.True, "case-insensitive");
    }

    [Test]
    public void Load_MissingTracksFile_Throws()
    {
        File.Delete(Path.Combine(_temp, "tracks.json"));

        Assert.That(LoadFails().FilePath, Does.EndWith("tracks.json"));
    }

    [Test]
    public void Load_SectionMissingTrack_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "sections.json"), """
            [
              { "id": "dotnet", "name": "A", "icon": "code-2", "description": "d", "track": "software" },
              { "id": "cloud-devops", "name": "B", "icon": "cloud", "description": "d" }
            ]
            """);

        var ex = LoadFails();

        Assert.That(ex.FilePath, Does.EndWith("sections.json"));
        Assert.That(ex.Reason, Does.Contain("cloud-devops").And.Contain("missing track"));
    }

    [Test]
    public void Load_SectionUnknownTrack_Throws()
    {
        File.WriteAllText(Path.Combine(_temp, "sections.json"), """
            [
              { "id": "dotnet", "name": "A", "icon": "code-2", "description": "d", "track": "software" },
              { "id": "cloud-devops", "name": "B", "icon": "cloud", "description": "d", "track": "chemistry" }
            ]
            """);

        var ex = LoadFails();

        Assert.That(ex.FilePath, Does.EndWith("sections.json"));
        Assert.That(ex.Reason, Does.Contain("unknown track 'chemistry'"));
    }

    [Test]
    public void Load_TrackUnknownFeature_Throws()
    {
        WriteTracks(SoftwareTrack.Replace("\"codeJudge\"", "\"codeJudge\", \"teleport\""), MechanicalTrack);

        var ex = LoadFails();

        Assert.That(ex.FilePath, Does.EndWith("tracks.json"));
        Assert.That(ex.Reason, Does.Contain("unknown feature 'teleport'"));
    }

    [Test]
    public void Load_NoReadyTrack_Throws()
    {
        WriteTracks(SoftwareTrack.Replace("\"ready\"", "\"coming-soon\""), MechanicalTrack);

        Assert.That(LoadFails().Reason, Does.Contain("at least one track must be ready"));
    }

    [Test]
    public void Load_TwoReadyTracks_LoadsBoth()
    {
        WriteTracks(SoftwareTrack, MechanicalTrack.Replace("\"coming-soon\"", "\"ready\""));

        var catalog = ContentLoader.Load(_temp);

        Assert.That(catalog.Tracks.Where(t => t.Status == TrackStatus.Ready).Select(t => t.Id),
            Is.EqualTo(new[] { "software", "mechanical" }));
        Assert.That(catalog.FindTrack("mechanical")!.Features, Is.Empty);
        Assert.That(catalog.SectionIdsFor("mechanical"), Is.EquivalentTo(new[] { "cloud-devops" }));
    }

    [Test]
    public void Load_DuplicateTrackId_Throws()
    {
        WriteTracks(SoftwareTrack, MechanicalTrack.Replace("\"mechanical\"", "\"Software\""));

        Assert.That(LoadFails().Reason, Does.Contain("duplicate id"));
    }

    [Test]
    public void Load_ReservedCoreTrackId_Throws()
    {
        WriteTracks(SoftwareTrack, MechanicalTrack.Replace("\"mechanical\"", "\"core\""));

        Assert.That(LoadFails().Reason, Does.Contain("reserved"));
    }

    [TestCase("\"status\": \"ready\"", "\"status\": \"done\"", "unknown status 'done'")]
    [TestCase(", \"status\": \"ready\"", "", "missing status")]
    [TestCase("\"accent\": \"violet\"", "\"accent\": \"\"", "missing accent")]
    [TestCase("\"icon\": \"code-2\"", "\"icon\": \"\"", "missing icon")]
    [TestCase("\"description\": \"d\"", "\"description\": \" \"", "missing description")]
    [TestCase("\"name\": \"Software\"", "\"name\": \"\"", "missing name")]
    public void Load_TrackMissingOrInvalidField_Throws(string from, string to, string reason)
    {
        WriteTracks(SoftwareTrack.Replace(from, to), MechanicalTrack);

        var ex = LoadFails();

        Assert.That(ex.FilePath, Does.EndWith("tracks.json"));
        Assert.That(ex.Reason, Does.Contain(reason));
    }
}
