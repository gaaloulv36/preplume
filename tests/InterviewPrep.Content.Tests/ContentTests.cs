using InterviewPrep.Compilation;
using InterviewPrep.Core.Content;
using InterviewPrep.Core.Execution;
using InterviewPrep.Core.Matching;
using InterviewPrep.Infrastructure.Content;
using InterviewPrep.Runner;

namespace InterviewPrep.Content.Tests;

/// <summary>Validates the real content/ tree that ships with the app.</summary>
public class ContentTests
{
    private static readonly Lazy<string> Root = new(FindContentRoot);
    private static readonly Lazy<ContentCatalog> Catalog = new(() => ContentLoader.Load(Root.Value));

    private static string FindContentRoot()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            if (File.Exists(Path.Combine(dir.FullName, "InterviewPrep.slnx")))
                return Path.Combine(dir.FullName, "content");
        }
        throw new InvalidOperationException("Could not locate InterviewPrep.slnx above " + AppContext.BaseDirectory);
    }

    public static IEnumerable<TestCaseData> Problems() =>
        Catalog.Value.Problems.Select(p => new TestCaseData(p).SetArgDisplayNames($"{p.Section}/{p.Id}"));

    public static IEnumerable<TestCaseData> CvTopics() =>
        Catalog.Value.Topics.Where(t => t.ProfileWeight >= 1).Select(t => new TestCaseData(t).SetArgDisplayNames(t.Id));

    [Test]
    public void Ranks_AreExactlyTheSpecLadder()
    {
        (string Id, string Name, string Title, int Min, string Icon)[] spec =
        [
            ("mortal", "Mortal", "Every legend starts here", 0, "user"),
            ("hero", "Hero", "Called to the quest", 150, "shield"),
            ("demigod", "Demigod", "Blood of the gods", 400, "swords"),
            ("hermes", "Hermes", "Messenger of swift minds", 800, "feather"),
            ("hephaestus", "Hephaestus", "Forger of solutions", 1400, "hammer"),
            ("apollo", "Apollo", "Bringer of clarity", 2200, "sun"),
            ("artemis", "Artemis", "Hunter of patterns", 3300, "crosshair"),
            ("poseidon", "Poseidon", "Master of the depths", 4700, "waves"),
            ("athena", "Athena", "Goddess of wisdom", 6500, "brain"),
            ("zeus", "Zeus", "King of Olympus", 9000, "zap"),
        ];
        var ranks = Catalog.Value.Ranks;
        Assert.That(ranks, Has.Count.EqualTo(spec.Length));
        for (var i = 0; i < spec.Length; i++)
        {
            Assert.That(ranks[i].Id, Is.EqualTo(spec[i].Id));
            Assert.That(ranks[i].Name, Is.EqualTo(spec[i].Name));
            Assert.That(ranks[i].Title, Is.EqualTo(spec[i].Title));
            Assert.That(ranks[i].MinXp, Is.EqualTo(spec[i].Min));
            Assert.That(ranks[i].Icon, Is.EqualTo(spec[i].Icon));
            Assert.That(ranks[i].Lore, Is.Not.Empty);
        }
    }

    [Test]
    public void Lessons_AtLeast12()
    {
        Assert.That(Catalog.Value.Lessons.Count, Is.GreaterThanOrEqualTo(12));
    }

    [Test]
    public void Content_LoadsWithoutErrors()
    {
        Assert.DoesNotThrow(() => ContentLoader.Load(Root.Value));
    }

    private static readonly Dictionary<string, string[]> SectionMapping = new()
    {
        ["dotnet"] = ["csharp-language", "dotnet-runtime-internals", "async-concurrency"],
        ["backend"] = ["python-fastapi", "signalr", "testing-nunit"],
        ["api"] = ["aspnet-core-webapi", "rest-odata", "graphql", "grpc"],
        ["database"] = ["sql-databases", "ef-core", "redis", "nosql-cosmos"],
        ["architecture"] = ["solid-design-patterns", "clean-architecture-ddd", "plugin-event-architecture",
            "microservices-messaging", "kafka", "rabbitmq"],
        ["system-design"] = ["system-design-fundamentals", "system-design-cases"],
        ["web"] = ["angular-typescript", "blazor", "react"],
        ["ai"] = ["ai-llm-engineering"],
        ["cloud-devops"] = ["docker-cicd", "observability", "azure-cloud", "aws", "kubernetes", "terraform"],
        ["domain"] = ["erp-wms-aps-domain", "optimization-algorithms"],
        ["soft"] = ["behavioral", "product-management"],
        ["mech-mechanics"] = ["mech-strength-of-materials"],
        ["mech-thermal"] = ["mech-thermo-heat"],
        ["mech-fluids"] = ["mech-fluids-hydraulics"],
        ["mech-design"] = ["mech-machine-design"],
        ["mech-manufacturing"] = ["mech-manufacturing-quality"],
        ["mech-cad"] = ["mech-cad-gdt-fea"],
        ["elec-circuits"] = ["elec-circuits-electronics"],
        ["elec-power"] = ["elec-power-systems"],
        ["elec-machines"] = ["elec-machines-drives"],
        ["elec-automation"] = ["elec-automation-control"],
        ["elec-embedded"] = ["elec-embedded-signals"],
        ["elec-safety"] = ["elec-safety-installation"],
        ["mkt-strategy"] = ["mkt-strategy-brand"],
        ["mkt-digital"] = ["mkt-digital-channels"],
        ["mkt-analytics"] = ["mkt-analytics-metrics"],
        ["mkt-content"] = ["mkt-content-social"],
        ["mkt-growth"] = ["mkt-product-growth"],
        ["mkt-cases"] = ["mkt-cases-budget"],
    };

    private static readonly string[] MechanicalSections =
        ["mech-mechanics", "mech-thermal", "mech-fluids", "mech-design", "mech-manufacturing", "mech-cad"];

    private static readonly string[] ElectricalSections =
        ["elec-circuits", "elec-power", "elec-machines", "elec-automation", "elec-embedded", "elec-safety"];

    private static readonly string[] MarketingSections =
        ["mkt-strategy", "mkt-digital", "mkt-analytics", "mkt-content", "mkt-growth", "mkt-cases"];

    [Test]
    public void Sections_MatchSpecMapping()
    {
        var catalog = Catalog.Value;

        Assert.That(catalog.Sections.Select(s => s.Id), Is.EqualTo(SectionMapping.Keys));
        Assert.That(catalog.Topics, Has.Count.EqualTo(SectionMapping.Values.Sum(v => v.Length)));
        foreach (var (section, topicIds) in SectionMapping)
        {
            Assert.That(catalog.TopicsInSection(section).Select(t => t.Id), Is.EquivalentTo(topicIds), section);
        }
    }

    [Test]
    public void EverySection_HasAtLeastOneTopic()
    {
        foreach (var section in Catalog.Value.Sections)
            Assert.That(Catalog.Value.TopicsInSection(section.Id), Is.Not.Empty, section.Id);
    }

    /// <summary>
    /// A field that is still coming soon may add its topics before their cards (content lands in parts).
    /// Such a topic is exempt from card minimums only while it has no cards at all; ready fields never are.
    /// </summary>
    private static bool IsUnwrittenComingSoonTopic(ContentCatalog catalog, Topic topic)
    {
        var track = catalog.FindSection(topic.SectionId)!.Track;
        return catalog.Tracks.Any(t => t.Id == track && t.Status == TrackStatus.ComingSoon)
            && !catalog.Cards.Any(c => c.TopicId == topic.Id);
    }

    private static bool BehavioralFileExists() =>
        File.Exists(Path.Combine(Root.Value, "cards", "behavioral.json"));

    [TestCaseSource(nameof(CvTopics))]
    public void EveryCvTopic_HasAtLeast6Cards(Topic topic)
    {
        // behavioral.json is private and optional: exempt that topic when the file is absent.
        if (topic.Id == "behavioral" && !BehavioralFileExists())
            Assert.Ignore("content/cards/behavioral.json is not present (private, local-only).");
        if (IsUnwrittenComingSoonTopic(Catalog.Value, topic))
            Assert.Ignore($"topic '{topic.Id}' is in a coming-soon field and has no cards yet.");
        var count = Catalog.Value.Cards.Count(c => c.TopicId == topic.Id);
        Assert.That(count, Is.GreaterThanOrEqualTo(6), $"topic '{topic.Id}' has {count} cards");
    }

    [TestCase("mech-strength-of-materials")]
    [TestCase("mech-thermo-heat")]
    [TestCase("mech-fluids-hydraulics")]
    public void MechanicalPart1_HasAtLeast10CardsPerTopic(string topicId)
    {
        var count = Catalog.Value.Cards.Count(c => c.TopicId == topicId);
        Assert.That(count, Is.GreaterThanOrEqualTo(10), $"topic '{topicId}' has {count} cards");
    }

    [TestCase("mech-machine-design")]
    [TestCase("mech-manufacturing-quality")]
    [TestCase("mech-cad-gdt-fea")]
    public void MechanicalPart2_HasAtLeast10CardsPerTopic(string topicId)
    {
        var count = Catalog.Value.Cards.Count(c => c.TopicId == topicId);
        Assert.That(count, Is.GreaterThanOrEqualTo(10), $"topic '{topicId}' has {count} cards");
    }

    [TestCase("elec-circuits-electronics")]
    [TestCase("elec-power-systems")]
    [TestCase("elec-machines-drives")]
    public void ElectricalPart1_HasAtLeast10CardsPerTopic(string topicId)
    {
        var count = Catalog.Value.Cards.Count(c => c.TopicId == topicId);
        Assert.That(count, Is.GreaterThanOrEqualTo(10), $"topic '{topicId}' has {count} cards");
    }

    [TestCase("elec-automation-control")]
    [TestCase("elec-embedded-signals")]
    [TestCase("elec-safety-installation")]
    public void ElectricalPart2_HasAtLeast10CardsPerTopic(string topicId)
    {
        var count = Catalog.Value.Cards.Count(c => c.TopicId == topicId);
        Assert.That(count, Is.GreaterThanOrEqualTo(10), $"topic '{topicId}' has {count} cards");
    }

    [TestCase("mkt-strategy-brand")]
    [TestCase("mkt-digital-channels")]
    [TestCase("mkt-analytics-metrics")]
    public void MarketingPart1_HasAtLeast10CardsPerTopic(string topicId)
    {
        var count = Catalog.Value.Cards.Count(c => c.TopicId == topicId);
        Assert.That(count, Is.GreaterThanOrEqualTo(10), $"topic '{topicId}' has {count} cards");
    }

    [TestCase("mkt-content-social")]
    [TestCase("mkt-product-growth")]
    [TestCase("mkt-cases-budget")]
    public void MarketingPart2_HasAtLeast10CardsPerTopic(string topicId)
    {
        var count = Catalog.Value.Cards.Count(c => c.TopicId == topicId);
        Assert.That(count, Is.GreaterThanOrEqualTo(10), $"topic '{topicId}' has {count} cards");
    }

    [Test]
    public void MarketingCases_FollowOutline()
    {
        string[] outline = ["Clarify", "Diagnose or size", "Plan", "Budget", "Measure", "Risks"];
        var cases = Catalog.Value.Cards.Where(c => c.TopicId == "mkt-cases-budget").ToList();

        Assert.That(cases, Is.Not.Empty);
        foreach (var card in cases)
        {
            // Headings are bold lines of their own; nothing else may be, so the outline is exact.
            var headings = card.AnswerMarkdown.Split('\n').Select(l => l.Trim())
                .Where(l => l.Length > 4 && l.StartsWith("**") && l.EndsWith("**"))
                .Select(l => l[2..^2]);
            Assert.That(headings, Is.EqualTo(outline), card.Id);
        }
    }

    [Test]
    public void Marketing_IsReady_WithNoFeatures_AndCardsInEverySection()
    {
        var catalog = Catalog.Value;
        var marketing = catalog.FindTrack("marketing")!;
        Assert.That(marketing.Status, Is.EqualTo(TrackStatus.Ready));
        Assert.That(marketing.Features, Is.Empty, "no code judge or IL explorer");
        foreach (var section in MarketingSections)
        {
            var topics = catalog.TopicsInSection(section).Select(t => t.Id).ToHashSet();
            Assert.That(catalog.Cards.Count(c => topics.Contains(c.TopicId)), Is.GreaterThanOrEqualTo(10), section);
        }
    }

    [Test]
    public void Electrical_IsReady_WithNoFeatures_AndCardsInEverySection()
    {
        var catalog = Catalog.Value;
        var electrical = catalog.FindTrack("electrical")!;
        Assert.That(electrical.Status, Is.EqualTo(TrackStatus.Ready));
        Assert.That(electrical.Features, Is.Empty, "no code judge or IL explorer");
        foreach (var section in ElectricalSections)
        {
            var topics = catalog.TopicsInSection(section).Select(t => t.Id).ToHashSet();
            Assert.That(catalog.Cards.Count(c => topics.Contains(c.TopicId)), Is.GreaterThanOrEqualTo(10), section);
        }
    }

    [Test]
    public void Mechanical_IsReady_WithNoFeatures_AndCardsInEverySection()
    {
        var catalog = Catalog.Value;
        var mechanical = catalog.FindTrack("mechanical")!;
        Assert.That(mechanical.Status, Is.EqualTo(TrackStatus.Ready));
        Assert.That(mechanical.Features, Is.Empty, "no code judge or IL explorer");
        foreach (var section in MechanicalSections)
        {
            var topics = catalog.TopicsInSection(section).Select(t => t.Id).ToHashSet();
            Assert.That(catalog.Cards.Count(c => topics.Contains(c.TopicId)), Is.GreaterThanOrEqualTo(10), section);
        }
    }

    [Test]
    public void TotalCards_AtLeast130()
    {
        Assert.That(Catalog.Value.Cards, Has.Count.GreaterThanOrEqualTo(130));
    }

    [Test]
    public void EveryCard_HasADefinedLevel()
    {
        foreach (var card in Catalog.Value.Cards)
            Assert.That(Enum.IsDefined(card.Level), Is.True, card.Id);
    }

    [Test]
    public void OlympianShare_IsBetween10And15Percent()
    {
        var cards = Catalog.Value.Cards;
        var share = (double)cards.Count(c => c.Level == CardLevel.Olympian) / cards.Count;
        Assert.That(share, Is.InRange(0.10, 0.15), $"olympian share {share:P1} of {cards.Count} cards");
    }

    [Test]
    public void OlympianShare_IsBetween10And15Percent_WithoutBehavioral()
    {
        var cards = Catalog.Value.Cards.Where(c => c.TopicId != "behavioral").ToList();
        var share = (double)cards.Count(c => c.Level == CardLevel.Olympian) / cards.Count;
        Assert.That(share, Is.InRange(0.10, 0.15), $"olympian share {share:P1} of {cards.Count} public cards");
    }

    [Test]
    public void EveryLevel_IsUsed_AndBehavioralIsNeverOlympian()
    {
        var cards = Catalog.Value.Cards;
        foreach (var level in Enum.GetValues<CardLevel>())
            Assert.That(cards.Count(c => c.Level == level), Is.GreaterThan(0), level.ToString());
        Assert.That(cards.Where(c => c.Kind == CardKind.Behavioral).Select(c => c.Level), Has.None.EqualTo(CardLevel.Olympian));
    }

    public static IEnumerable<TestCaseData> AllCards() =>
        Catalog.Value.Cards.Select(c => new TestCaseData(c).SetArgDisplayNames(c.Id));

    [TestCaseSource(nameof(AllCards))]
    public void EveryCard_HasSpokenShortAnswer_10to80Words_AtMost3Sentences(QuestionCard card)
    {
        var text = card.ShortAnswer.Trim();
        var words = text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;
        Assert.That(text.Length, Is.InRange(1, 400), "shortAnswer length");
        Assert.That(words, Is.InRange(10, 80), "shortAnswer word count");
        Assert.That(CountSentences(text), Is.InRange(1, 3), "shortAnswer sentence count");
    }

    // Mirrors countSentences in scripts/check-short-answers.mjs: a sentence ends at . or ! followed by
    // whitespace or the end; abbreviations (e.g., i.e., vs. ...) are ignored; decimals and versions never
    // match because no whitespace follows the dot; ? ends a sentence only before a capital, digit or "[".
    private static readonly System.Text.RegularExpressions.Regex Abbreviations =
        new(@"\b(e\.g|i\.e|vs|etc|cf|approx)\.", System.Text.RegularExpressions.RegexOptions.IgnoreCase);

    private static readonly System.Text.RegularExpressions.Regex SentenceEnd =
        new(@"[.!](?=\s|$)|\?(?=\s+[A-Z0-9\[]|\s*$)");

    internal static int CountSentences(string text)
    {
        var masked = Abbreviations.Replace(text.Trim(), m => m.Value.Replace(".", ""));
        return SentenceEnd.Split(masked).Count(p => !string.IsNullOrWhiteSpace(p));
    }

    [TestCase("One. Two. Three.", 3)]
    [TestCase("Use it, e.g. for caching, i.e. reads. Then stop.", 2)]
    [TestCase("Runs on .NET 4.7.2 and 3.5 versions. Done!", 2)]
    [TestCase("What is string? means nullable. Is it? Yes.", 3)]
    [TestCase("One. Two. Three. Four.", 4)]
    public void CountSentences_MatchesCheckerRules(string text, int expected)
    {
        Assert.That(CountSentences(text), Is.EqualTo(expected));
    }

    [Test]
    public void Behavioral_AtLeast15()
    {
        Assume.That(BehavioralFileExists(), "content/cards/behavioral.json is private and optional.");
        Assert.That(Catalog.Value.Cards.Count(c => c.Kind == CardKind.Behavioral), Is.GreaterThanOrEqualTo(15));
    }

    [Test]
    public void ContentWithoutBehavioralFile_StillValid()
    {
        var temp = Path.Combine(Path.GetTempPath(), "preplume-content-" + Guid.NewGuid().ToString("N"));
        try
        {
            CopyDirectory(Root.Value, temp);
            File.Delete(Path.Combine(temp, "cards", "behavioral.json"));

            var catalog = ContentLoader.Load(temp);

            Assert.Multiple(() =>
            {
                Assert.That(catalog.Cards.Count(c => c.Kind == CardKind.Behavioral), Is.Zero);
                Assert.That(catalog.Cards, Has.Count.GreaterThanOrEqualTo(130));
                foreach (var topic in catalog.Topics.Where(t => t.ProfileWeight >= 1 && t.Id != "behavioral"
                             && !IsUnwrittenComingSoonTopic(catalog, t)))
                {
                    var count = catalog.Cards.Count(c => c.TopicId == topic.Id);
                    Assert.That(count, Is.GreaterThanOrEqualTo(6), $"topic '{topic.Id}' has {count} cards");
                }
            });
        }
        finally
        {
            if (Directory.Exists(temp)) Directory.Delete(temp, recursive: true);
        }
    }

    private static void CopyDirectory(string source, string target)
    {
        Directory.CreateDirectory(target);
        foreach (var file in Directory.GetFiles(source))
            File.Copy(file, Path.Combine(target, Path.GetFileName(file)));
        foreach (var dir in Directory.GetDirectories(source))
            CopyDirectory(dir, Path.Combine(target, Path.GetFileName(dir)));
    }

    [Test]
    public void Algorithms_AtLeast25()
    {
        Assert.That(Catalog.Value.Problems.Count(p => p.Section == "algorithms"), Is.GreaterThanOrEqualTo(25));
    }

    [Test]
    public void DotnetInternals_AtLeast15()
    {
        Assert.That(Catalog.Value.Problems.Count(p => p.Section == "dotnet-internals"), Is.GreaterThanOrEqualTo(15));
    }

    [TestCaseSource(nameof(Problems))]
    public void EachProblem_HasAtLeast3VisibleAnd2HiddenTests(CodingProblem problem)
    {
        Assert.Multiple(() =>
        {
            Assert.That(problem.Tests.Count(t => !t.Hidden), Is.GreaterThanOrEqualTo(3), "visible tests");
            Assert.That(problem.Tests.Count(t => t.Hidden), Is.GreaterThanOrEqualTo(2), "hidden tests");
        });
    }

    [TestCaseSource(nameof(Problems))]
    public void EachProblem_ReferenceSolutionPassesAllTests(CodingProblem problem)
    {
        var result = Judge.Run(new RunRequest(problem.ReferenceSolution, problem.MethodName, problem.Tests,
            problem.OrderInsensitive));

        var detail = string.Join("; ",
            result.Diagnostics.Select(d => $"{d.Line}:{d.Column} {d.Message}")
                .Concat(result.Tests.Where(t => !t.Passed)
                    .Select(t => $"{t.Name}: expected {t.ExpectedJson}, got {t.ActualJson} {t.Error}")));
        Assert.That(result.Status, Is.EqualTo(RunStatus.Passed), detail);
    }

    [TestCaseSource(nameof(Problems))]
    public void EachProblem_StarterCodeCompiles(CodingProblem problem)
    {
        var output = CSharpCompiler.Compile(problem.StarterCode, optimize: false);

        Assert.That(output.Diagnostics.Select(d => $"{d.Line}:{d.Column} {d.Message}"), Is.Empty);
    }

    [Test]
    public void JobMatcher_SampleDotNetJobAd_FindsCoreTopics()
    {
        const string ad = """
            Senior .NET Developer (m/f/d)
            You will design and build backend services in C# on .NET 9 using ASP.NET Core Web API and Entity Framework Core.
            Our data lives in SQL Server and PostgreSQL; you write efficient T-SQL and tune queries.
            Nice to have: Docker, GitLab CI/CD, Azure, Kubernetes, RabbitMQ, Angular and experience with LLM / RAG.
            We value unit testing (NUnit/xUnit), clean architecture and DDD.
            """;

        var match = new JobMatcher(Catalog.Value.Topics).Match(ad);
        var strengths = match.Strengths.Select(s => s.TopicId).ToList();
        var gaps = match.Gaps.Select(s => s.TopicId).ToList();

        Assert.Multiple(() =>
        {
            Assert.That(strengths, Is.SupersetOf(new[] { "csharp-language", "aspnet-core-webapi", "sql-databases" }));
            Assert.That(strengths, Is.SupersetOf(new[]
            {
                "ef-core", "docker-cicd", "azure-cloud", "angular-typescript", "ai-llm-engineering",
                "testing-nunit", "clean-architecture-ddd",
            }));
            Assert.That(gaps, Is.SupersetOf(new[] { "kubernetes", "rabbitmq" }));
        });
    }

    [Test]
    public void SystemDesignCases_AtLeast26()
    {
        Assert.That(Catalog.Value.Cards.Count(c => c.TopicId == "system-design-cases"), Is.GreaterThanOrEqualTo(26));
    }

    [Test]
    public void SystemDesignFundamentals_AtLeast22()
    {
        Assert.That(Catalog.Value.Cards.Count(c => c.TopicId == "system-design-fundamentals"), Is.GreaterThanOrEqualTo(22));
    }

    [Test]
    public void CardIds_AreUnique()
    {
        var duplicates = Catalog.Value.Cards.GroupBy(c => c.Id).Where(g => g.Count() > 1).Select(g => g.Key).ToList();
        Assert.That(duplicates, Is.Empty, "duplicate card ids");
    }

    private static readonly string[] CaseOutline =
    [
        "### Requirements", "### Estimates", "### API & data model", "### High-level design", "### Deep dive", "### Wrap-up",
    ];

    // Full design prompts use "### " section headings (the outline); focused deep dives use none.
    private static bool IsFullDesign(QuestionCard c) =>
        c.AnswerMarkdown.Split('\n').Any(l => l.TrimStart().StartsWith("### ", StringComparison.Ordinal));

    public static IEnumerable<TestCaseData> CaseCards() =>
        Catalog.Value.Cards.Where(c => c.TopicId == "system-design-cases" && IsFullDesign(c))
            .Select(c => new TestCaseData(c).SetArgDisplayNames(c.Id));

    public static IEnumerable<TestCaseData> FocusedSystemDesignCards() =>
        Catalog.Value.Cards
            .Where(c => c.TopicId == "system-design-fundamentals" || (c.TopicId == "system-design-cases" && !IsFullDesign(c)))
            .Select(c => new TestCaseData(c).SetArgDisplayNames(c.Id));

    [TestCaseSource(nameof(FocusedSystemDesignCards))]
    public void FocusedSystemDesignCards_Are120To300Words(QuestionCard card)
    {
        var words = card.AnswerMarkdown.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;
        Assert.That(words, Is.InRange(120, 300), "focused answer word count");
    }

    [Test]
    public void SystemDesignCases_HaveAtLeast12DeepDives()
    {
        Assert.That(Catalog.Value.Cards.Count(c => c.TopicId == "system-design-cases" && !IsFullDesign(c)), Is.GreaterThanOrEqualTo(12));
    }

    [TestCaseSource(nameof(CaseCards))]
    public void CaseCards_FollowOutline(QuestionCard card)
    {
        Assert.That(card.Id, Does.Match(@"^sdc-\d{2,}$"), "case card id");
        var lines = card.AnswerMarkdown.Split('\n').Select(l => l.Trim()).ToList();
        var last = -1;
        foreach (var heading in CaseOutline)
        {
            var index = lines.FindIndex(l => string.Equals(l, heading, StringComparison.OrdinalIgnoreCase));
            Assert.That(index, Is.GreaterThan(last), $"heading '{heading}' missing or out of order");
            last = index;
        }
        var words = card.AnswerMarkdown.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;
        Assert.That(words, Is.InRange(250, 500), "case answer word count");
    }

    [Test]
    public void SystemDesignCases_ExistAtLeastOnce_InCatalog()
    {
        // Guards against CaseCards_FollowOutline passing vacuously on an empty source.
        Assert.That(CaseCards().Count(), Is.GreaterThanOrEqualTo(11));
    }

    [Test]
    public void JobMatcher_SystemDesignAd_FindsSystemDesign()
    {
        const string ad = """
            Senior Backend Engineer
            You will own the system design of high-traffic services: scalability, high availability,
            load balancing, sharding and caching for large-scale systems.
            """;

        var match = new JobMatcher(Catalog.Value.Topics).Match(ad);

        Assert.That(match.Strengths.Select(s => s.TopicId), Does.Contain("system-design-fundamentals"));
    }

    [TestCase("Experience with system design is a plus.")]
    [TestCase("You have built distributed systems before.")]
    [TestCase("You care about scalability.")]
    public void JobMatcher_SingleSystemDesignSynonym_FindsSystemDesign(string ad)
    {
        var match = new JobMatcher(Catalog.Value.Topics).Match(ad);

        Assert.That(match.Strengths.Select(s => s.TopicId), Does.Contain("system-design-fundamentals"));
    }

    private static IReadOnlySet<string> TopicIdsFor(string track)
    {
        var sections = Catalog.Value.SectionIdsFor(track);
        return Catalog.Value.Topics.Where(t => sections.Contains(t.SectionId)).Select(t => t.Id).ToHashSet();
    }

    [Test]
    public void JobMatcher_MechanicalAd_ScopedToMechanical_FindsMechanicalTopics()
    {
        const string ad = """
            Mechanical Design Engineer - Industrial Machinery
            You will design machine assemblies in SolidWorks and release engineering drawings with GD&T to ASME Y14.5,
            including tolerance stack-ups. You will run FEA in ANSYS to verify brackets and frames, select bearings
            and size bolted joints, and specify heat treatment. You will work with our CNC machining and welding
            suppliers on DFM, lead PFMEA reviews and use SPC data to improve Cpk. Experience with hydraulic systems,
            pump selection and thermodynamics for cooling is a plus. A degree in mechanical engineering is required.
            """;

        var scope = TopicIdsFor("mechanical");
        var matcher = new JobMatcher(Catalog.Value.Topics);
        var scopedMatch = matcher.Match(ad, scope);
        var scoped = scopedMatch.Strengths.Concat(scopedMatch.Gaps).Select(h => h.TopicId).ToList();

        var mechHits = scoped.Where(id => id.StartsWith("mech-")).ToList();
        Assert.That(mechHits, Has.Count.GreaterThanOrEqualTo(4), string.Join(", ", mechHits));
        Assert.That(mechHits, Is.SupersetOf(new[] { "mech-cad-gdt-fea", "mech-manufacturing-quality", "mech-machine-design" }));
        Assert.That(scoped, Is.SubsetOf(scope), "every scored topic is in the mechanical field or core");

        // Unscoped, the same ad also hits software topics; the scope is what removes them.
        var unscoped = matcher.Match(ad + " Python scripting for test automation is a plus.");
        var softwareHits = unscoped.Strengths.Concat(unscoped.Gaps).Select(h => h.TopicId).Where(id => !scope.Contains(id)).ToList();
        Assert.That(softwareHits, Is.Not.Empty, "the unscoped ad should hit at least one software topic");
        var scopedWithPython = matcher.Match(ad + " Python scripting for test automation is a plus.", scope);
        Assert.That(scopedWithPython.Strengths.Concat(scopedWithPython.Gaps).Select(h => h.TopicId).Intersect(softwareHits),
            Is.Empty, "the mechanical scope drops the software topics the unscoped match found");
    }

    [TestCase("Lean Six Sigma Green Belt preferred.")]
    [TestCase("Six Sigma Black Belt certification is a plus.")]
    [TestCase("Experience with 5S methodology on the shop floor.")]
    public void JobMatcher_ManufacturingQualityPhrases_HitManufacturing(string ad)
    {
        var match = new JobMatcher(Catalog.Value.Topics).Match(ad);

        Assert.That(match.Strengths.Select(h => h.TopicId), Does.Contain("mech-manufacturing-quality"));
    }

    [Test]
    public void JobMatcher_SoftwareAdWithLeanAndTimingWords_DoesNotHitManufacturing()
    {
        const string ad = """
            Site Reliability Engineer
            Keep API responses under 5s at the 99th percentile, run blameless postmortems with 5 whys,
            and help us grow a kaizen culture with continuous delivery and six sigma thinking.
            """;

        var match = new JobMatcher(Catalog.Value.Topics).Match(ad);

        Assert.That(match.Strengths.Concat(match.Gaps).Select(h => h.TopicId), Does.Not.Contain("mech-manufacturing-quality"));
    }

    [Test]
    public void JobMatcher_SoftwareAdWithCanEthernetSpiAndEmbedded_HitsNoElectricalTopic()
    {
        const string ad = """
            Senior Site Reliability Engineer - Data Platform
            You can own our Kubernetes clusters and can debug Ethernet and TCP/IP issues across data centres.
            Our SPI-free ingestion pipeline feeds embedded analytics dashboards; experience with embedded BI tools,
            Grafana and Prometheus is a plus. You will build CI/CD with Docker, keep the power to roll back any deploy,
            and design circuit breakers and retries for our microservices.
            A degree in Computer Science or Electrical Engineering is welcome.
            We react quickly to incidents and drive reliability across systems.
            """;

        var match = new JobMatcher(Catalog.Value.Topics).Match(ad);
        var hits = match.Strengths.Concat(match.Gaps).Select(h => h.TopicId).ToList();

        Assert.That(hits, Is.Not.Empty, "the ad should still hit software topics");
        Assert.That(hits.Where(id => id.StartsWith("elec-")), Is.Empty, string.Join(", ", hits));
    }

    [Test]
    public void JobMatcher_SoftwareAd_ScopedToSoftware_IsUnchangedByElectricalTopics()
    {
        const string ad = """
            Backend developer with C#, ASP.NET Core, SQL Server and Docker. Firmware experience in embedded C
            and CAN bus is a plus. Kubernetes and Azure knowledge helps.
            """;

        var matcher = new JobMatcher(Catalog.Value.Topics);
        var scoped = matcher.Match(ad, TopicIdsFor("software"));
        var withoutElectrical = new JobMatcher(Catalog.Value.Topics.Where(t => !t.Id.StartsWith("elec-")).ToList())
            .Match(ad, TopicIdsFor("software"));

        Assert.That(scoped.Strengths.Concat(scoped.Gaps).Select(h => h.TopicId),
            Is.EqualTo(withoutElectrical.Strengths.Concat(withoutElectrical.Gaps).Select(h => h.TopicId)));
        Assert.That(scoped.Strengths.Concat(scoped.Gaps).Select(h => h.TopicId).Where(id => id.StartsWith("elec-")), Is.Empty);

        // Unscoped, the firmware phrases do hit Embedded & Signals, so the scope is what keeps it out.
        var unscoped = matcher.Match(ad);
        Assert.That(unscoped.Strengths.Concat(unscoped.Gaps).Select(h => h.TopicId), Does.Contain("elec-embedded-signals"));
    }

    [Test]
    public void JobMatcher_ElectricalAd_ScopedToElectrical_FindsElectricalTopics()
    {
        const string ad = """
            Electrical Engineer - Industrial Power and Drives
            You will run power system studies in ETAP, including load flow, short circuit studies and protection
            coordination, specify switchgear and power transformers, and design power factor correction.
            You will select and commission VFDs and induction motors, and review power electronics and
            analog circuit design for our control boards.
            """;

        var scope = TopicIdsFor("electrical");
        var match = new JobMatcher(Catalog.Value.Topics).Match(ad, scope);
        var hits = match.Strengths.Concat(match.Gaps).Select(h => h.TopicId).ToList();

        Assert.That(hits, Is.SupersetOf(new[] { "elec-power-systems", "elec-machines-drives", "elec-circuits-electronics" }),
            string.Join(", ", hits));
        Assert.That(hits, Is.SubsetOf(scope), "every scored topic is in the electrical field or core");
    }

    [Test]
    public void JobMatcher_AutomationAd_ScopedToElectrical_FindsElectricalTopics_AndDropsSoftware()
    {
        const string ad = """
            Electrical and Automation Engineer - Process Plant
            You will do PLC programming in TIA Portal and Studio 5000, build SCADA and HMI screens, and handle PID tuning
            on PROFINET and Modbus networks. You will design control panels in EPLAN, select VFDs and motor control
            centres, and write embedded C for STM32 microcontrollers with CAN bus links, including PCB layout in Altium.
            You will do cable sizing to IEC 60364, arc flash studies and testing and commissioning in ATEX hazardous areas.
            Experience with Python, SQL Server and Docker for our data logging is a plus.
            """;

        var scope = TopicIdsFor("electrical");
        var matcher = new JobMatcher(Catalog.Value.Topics);
        var scopedMatch = matcher.Match(ad, scope);
        var scoped = scopedMatch.Strengths.Concat(scopedMatch.Gaps).Select(h => h.TopicId).ToList();

        var elecHits = scoped.Where(id => id.StartsWith("elec-")).ToList();
        Assert.That(elecHits, Has.Count.GreaterThanOrEqualTo(4), string.Join(", ", elecHits));
        Assert.That(elecHits, Is.SupersetOf(new[] { "elec-automation-control", "elec-embedded-signals", "elec-safety-installation" }));

        // Unscoped, the same ad also hits named software topics; the electrical scope is what removes them.
        var unscoped = matcher.Match(ad).Strengths.Concat(matcher.Match(ad).Gaps).Select(h => h.TopicId).ToList();
        Assert.That(unscoped, Is.SupersetOf(new[] { "docker-cicd", "python-fastapi", "elec-embedded-signals" }), string.Join(", ", unscoped));
        Assert.That(scoped, Has.None.EqualTo("docker-cicd").And.None.EqualTo("python-fastapi"), string.Join(", ", scoped));
    }

    [TestCase("Control panel drawings in EPLAN Electric P8.", "elec-automation-control")]
    [TestCase("You will use EPLAN for schematics.", "elec-automation-control")]
    [TestCase("Experience in control panel design.", "elec-automation-control")]
    [TestCase("Machinery safety to IEC 62061.", "elec-automation-control")]
    [TestCase("Safety circuits to ISO 13849.", "elec-automation-control")]
    [TestCase("Strong PLC/SCADA background.", "elec-automation-control")]
    [TestCase("Experience with PLC and SCADA systems.", "elec-automation-control")]
    [TestCase("Sensors on I2C and SPI buses.", "elec-embedded-signals")]
    [TestCase("Mixed-signal design for sensor boards.", "elec-embedded-signals")]
    [TestCase("Selecting analog-to-digital converters.", "elec-embedded-signals")]
    [TestCase("Good EMC design practice.", "elec-embedded-signals")]
    [TestCase("Knowledge of the 18th Edition Wiring Regulations.", "elec-safety-installation")]
    [TestCase("Electricians must be 18th Edition qualified.", "elec-safety-installation")]
    [TestCase("City & Guilds 2382 required.", "elec-safety-installation")]
    [TestCase("City & Guilds 2391 is desirable.", "elec-safety-installation")]
    [TestCase("Design to BS7671.", "elec-safety-installation")]
    [TestCase("Measure earth fault loop impedance.", "elec-safety-installation")]
    [TestCase("Work to NFPA 70 requirements.", "elec-safety-installation")]
    public void JobMatcher_ElectricalSynonymPhrases_HitTheirTopic(string ad, string topicId)
    {
        var match = new JobMatcher(Catalog.Value.Topics).Match(ad);

        Assert.That(match.Strengths.Concat(match.Gaps).Select(h => h.TopicId), Does.Contain(topicId));
    }

    [TestCase("Join us at the 18th edition of our annual summit.")]
    [TestCase("Our QA team does inspection and testing of welded parts.")]
    [TestCase("Acme Holdings plc is listed in London.")]
    public void JobMatcher_OrdinaryProse_HitsNoElectricalTopic(string ad)
    {
        var match = new JobMatcher(Catalog.Value.Topics).Match(ad);

        Assert.That(match.Strengths.Concat(match.Gaps).Select(h => h.TopicId).Where(id => id.StartsWith("elec-")), Is.Empty);
    }

    [Test]
    public void JobMatcher_MarketingAd_ScopedToMarketing_FindsMarketingTopics_AndDropsSoftware()
    {
        const string ad = """
            Senior Growth Marketing Manager - B2B SaaS
            You will own our demand generation across paid search, paid social and email marketing, with a quarterly media budget.
            You will write creative briefs, run the content calendar with two copywriters, and shape our brand positioning.
            You will work with product marketing on go-to-market plans, sales enablement and pricing and packaging.
            You will report ROAS, customer acquisition cost and marketing attribution to the leadership team.
            Comfort with SQL Server, Python and Docker is a plus, because our data team works with them every day.
            """;

        var scope = TopicIdsFor("marketing");
        var matcher = new JobMatcher(Catalog.Value.Topics);
        var scopedMatch = matcher.Match(ad, scope);
        var scoped = scopedMatch.Strengths.Concat(scopedMatch.Gaps).Select(h => h.TopicId).ToList();

        Assert.That(scoped.Where(id => id.StartsWith("mkt-")).ToList(), Has.Count.GreaterThanOrEqualTo(4), string.Join(", ", scoped));

        // Unscoped, the same ad also hits named software topics; the marketing scope is what removes them.
        var unscopedMatch = matcher.Match(ad);
        var unscoped = unscopedMatch.Strengths.Concat(unscopedMatch.Gaps).Select(h => h.TopicId).ToList();
        Assert.That(unscoped, Is.SupersetOf(new[] { "sql-databases", "python-fastapi", "docker-cicd" }), string.Join(", ", unscoped));
        Assert.That(scoped, Has.None.EqualTo("sql-databases").And.None.EqualTo("python-fastapi").And.None.EqualTo("docker-cicd"));
    }

    [Test]
    public void JobMatcher_PlainMarketingManagerAd_FindsMarketingTopics()
    {
        // A generalist ad with everyday wording and none of the specialist phrases (no ROAS, paid search or HubSpot).
        const string ad = """
            Marketing Manager
            You will plan and deliver marketing campaigns across online and offline channels, and manage the marketing budget.
            You will look after our website, newsletter and social media channels, and organise trade shows and events.
            You will brief agencies and freelancers, keep our brand consistent, and support the sales team with materials.
            You will track campaign results and report them to the managing director every month.
            You have three years of experience in a similar role, a degree in marketing and excellent writing skills.
            """;

        var match = new JobMatcher(Catalog.Value.Topics).Match(ad, TopicIdsFor("marketing"));
        var hits = match.Strengths.Concat(match.Gaps).Select(h => h.TopicId).Where(id => id.StartsWith("mkt-")).ToList();

        Assert.That(hits, Has.Count.GreaterThanOrEqualTo(3), string.Join(", ", hits));
    }

    [Test]
    public void JobMatcher_MartechSoftwareAd_ScopedToSoftware_DropsMarketingTopics()
    {
        const string ad = """
            Backend Engineer - Integrations
            You will build ASP.NET Core services and SQL Server pipelines that sync our product with HubSpot, Klaviyo and Marketo,
            and support the email marketing and marketing automation features that our customers use.
            """;

        var matcher = new JobMatcher(Catalog.Value.Topics);
        var unscoped = matcher.Match(ad);
        Assert.That(unscoped.Strengths.Concat(unscoped.Gaps).Select(h => h.TopicId), Does.Contain("mkt-digital-channels"));

        var match = matcher.Match(ad, TopicIdsFor("software"));
        var scoped = match.Strengths.Concat(match.Gaps).Select(h => h.TopicId).ToList();
        Assert.That(scoped, Does.Contain("sql-databases"));
        Assert.That(scoped.Where(id => id.StartsWith("mkt-")), Is.Empty);
    }

    private const string GardenCentreAd = """
            Marketing Manager, regional garden-centre group (hybrid)
            We are looking for a hands-on Marketing Manager to lead our small marketing team of three.
            You will develop and deliver the annual marketing plan, working with store managers and our external agency.
            You will run seasonal campaigns across email, social media, print and local radio, and manage our loyalty programme.
            You will keep the website up to date, oversee our Instagram and Facebook pages and grow our customer database.
            You will own a budget of 250,000 and report on results to the board each month.
            You bring at least four years' marketing experience, strong copywriting skills and a good eye for design. A CIM qualification is welcome.
            """;

    private const string FurnitureDigitalAd = """
            Digital Marketing Executive, online furniture retailer
            Reporting to the Head of Marketing, you will manage day-to-day activity on Google Ads and Meta, and support our SEO and content plans.
            You will build and send weekly newsletters in Mailchimp, schedule social posts and brief our designer.
            You will monitor website traffic and conversion rate in GA4, run A/B tests on landing pages and prepare weekly performance reports with CPA and return on ad spend.
            You will work with influencers and affiliates to reach new audiences.
            You have one to two years of experience in digital marketing, ideally in e-commerce, and are confident with Excel.
            """;

    private const string HrSoftwareProductMarketingAd = """
            Product Marketing Manager, HR software scale-up
            You will own positioning, messaging and launches for our payroll module across three European markets.
            You will run customer interviews and competitor analysis, and turn what you learn into clear value propositions.
            You will lead go-to-market for new features with product, sales and customer success, and create sales decks, battle cards and case studies.
            You will advise on pricing and packages, track win rates and product adoption, and work with the demand gen team on campaigns.
            You have 4+ years in B2B SaaS marketing and are comfortable presenting to executives.
            """;

    private const string MarketingCoordinatorAd = """
            Marketing Coordinator
            Join our marketing department to plan events, update brochures, manage our social media accounts and write blog posts and press releases.
            You will help with market research, coordinate suppliers and keep the campaign calendar on track.
            You have a marketing degree or similar and are organised, creative and good with people.
            """;

    private const string TravelFrontEndAd = """
            Front-End Engineer (React), travel booking site
            You will build accessible, fast pages in React and TypeScript, and work on our design system and component library.
            You will improve page speed and SEO, set up tracking in Google Analytics and run A/B tests with product managers.
            You will work with our copywriter, our content strategist and the product marketing team on landing pages for new campaigns.
            You will write unit tests with Jest and deploy through GitHub Actions to AWS.
            """;

    private const string MartechIntegrationsAd = """
            Software Engineer, Marketing Technology Integrations
            You will design C# and .NET services that connect our platform to HubSpot, Salesforce Marketing Cloud, Braze and the Google Ads API.
            You will build event pipelines on Kafka and PostgreSQL that feed customer segments to our email marketing and marketing automation tools.
            You will own REST APIs and webhooks, handle rate limits and consent flags, and support the marketing analytics team with clean data.
            You will run services in Docker and Kubernetes on Azure.
            """;

    // Ads written by the reviewer before seeing what they match. The expected topics are what each ad honestly hits.
    [TestCase(GardenCentreAd, new[] { "mkt-strategy-brand", "mkt-digital-channels", "mkt-content-social", "mkt-cases-budget" }, TestName = "{m}(GardenCentreAd)")]
    [TestCase(FurnitureDigitalAd, new[] { "mkt-digital-channels", "mkt-analytics-metrics", "mkt-content-social" }, TestName = "{m}(FurnitureDigitalAd)")]
    [TestCase(HrSoftwareProductMarketingAd, new[] { "mkt-digital-channels", "mkt-product-growth" }, TestName = "{m}(HrSoftwareProductMarketingAd)")]
    [TestCase(MarketingCoordinatorAd, new[] { "mkt-strategy-brand", "mkt-content-social" }, TestName = "{m}(MarketingCoordinatorAd)")]
    public void JobMatcher_OrdinaryMarketingAd_ScopedToMarketing_HitsExactlyTheseTopics(string ad, string[] expected)
    {
        var match = new JobMatcher(Catalog.Value.Topics).Match(ad, TopicIdsFor("marketing"));

        Assert.That(match.Strengths.Concat(match.Gaps).Select(h => h.TopicId).Where(id => id.StartsWith("mkt-")), Is.EquivalentTo(expected));
    }

    // Software ads that mention marketing colleagues or tools hit marketing topics only when no field is given.
    [TestCase(TravelFrontEndAd, new[] { "mkt-content-social", "mkt-product-growth" }, TestName = "{m}(TravelFrontEndAd)")]
    [TestCase(MartechIntegrationsAd, new[] { "mkt-digital-channels", "mkt-analytics-metrics" }, TestName = "{m}(MartechIntegrationsAd)")]
    public void JobMatcher_SoftwareAdWithMarketingWords_HitsMarketingOnlyWhenUnscoped(string ad, string[] unscopedMarketing)
    {
        var matcher = new JobMatcher(Catalog.Value.Topics);
        var unscoped = matcher.Match(ad);
        var scoped = matcher.Match(ad, TopicIdsFor("software"));

        Assert.That(unscoped.Strengths.Concat(unscoped.Gaps).Select(h => h.TopicId).Where(id => id.StartsWith("mkt-")), Is.EquivalentTo(unscopedMarketing));
        Assert.That(scoped.Strengths.Concat(scoped.Gaps).Select(h => h.TopicId), Is.Not.Empty.And.None.StartsWith("mkt-"));
    }

    [Test]
    public void JobMatcher_FrontEndAd_HitsNoMarketingTopic()
    {
        // Each trap phrase stays on one line, because the matcher compares phrases literally.
        const string ad = """
            Senior Front-End Developer
            You will build fast landing pages in Angular and TypeScript, and own technical SEO and Core Web Vitals.
            You will instrument Google Analytics and Google Tag Manager, run A/B testing and improve conversion.
            You will work on conversion rate optimization and web analytics with our marketing manager and our copywriter.
            You will render content from a headless CMS and follow our brand guidelines and value proposition.
            We are a digital marketing agency with a product-led growth mindset and go-to-market teams in Berlin.
            SEO, content, landing pages, conversion, analytics, campaigns, funnels, social media and email matter to us.
            """;

        var match = new JobMatcher(Catalog.Value.Topics).Match(ad);
        var hits = match.Strengths.Concat(match.Gaps).Select(h => h.TopicId).ToList();

        Assert.That(hits, Does.Contain("angular-typescript"), "the ad should still hit software topics");
        Assert.That(hits.Where(id => id.StartsWith("mkt-")), Is.Empty, string.Join(", ", hits));
    }

    [TestCase("SEO")]
    [TestCase("Google Analytics")]
    [TestCase("A/B testing")]
    [TestCase("content")]
    [TestCase("landing pages")]
    [TestCase("conversion")]
    public void MarketingTopics_DoNotUseFrontEndTermsAsSynonyms(string term)
    {
        var terms = Catalog.Value.Topics.Where(t => t.Id.StartsWith("mkt-")).SelectMany(t => t.Synonyms.Append(t.Name)).ToList();

        Assert.That(terms, Is.Not.Empty);
        Assert.That(terms, Has.None.EqualTo(term).IgnoreCase);
    }

    [TestCase("You have experience with marketing strategy.", "mkt-strategy-brand")]
    [TestCase("You have experience with marketing strategies.", "mkt-strategy-brand")]
    [TestCase("You have experience with marketing strategist.", "mkt-strategy-brand")]
    [TestCase("You have experience with brand strategy.", "mkt-strategy-brand")]
    [TestCase("You have experience with brand strategist.", "mkt-strategy-brand")]
    [TestCase("You have experience with brand management.", "mkt-strategy-brand")]
    [TestCase("You have experience with brand manager.", "mkt-strategy-brand")]
    [TestCase("You have experience with brand marketing.", "mkt-strategy-brand")]
    [TestCase("You have experience with brand positioning.", "mkt-strategy-brand")]
    [TestCase("You have experience with brand awareness.", "mkt-strategy-brand")]
    [TestCase("You have experience with brand equity.", "mkt-strategy-brand")]
    [TestCase("You have experience with brand campaigns.", "mkt-strategy-brand")]
    [TestCase("You have experience with brand tracking.", "mkt-strategy-brand")]
    [TestCase("You have experience with market segmentation.", "mkt-strategy-brand")]
    [TestCase("You have experience with customer segmentation strategy.", "mkt-strategy-brand")]
    [TestCase("You have experience with consumer insights.", "mkt-strategy-brand")]
    [TestCase("You have experience with conduct market research.", "mkt-strategy-brand")]
    [TestCase("You have experience with conducting market research.", "mkt-strategy-brand")]
    [TestCase("You have experience with performance marketing.", "mkt-digital-channels")]
    [TestCase("You have experience with performance marketer.", "mkt-digital-channels")]
    [TestCase("You have experience with digital marketing manager.", "mkt-digital-channels")]
    [TestCase("You have experience with digital marketing specialist.", "mkt-digital-channels")]
    [TestCase("You have experience with digital marketing executive.", "mkt-digital-channels")]
    [TestCase("You have experience with digital marketing campaigns.", "mkt-digital-channels")]
    [TestCase("You have experience with paid search.", "mkt-digital-channels")]
    [TestCase("You have experience with paid social.", "mkt-digital-channels")]
    [TestCase("You have experience with paid media.", "mkt-digital-channels")]
    [TestCase("You have experience with ppc campaigns.", "mkt-digital-channels")]
    [TestCase("You have experience with ppc specialist.", "mkt-digital-channels")]
    [TestCase("You have experience with google ads.", "mkt-digital-channels")]
    [TestCase("You have experience with meta ads.", "mkt-digital-channels")]
    [TestCase("You have experience with facebook ads.", "mkt-digital-channels")]
    [TestCase("You have experience with linkedin ads.", "mkt-digital-channels")]
    [TestCase("You have experience with search engine marketing.", "mkt-digital-channels")]
    [TestCase("You have experience with seo specialist.", "mkt-digital-channels")]
    [TestCase("You have experience with seo manager.", "mkt-digital-channels")]
    [TestCase("You have experience with seo strategy.", "mkt-digital-channels")]
    [TestCase("You have experience with link building.", "mkt-digital-channels")]
    [TestCase("You have experience with marketing automation.", "mkt-digital-channels")]
    [TestCase("You have experience with hubspot.", "mkt-digital-channels")]
    [TestCase("You have experience with marketo.", "mkt-digital-channels")]
    [TestCase("You have experience with pardot.", "mkt-digital-channels")]
    [TestCase("You have experience with klaviyo.", "mkt-digital-channels")]
    [TestCase("You have experience with email marketing.", "mkt-digital-channels")]
    [TestCase("You have experience with email campaigns.", "mkt-digital-channels")]
    [TestCase("You have experience with lifecycle marketing.", "mkt-digital-channels")]
    [TestCase("You have experience with affiliate marketing.", "mkt-digital-channels")]
    [TestCase("You have experience with influencer marketing.", "mkt-digital-channels")]
    [TestCase("You have experience with media buying.", "mkt-digital-channels")]
    [TestCase("You have experience with media buyer.", "mkt-digital-channels")]
    [TestCase("You have experience with media planning.", "mkt-digital-channels")]
    [TestCase("You have experience with programmatic advertising.", "mkt-digital-channels")]
    [TestCase("You have experience with demand generation.", "mkt-digital-channels")]
    [TestCase("You have experience with lead nurturing.", "mkt-digital-channels")]
    [TestCase("You have experience with marketing analytics.", "mkt-analytics-metrics")]
    [TestCase("You have experience with marketing analyst.", "mkt-analytics-metrics")]
    [TestCase("You have experience with customer acquisition cost.", "mkt-analytics-metrics")]
    [TestCase("You have experience with customer lifetime value.", "mkt-analytics-metrics")]
    [TestCase("You have experience with ltv/cac.", "mkt-analytics-metrics")]
    [TestCase("You have experience with ltv:cac.", "mkt-analytics-metrics")]
    [TestCase("You have experience with cac payback.", "mkt-analytics-metrics")]
    [TestCase("You have experience with roas.", "mkt-analytics-metrics")]
    [TestCase("You have experience with return on ad spend.", "mkt-analytics-metrics")]
    [TestCase("You have experience with attribution modelling.", "mkt-analytics-metrics")]
    [TestCase("You have experience with attribution modeling.", "mkt-analytics-metrics")]
    [TestCase("You have experience with marketing attribution.", "mkt-analytics-metrics")]
    [TestCase("You have experience with multi-touch attribution.", "mkt-analytics-metrics")]
    [TestCase("You have experience with marketing mix modelling.", "mkt-analytics-metrics")]
    [TestCase("You have experience with marketing mix modeling.", "mkt-analytics-metrics")]
    [TestCase("You have experience with media mix modelling.", "mkt-analytics-metrics")]
    [TestCase("You have experience with media mix modeling.", "mkt-analytics-metrics")]
    [TestCase("You have experience with incrementality testing.", "mkt-analytics-metrics")]
    [TestCase("You have experience with incrementality tests.", "mkt-analytics-metrics")]
    [TestCase("You have experience with campaign performance reporting.", "mkt-analytics-metrics")]
    [TestCase("You have experience with cro specialist.", "mkt-analytics-metrics")]
    [TestCase("You have experience with content marketing.", "mkt-content-social")]
    [TestCase("You have experience with content marketer.", "mkt-content-social")]
    [TestCase("You have experience with content strategy.", "mkt-content-social")]
    [TestCase("You have experience with content strategist.", "mkt-content-social")]
    [TestCase("You have experience with content calendar.", "mkt-content-social")]
    [TestCase("You have experience with editorial calendar.", "mkt-content-social")]
    [TestCase("You have experience with copywriting.", "mkt-content-social")]
    [TestCase("You have experience with creative briefs.", "mkt-content-social")]
    [TestCase("You have experience with social media marketing.", "mkt-content-social")]
    [TestCase("You have experience with social media management.", "mkt-content-social")]
    [TestCase("You have experience with social media manager.", "mkt-content-social")]
    [TestCase("You have experience with social media strategy.", "mkt-content-social")]
    [TestCase("You have experience with community management.", "mkt-content-social")]
    [TestCase("You have experience with community manager.", "mkt-content-social")]
    [TestCase("You have experience with public relations.", "mkt-content-social")]
    [TestCase("You have experience with media relations.", "mkt-content-social")]
    [TestCase("You have experience with press releases.", "mkt-content-social")]
    [TestCase("You have experience with crisis communications.", "mkt-content-social")]
    [TestCase("You have experience with brand storytelling.", "mkt-content-social")]
    [TestCase("You have experience with product marketing.", "mkt-product-growth")]
    [TestCase("You have experience with product marketer.", "mkt-product-growth")]
    [TestCase("You have experience with go-to-market strategy.", "mkt-product-growth")]
    [TestCase("You have experience with go-to-market strategies.", "mkt-product-growth")]
    [TestCase("You have experience with go-to-market plan.", "mkt-product-growth")]
    [TestCase("You have experience with go-to-market plans.", "mkt-product-growth")]
    [TestCase("You have experience with gtm strategy.", "mkt-product-growth")]
    [TestCase("You have experience with sales enablement.", "mkt-product-growth")]
    [TestCase("You have experience with battlecards.", "mkt-product-growth")]
    [TestCase("You have experience with product positioning.", "mkt-product-growth")]
    [TestCase("You have experience with positioning and messaging.", "mkt-product-growth")]
    [TestCase("You have experience with messaging and positioning.", "mkt-product-growth")]
    [TestCase("You have experience with pricing and packaging.", "mkt-product-growth")]
    [TestCase("You have experience with pricing strategy.", "mkt-product-growth")]
    [TestCase("You have experience with growth marketing.", "mkt-product-growth")]
    [TestCase("You have experience with growth marketer.", "mkt-product-growth")]
    [TestCase("You have experience with referral marketing.", "mkt-product-growth")]
    [TestCase("You have experience with retention marketing.", "mkt-product-growth")]
    [TestCase("You have experience with user acquisition campaigns.", "mkt-product-growth")]
    [TestCase("You have experience with marketing budget.", "mkt-cases-budget")]
    [TestCase("You have experience with marketing budgets.", "mkt-cases-budget")]
    [TestCase("You have experience with media budget.", "mkt-cases-budget")]
    [TestCase("You have experience with media budgets.", "mkt-cases-budget")]
    [TestCase("You have experience with campaign budget.", "mkt-cases-budget")]
    [TestCase("You have experience with campaign budgets.", "mkt-cases-budget")]
    [TestCase("You have experience with marketing plan.", "mkt-cases-budget")]
    [TestCase("You have experience with marketing plans.", "mkt-cases-budget")]
    [TestCase("You have experience with marketing roi.", "mkt-cases-budget")]
    [TestCase("You have experience with market entry strategy.", "mkt-cases-budget")]
    [TestCase("You have experience with market entry plans.", "mkt-cases-budget")]
    [TestCase("You have experience with b2b marketing.", "mkt-cases-budget")]
    [TestCase("You have experience with b2c marketing.", "mkt-cases-budget")]
    [TestCase("Hello, marketing coordinator.", "mkt-strategy-brand")]
    [TestCase("Hello, hands-on marketing manager.", "mkt-strategy-brand")]
    [TestCase("Hello, marketing experience.", "mkt-strategy-brand")]
    [TestCase("Hello, marketing degree.", "mkt-strategy-brand")]
    [TestCase("Hello, marketing qualification.", "mkt-strategy-brand")]
    [TestCase("Hello, cim qualification.", "mkt-strategy-brand")]
    [TestCase("Hello, experience in digital marketing.", "mkt-digital-channels")]
    [TestCase("Hello, influencers and affiliates.", "mkt-digital-channels")]
    [TestCase("Hello, seasonal campaigns.", "mkt-digital-channels")]
    [TestCase("Hello, weekly newsletters.", "mkt-digital-channels")]
    [TestCase("Hello, demand gen.", "mkt-digital-channels")]
    [TestCase("Hello, campaign results.", "mkt-analytics-metrics")]
    [TestCase("Hello, marketing performance.", "mkt-analytics-metrics")]
    [TestCase("Hello, as a copywriter.", "mkt-content-social")]
    [TestCase("Hello, looking for a copywriter.", "mkt-content-social")]
    [TestCase("Hello, senior copywriter.", "mkt-content-social")]
    [TestCase("Hello, experienced copywriter.", "mkt-content-social")]
    [TestCase("Hello, marketing copywriter.", "mkt-content-social")]
    [TestCase("Hello, our social media accounts.", "mkt-content-social")]
    [TestCase("Hello, social posts.", "mkt-content-social")]
    [TestCase("Hello, write blog posts.", "mkt-content-social")]
    [TestCase("Hello, campaign calendar.", "mkt-content-social")]
    [TestCase("Hello, battle cards.", "mkt-product-growth")]
    [TestCase("Hello, sales decks.", "mkt-product-growth")]
    [TestCase("Hello, pricing and packages.", "mkt-product-growth")]
    [TestCase("You have experience with degree in marketing.", "mkt-strategy-brand")]
    [TestCase("You have experience with marketing communications.", "mkt-strategy-brand")]
    [TestCase("Hello, as marketing manager.", "mkt-strategy-brand")]
    [TestCase("Hello, as a marketing manager.", "mkt-strategy-brand")]
    [TestCase("Hello, as our marketing manager.", "mkt-strategy-brand")]
    [TestCase("Hello, looking for a marketing manager.", "mkt-strategy-brand")]
    [TestCase("Hello, seeking a marketing manager.", "mkt-strategy-brand")]
    [TestCase("Hello, hiring a marketing manager.", "mkt-strategy-brand")]
    [TestCase("Hello, experienced marketing manager.", "mkt-strategy-brand")]
    [TestCase("Hello, senior marketing manager.", "mkt-strategy-brand")]
    [TestCase("You have experience with multi-channel marketing campaigns.", "mkt-digital-channels")]
    [TestCase("You have experience with integrated marketing campaigns.", "mkt-digital-channels")]
    [TestCase("You have experience with deliver marketing campaigns.", "mkt-digital-channels")]
    [TestCase("You have experience with execute marketing campaigns.", "mkt-digital-channels")]
    [TestCase("You have experience with manage marketing campaigns.", "mkt-digital-channels")]
    [TestCase("You have experience with report on campaign performance.", "mkt-analytics-metrics")]
    [TestCase("You have experience with track campaign performance.", "mkt-analytics-metrics")]
    [TestCase("You have experience with social media channels.", "mkt-content-social")]
    [TestCase("You have experience with social media content.", "mkt-content-social")]
    [TestCase("You have experience with marketing collateral.", "mkt-content-social")]
    public void JobMatcher_MarketingSynonymPhrases_HitTheirTopic(string ad, string topicId)
    {
        var match = new JobMatcher(Catalog.Value.Topics).Match(ad);

        Assert.That(match.Strengths.Concat(match.Gaps).Select(h => h.TopicId), Does.Contain(topicId));
    }

    [Test]
    public void JobMatcher_OrdinaryProse_HasNoFalseHits()
    {
        // Everyday job-ad wording that must not be mistaken for technical skills.
        const string prose = """
            We react quickly to change and take ownership of outcomes; rest assured, we spring into action
            and go ahead with swift delivery. Our cloud-based company has a solid team that drives the
            optimization of our process, monitoring our customers' needs and alerting them early.
            We value leadership, teamwork, collaboration and problem solving, keep stakeholders informed,
            work in an agile way, and care about code review, refactoring, performance tuning and memory management.
            Our office is at the helm of the harbour, where shipping containers arrive; messaging is clear and friendly.
            You will build our frontend in JavaScript, HTML and CSS. We are proud partners of Oracle and Apollo.
            """;

        var match = new JobMatcher(Catalog.Value.Topics).Match(prose);

        Assert.Multiple(() =>
        {
            Assert.That(match.Strengths.Select(s => s.TopicId), Is.Empty, "false strengths");
            Assert.That(match.Gaps.Select(s => s.TopicId), Is.Empty, "false gaps");
        });
    }

    [Test]
    public void Tracks_AreExactlyTheSpecFields()
    {
        (string Id, string Name, string Icon, string Accent, TrackStatus Status, string[] Features)[] spec =
        [
            ("software", "Software Engineering", "code-2", "violet", TrackStatus.Ready, ["codeJudge", "ilExplorer"]),
            ("mechanical", "Mechanical Engineering", "cog", "orange", TrackStatus.Ready, []),
            ("electrical", "Electrical & Electronics", "zap", "yellow", TrackStatus.Ready, []),
            ("marketing", "Marketing", "megaphone", "pink", TrackStatus.Ready, []),
        ];
        var tracks = Catalog.Value.Tracks;
        Assert.That(tracks.Select(t => t.Id), Is.EqualTo(spec.Select(s => s.Id)));
        for (var i = 0; i < spec.Length; i++)
        {
            Assert.That(tracks[i].Name, Is.EqualTo(spec[i].Name));
            Assert.That(tracks[i].Icon, Is.EqualTo(spec[i].Icon));
            Assert.That(tracks[i].Accent, Is.EqualTo(spec[i].Accent));
            Assert.That(tracks[i].Status, Is.EqualTo(spec[i].Status), tracks[i].Id);
            Assert.That(tracks[i].Features, Is.EqualTo(spec[i].Features), tracks[i].Id);
            Assert.That(tracks[i].Description, Is.Not.Empty);
        }
    }

    [Test]
    public void Tracks_AtLeastOneIsReady_AndSoftwareStaysReady()
    {
        var ready = Catalog.Value.Tracks.Where(t => t.Status == TrackStatus.Ready).Select(t => t.Id).ToList();
        Assert.That(ready, Is.Not.Empty);
        Assert.That(ready, Does.Contain("software"));
        Assert.That(ready, Does.Contain("mechanical"));
        Assert.That(ready, Does.Contain("electrical"));
        Assert.That(ready, Does.Contain("marketing"));
    }

    [Test]
    public void EverySection_HasAValidTrack_AndSoftIsCore()
    {
        var catalog = Catalog.Value;
        var valid = catalog.Tracks.Select(t => t.Id).Append(Tracks.Core).ToHashSet();
        foreach (var section in catalog.Sections)
            Assert.That(valid, Does.Contain(section.Track), section.Id);

        Assert.That(catalog.FindSection("soft")!.Track, Is.EqualTo(Tracks.Core));
        Assert.That(catalog.Sections.Where(s => MechanicalSections.Contains(s.Id)).Select(s => s.Track),
            Is.All.EqualTo("mechanical"));
        Assert.That(catalog.Sections.Where(s => ElectricalSections.Contains(s.Id)).Select(s => s.Track),
            Is.All.EqualTo("electrical"));
        Assert.That(catalog.Sections.Where(s => MarketingSections.Contains(s.Id)).Select(s => s.Track),
            Is.All.EqualTo("marketing"));
        var softwareSections = SectionMapping.Keys.Except(MechanicalSections).Except(ElectricalSections)
            .Except(MarketingSections).Where(id => id != "soft");
        Assert.That(catalog.Sections.Where(s => softwareSections.Contains(s.Id)).Select(s => s.Track),
            Is.All.EqualTo("software"));
        Assert.That(catalog.SectionIdsFor("software"), Is.EquivalentTo(softwareSections.Append("soft")));
        Assert.That(catalog.SectionIdsFor("mechanical"), Is.EquivalentTo(MechanicalSections.Append("soft")));
        Assert.That(catalog.SectionIdsFor("electrical"), Is.EquivalentTo(ElectricalSections.Append("soft")));
        Assert.That(catalog.SectionIdsFor("marketing"), Is.EquivalentTo(MarketingSections.Append("soft")));
    }
}
