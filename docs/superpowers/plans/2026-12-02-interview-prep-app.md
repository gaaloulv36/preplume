# Interview Prep App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local web app for interview preparation, built around the owner's .NET/AI profile. It has a spaced-repetition question bank, a Roslyn-judged C# algorithms section, a low-level .NET section with an IL Explorer, a job-description matcher, and timed mock interviews.

**Architecture:** An ASP.NET Core Minimal API (.NET 10) over a read-only `ContentCatalog`, which is loaded from files in `content/`, plus EF Core SQLite for user state. User code is compiled by a shared `InterviewPrep.Compilation` library and executed in a separate `InterviewPrep.Runner` child process that the API kills on timeout. An Angular 21 SPA talks to `/api`. In production the API serves the built SPA from `wwwroot`.

**Tech Stack:** .NET 10, ASP.NET Core Minimal API, EF Core 10 + SQLite, Microsoft.CodeAnalysis.CSharp (Roslyn), ICSharpCode.Decompiler (IL disassembly), NUnit + Microsoft.AspNetCore.Mvc.Testing, Angular 21 (standalone, signals, CLI default Vitest runner), CodeMirror 6 (`codemirror`, `@codemirror/legacy-modes` csharp), `marked`.

**Spec:** `docs/superpowers/specs/2026-12-02-interview-prep-design.md`

## Global Constraints

- Target framework `net10.0` for every C# project; `<Nullable>enable</Nullable>`, `<ImplicitUsings>enable</ImplicitUsings>`, `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>`.
- API listens on `http://localhost:5080`. The Angular dev server uses `http://localhost:4200` with `proxy.conf.json` mapping `/api` → `http://localhost:5080`.
- No authentication, no LLM calls, no network calls at runtime.
- Backend tests use NUnit only.
- SQLite database file: `data/interviewprep.db` (gitignored). Content root: `content/` (configurable via `Content:Root`).
- Judge limits: 5000 ms timeout per run, stdout truncated at 65,536 chars, `AllowUnsafe = true`.
- All dates stored and compared as UTC `DateOnly`/`DateTime`.
- JSON over the wire uses camelCase; enums serialize as strings (`JsonStringEnumConverter`).

## Review Focus

1. **User code with an infinite loop or a `StackOverflowException`.** Expected: the API returns `TimeLimitExceeded` or `Crashed` within ~7 s and stays up. Pinned in Task 6.
2. **Compile errors.** Expected: diagnostics show the line/column in the user's own code (not shifted by injected `using` lines) and the API returns 200 with `CompileError`, never 500. Pinned in Task 4.
3. **Job descriptions using real-world spellings** ("C#", ".NET 8", "ASP.NET Core", "asp.net", "CI/CD", "K8s"), or empty or irrelevant text. Expected: case/punctuation-tolerant matching, and an empty result rather than an error. Pinned in Task 3.
4. **A malformed content file** (bad JSON, duplicate id, missing `solution.cs`, a card pointing to an unknown topic). Expected: startup fails fast with the file path and the reason. Pinned in Task 2.
5. **A shipped problem whose reference solution fails its own tests, or whose starter code doesn't compile.** Expected: caught in CI, not by the user. Pinned in Task 14.

---

## File Structure

```
InterviewApp/
  InterviewPrep.slnx
  Directory.Build.props                 # net10.0, nullable, warnings-as-errors
  content/                              # curated content (Task 14), sample in Task 2
    topics.json
    cards/<topicId>.json
    problems/{algorithms|dotnet-internals}/<id>/{problem.json,description.md,starter.cs,solution.cs}
  src/
    InterviewPrep.Core/                 # pure domain, no I/O
      Content/   Topic.cs QuestionCard.cs CodingProblem.cs TestCase.cs ContentCatalog.cs Difficulty.cs
      Matching/  JobMatcher.cs JobMatch.cs
      Review/    Sm2.cs ReviewState.cs ReviewGrade.cs
      Sessions/  SessionPlanner.cs
      Execution/ RunRequest.cs RunResult.cs (contracts shared by API and Runner)
    InterviewPrep.Compilation/          # Roslyn compile + IL disassembly
      CSharpCompiler.cs IlDisassembler.cs
    InterviewPrep.Runner/               # console exe: stdin RunRequest -> stdout RunResult
      Program.cs Judge.cs
    InterviewPrep.Infrastructure/
      Content/ ContentLoader.cs ContentValidationException.cs
      Data/    AppDbContext.cs Entities.cs
      Execution/ ProcessCodeExecutionService.cs
    InterviewPrep.Api/
      Program.cs
      Endpoints/ CardEndpoints.cs ProblemEndpoints.cs IlEndpoints.cs MatchEndpoints.cs SessionEndpoints.cs ProgressEndpoints.cs
  tests/
    InterviewPrep.Core.Tests/
    InterviewPrep.Runner.Tests/         # Judge + Compilation tests
    InterviewPrep.Api.Tests/            # WebApplicationFactory integration tests
    InterviewPrep.Content.Tests/        # validates real content/ (Task 14)
  web/                                  # Angular app
    src/app/core/api.service.ts api.models.ts
    src/app/pages/{dashboard,cards,problems,problem-detail,il-explorer,job-match,interview}/
    src/app/shared/code-editor.component.ts markdown.pipe.ts
```

---

### Task 1: Solution scaffold and health endpoint

**Files:**
- Create: `InterviewPrep.slnx`, `Directory.Build.props`, `.gitignore` (`bin/ obj/ data/ node_modules/ web/dist/ .angular/`), all `src/*` and `tests/*` projects listed above (empty apart from what this task needs)
- Create: `src/InterviewPrep.Api/Program.cs`
- Test: `tests/InterviewPrep.Api.Tests/HealthTests.cs`

**Interfaces:**
- Produces: `public partial class Program` (for `WebApplicationFactory<Program>`); `GET /api/health` → `200 {"status":"ok"}`.
- Project references (A → B means A references B): Compilation → Core; Runner → Compilation; Infrastructure → Core; Api → Infrastructure, Compilation, Runner. The plain ProjectReference from Api to the Runner exe copies `InterviewPrep.Runner.dll` and its `.runtimeconfig.json` into the API output; Task 6 relies on this. Test projects: Core.Tests → Core, Infrastructure; Runner.Tests → Runner, Compilation; Api.Tests → Api; Content.Tests → Infrastructure, Runner.
- Add a test asserting that `InterviewPrep.Runner.dll` exists in the API test output directory.

- [ ] **Step 1:** `git init`, then create the solution and projects with `dotnet new` (`classlib`, `console`, `web`, `nunit`) and wire up the references above.
- [ ] **Step 2: Write the failing test** `HealthTests.Health_ReturnsOk`: create a `WebApplicationFactory<Program>`, call `GET /api/health`, and assert status 200 and body `{"status":"ok"}`.
- [ ] **Step 3:** Run `dotnet test tests/InterviewPrep.Api.Tests`. Expected: FAIL (404).
- [ ] **Step 4:** Map `/api/health` in `Program.cs`; configure camelCase + `JsonStringEnumConverter` and the Kestrel URL `http://localhost:5080` in `appsettings.json`.
- [ ] **Step 5:** Run `dotnet test`. Expected: PASS, and `dotnet build` with 0 warnings.
- [ ] **Step 6:** Commit: `chore: scaffold solution and health endpoint`.

---

### Task 2: Content model and loader

**Files:**
- Create: `src/InterviewPrep.Core/Content/*.cs`, `src/InterviewPrep.Infrastructure/Content/ContentLoader.cs`, `ContentValidationException.cs`
- Create: `tests/InterviewPrep.Core.Tests/TestContent/` (a minimal fixture tree: 2 topics, 2 cards, 1 problem) plus broken variants built in temp dirs by the tests
- Test: `tests/InterviewPrep.Core.Tests/ContentLoaderTests.cs` (this test project references Infrastructure)

**Interfaces:**
- Produces:
  - `enum Difficulty { Easy, Medium, Hard }`
  - `record Topic(string Id, string Name, string Category, string[] Synonyms, int ProfileWeight)`
  - `record QuestionCard(string Id, string TopicId, CardKind Kind, string Question, string AnswerMarkdown, string[] Tags, Difficulty Difficulty)`; `enum CardKind { Technical, Concept, Behavioral }`
  - `record TestCase(string Name, JsonElement[] Args, JsonElement Expected, bool Hidden)`
  - `record CodingProblem(string Id, string Title, string Section, string Pattern, Difficulty Difficulty, string[] Tags, string MethodName, bool OrderInsensitive, TestCase[] Tests, string DescriptionMarkdown, string StarterCode, string ReferenceSolution)`. `Section` ∈ {`"algorithms"`, `"dotnet-internals"`}.
  - `sealed class ContentCatalog(IReadOnlyList<Topic> topics, IReadOnlyList<QuestionCard> cards, IReadOnlyList<CodingProblem> problems)` with properties `Topics`, `Cards`, `Problems` and `Topic? FindTopic(string id)`, `QuestionCard? FindCard(string id)`, `CodingProblem? FindProblem(string id)` (case-insensitive id lookup).
  - `static ContentCatalog ContentLoader.Load(string contentRoot)`
  - `class ContentValidationException(string filePath, string reason) : Exception` exposing `FilePath`, `Reason`; `Message` = `"{filePath}: {reason}"`.
- File formats: `problem.json` holds every `CodingProblem` field except the last three, which come from `description.md`, `starter.cs` and `solution.cs`. The problem `Id` is the folder name and `Section` is the parent folder name. A cards file is a JSON array of `QuestionCard` without `TopicId`; `TopicId` is the file name without its extension.

- [ ] **Step 1: Write failing tests:**
  - `Load_ValidFixture_ReturnsAllItems`: 2 topics, 2 cards, 1 problem; `FindProblem("TWO-SUM")` is not null; `problem.StarterCode` is non-empty.
  - `Load_InvalidJson_ThrowsWithFilePath`: `ex.FilePath` ends with `cards{sep}csharp-language.json`.
  - `Load_DuplicateCardId_Throws`: `ex.Reason` contains `"duplicate id"`.
  - `Load_CardFileForUnknownTopic_Throws`: `ex.Reason` contains `"unknown topic"`.
  - `Load_ProblemMissingSolution_Throws`: `ex.FilePath` ends with `solution.cs`.
  - `Load_ProblemWithInvalidSection_Throws`.
- [ ] **Step 2:** Run `dotnet test tests/InterviewPrep.Core.Tests`. Expected: FAIL (does not compile).
- [ ] **Step 3:** Implement the records, `ContentCatalog` and `ContentLoader` (System.Text.Json, camelCase, string enums). Wrap every `JsonException` or `IOException` in a `ContentValidationException` that carries the path.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Register a `ContentCatalog` singleton in the API (`ContentLoader.Load(config["Content:Root"] ?? "../../content")`, resolved against `ContentRootPath`). Create the minimal real `content/` tree, copied from the fixture, so the API starts.
- [ ] **Step 6:** Commit: `feat: content model and validated loader`.

---

### Task 3: Job description matcher

**Files:**
- Create: `src/InterviewPrep.Core/Matching/JobMatcher.cs`, `JobMatch.cs`
- Test: `tests/InterviewPrep.Core.Tests/JobMatcherTests.cs`

**Interfaces:**
- Consumes: `Topic`, `ContentCatalog` (Task 2)
- Produces:
  - `record TopicHit(string TopicId, string Name, int Mentions, int ProfileWeight)`
  - `record JobMatch(IReadOnlyList<TopicHit> Strengths, IReadOnlyList<TopicHit> Gaps, IReadOnlyList<string> StudyTopicIds, int CoveragePercent)`
  - `sealed class JobMatcher(IReadOnlyList<Topic> topics)` with `JobMatch Match(string jobDescription)`

**Algorithm (not determined by the tests):** for each topic, count matches across its `Name` and `Synonyms`, using a case-insensitive regex per term: `(?<![\w#+.])` + `Regex.Escape(term)` + `(?![\w#+])`. Compile the regexes once in the constructor. A topic counts as hit when there is ≥ 1 mention. `Strengths` = hits with `ProfileWeight > 0`; `Gaps` = hits with weight 0. Both are ordered by Mentions descending. `StudyTopicIds` = all hits ordered by Mentions desc, then ProfileWeight asc, then `"behavioral"` appended if it is missing. `CoveragePercent` = `round(100 * strengths / (strengths + gaps))`, or 0 when there are no hits.

- [ ] **Step 1: Write failing tests** (with a fixture topic list: csharp-language [`c#`, `csharp`, `.net`], aspnet-core-webapi [`asp.net core`, `asp.net`, `web api`], docker-cicd [`docker`, `ci/cd`], kubernetes [`kubernetes`, `k8s`] weight 0, behavioral):
  - `Match_RealWorldSpellings`: text `"We need C# / .NET 8, ASP.NET Core Web API, CI/CD and K8s."` → Strengths ids contain `csharp-language`, `aspnet-core-webapi`, `docker-cicd`; Gaps = [`kubernetes`]; CoveragePercent = 75.
  - `Match_DotNetInsideAspNet_NotCountedTwiceForCSharp`: `"asp.net"` alone → csharp-language not hit.
  - `Match_EmptyOrIrrelevant_ReturnsEmpty`: `""` and `"We sell bakery goods"` → no strengths, no gaps, CoveragePercent 0, StudyTopicIds = [`behavioral`].
  - `Match_StudyOrder_MoreMentionsFirst`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement as described above.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Add `POST /api/match` (body `{ "jobDescription": string }` → `JobMatch`), with an API test `Match_Endpoint_ReturnsStrengths`. Run it and confirm it passes.
- [ ] **Step 6:** Commit: `feat: job description matcher`.

---

### Task 4: Roslyn compiler and in-process judge

**Files:**
- Create: `src/InterviewPrep.Core/Execution/RunRequest.cs`, `RunResult.cs`
- Create: `src/InterviewPrep.Compilation/CSharpCompiler.cs`
- Create: `src/InterviewPrep.Runner/Judge.cs`
- Test: `tests/InterviewPrep.Runner.Tests/JudgeTests.cs`

**Interfaces:**
- Produces:
  - `record RunRequest(string Code, string MethodName, TestCase[] Tests, bool OrderInsensitive, int TimeoutMs = 5000)`
  - `enum RunStatus { Passed, Failed, CompileError, RuntimeError, TimeLimitExceeded, Crashed }`
  - `record CompileDiagnostic(int Line, int Column, string Message)`
  - `record TestOutcome(string Name, bool Passed, bool Hidden, string? ActualJson, string? ExpectedJson, string? Error, long ElapsedMs)`
  - `record RunResult(RunStatus Status, CompileDiagnostic[] Diagnostics, TestOutcome[] Tests, string Stdout)`
  - `record CompileOutput(byte[]? Assembly, CompileDiagnostic[] Diagnostics)`; `static CompileOutput CSharpCompiler.Compile(string userCode, bool optimize)`
  - `static RunResult Judge.Run(RunRequest request)`
- Compiler details: prepend this preamble of global usings: `System`, `System.Collections.Generic`, `System.Linq`, `System.Text`, `System.Buffers`, `System.Threading`, `System.Threading.Tasks`, `System.Runtime.CompilerServices`, `System.Runtime.InteropServices`. Parse the preamble as its **own syntax tree** so user line numbers are not shifted. Use the references from `AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")`, `OutputKind.DynamicallyLinkedLibrary`, `AllowUnsafe = true`, and nullable enabled. Report error-severity diagnostics only, 1-based.
- Judge details: load the assembly into a collectible `AssemblyLoadContext`; find `public class Solution` and the public instance method `MethodName` (errors become `RuntimeError` with a clear message). For each test, deserialize `Args[i]` to the parameter type and invoke (unwrapping `TargetInvocationException` into `TestOutcome.Error`). Serialize the result and compare with `JsonNode.DeepEquals`. When `OrderInsensitive`, sort the elements of both top-level arrays by their serialized text first. Redirect `Console.Out` to a `StringWriter` and truncate to 65,536 chars. Status is `Passed` if all tests pass, `RuntimeError` if any test threw, and `Failed` otherwise.

- [ ] **Step 1: Write failing tests:**
  - `Run_CorrectTwoSum_Passed`.
  - `Run_WrongAnswer_FailedWithActualAndExpected`: `ActualJson == "[0,0]"`, `ExpectedJson == "[0,1]"`.
  - `Run_CompileError_ReportsUserLine`: an error on user line 3 → `Diagnostics[0].Line == 3`.
  - `Run_ThrowingMethod_RuntimeErrorWithMessage`: `Error` contains `"IndexOutOfRangeException"`.
  - `Run_MissingSolutionClass_RuntimeError`.
  - `Run_OrderInsensitive_AcceptsPermutation`: `[1,0]` vs `[0,1]` passes.
  - `Run_UnsafeAndSpanCode_Compiles`: a method that uses `stackalloc` and `Span<int>`.
  - `Run_HugeConsoleOutput_Truncated`: `Stdout.Length == 65536`.
- [ ] **Step 2:** Run `dotnet test tests/InterviewPrep.Runner.Tests`. Expected: FAIL.
- [ ] **Step 3:** Implement `CSharpCompiler.Compile` and `Judge.Run` as specified.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: roslyn compiler and judge`.

---

### Task 5: Runner process entry point

**Files:**
- Modify: `src/InterviewPrep.Runner/Program.cs`
- Test: `tests/InterviewPrep.Runner.Tests/RunnerProcessTests.cs`

**Interfaces:**
- Consumes: `Judge.Run`, `RunRequest`, `RunResult` (Task 4)
- Produces: the executable protocol. stdin = one `RunRequest` JSON document; stdout = one `RunResult` JSON document (camelCase, string enums); exit code 0. Malformed input → exit code 2 and a message on stderr.

- [ ] **Step 1: Write failing tests:** `Process_ValidRequest_WritesPassedResult` and `Process_MalformedJson_ExitCode2`. Start `dotnet <RunnerDllPath>`, where the test project references the Runner and finds the dll next to the test assembly.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement `Program.cs`. Judge output must use the real stdout captured **before** `Judge.Run` redirects `Console.Out`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: runner process protocol`.

---

### Task 6: Execution service and problem endpoints

**Files:**
- Create: `src/InterviewPrep.Infrastructure/Execution/ProcessCodeExecutionService.cs`
- Create: `src/InterviewPrep.Infrastructure/Data/AppDbContext.cs`, `Entities.cs`
- Create: `src/InterviewPrep.Api/Endpoints/ProblemEndpoints.cs`
- Test: `tests/InterviewPrep.Api.Tests/ProblemEndpointsTests.cs`, `tests/InterviewPrep.Api.Tests/ExecutionServiceTests.cs`

**Interfaces:**
- Consumes: `RunRequest`/`RunResult` (Task 4), the runner protocol (Task 5), `ContentCatalog` (Task 2)
- Produces:
  - `interface ICodeExecutionService { Task<RunResult> RunAsync(RunRequest request, CancellationToken ct); }`
  - `ProcessCodeExecutionService` reads `Runner:Path` from config (default: `Path.Combine(AppContext.BaseDirectory, "InterviewPrep.Runner.dll")`). It kills the process tree after `TimeoutMs + 2000` and returns `TimeLimitExceeded`. A non-zero exit or unparseable stdout returns `Crashed` with stderr's first 2,000 chars in `Stdout`.
  - Entities (all in `AppDbContext`, created via `EnsureCreated()` at startup): `Submission { int Id; string ProblemId; string Code; RunStatus Status; DateTime CreatedUtc }`, `ReviewStateEntity`, `InterviewSession`, `SessionAnswer` (the last three are filled in Tasks 7 and 8; define them now so the schema is created once).
  - `GET /api/problems?section=` → `ProblemSummary[]` `{ id, title, section, pattern, difficulty, tags, solved }`
  - `GET /api/problems/{id}` → `ProblemDetail` `{ ...summary, descriptionMarkdown, starterCode, methodName, visibleTests: { name, args, expected }[], lastSubmissionCode? }` (never the reference solution or hidden test data)
  - `POST /api/problems/{id}/submit` `{ code }` → `RunResult` with `ActualJson`/`ExpectedJson` nulled for hidden tests; saves a `Submission`
  - `GET /api/problems/{id}/solution` → `{ code }`
- Test setup: the API test factory replaces the SQLite connection with an in-memory SQLite connection that is held open for the test's lifetime.

- [ ] **Step 1: Write failing tests:**
  - `Execution_InfiniteLoop_TimeLimitExceeded`: `while(true){}` with `TimeoutMs = 1000` → status `TimeLimitExceeded` in < 5 s.
  - `Execution_StackOverflow_Crashed`: unbounded recursion → `Crashed`.
  - `ListProblems_FiltersBySection`.
  - `GetProblem_DoesNotLeakSolutionOrHiddenTests`: the response JSON does not contain the solution text or the hidden test's expected value.
  - `Submit_CorrectCode_PassedAndMarkedSolved`: a following `GET /api/problems` shows `solved: true`.
  - `Submit_CompileError_Returns200WithDiagnostics`.
  - `Submit_UnknownProblem_404`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the service, the DbContext and the endpoints. `solved` = any `Submission` with `Status == Passed` for that id.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: sandboxed execution service and problem endpoints`.

---

### Task 7: Spaced-repetition question bank

**Files:**
- Create: `src/InterviewPrep.Core/Review/Sm2.cs`, `ReviewState.cs`, `ReviewGrade.cs`
- Create: `src/InterviewPrep.Api/Endpoints/CardEndpoints.cs`
- Test: `tests/InterviewPrep.Core.Tests/Sm2Tests.cs`, `tests/InterviewPrep.Api.Tests/CardEndpointsTests.cs`

**Interfaces:**
- Produces:
  - `enum ReviewGrade { Again = 0, Hard = 3, Good = 4, Easy = 5 }`
  - `record ReviewState(string CardId, double EaseFactor, int Repetitions, int IntervalDays, DateOnly DueDate)` with `static ReviewState New(string cardId, DateOnly today)` → EF 2.5, reps 0, interval 0, due today
  - `static ReviewState Sm2.Apply(ReviewState s, ReviewGrade g, DateOnly today)`: standard SM-2. With q = (int)g: if q < 3, reps = 0 and interval = 1; else interval = reps==0 ? 1 : reps==1 ? 6 : round(interval × EF) and reps++. EF += 0.1 − (5−q)(0.08 + (5−q)·0.02), floored at 1.3. Due = today + interval.
  - `GET /api/cards?topicId=&kind=` → cards with `{ id, topicId, kind, question, answerMarkdown, tags, difficulty, dueDate? }`
  - `GET /api/cards/due?topicId=&limit=20` → cards due on or before today (UTC), unseen cards included, ordered by DueDate and then card id
  - `POST /api/cards/{id}/review` `{ grade }` → updated `ReviewState`

- [ ] **Step 1: Write failing tests:**
  - `Sm2_FirstGood_Interval1_EF2_5`; `Sm2_SecondGood_Interval6`; `Sm2_ThirdGood_Interval15` (6 × 2.5).
  - `Sm2_Again_ResetsAndLowersEF`: from EF 2.5 → EF 1.7, reps 0, interval 1.
  - `Sm2_RepeatedAgain_EFFloor1_3`; `Sm2_Easy_RaisesEF_By0_1`.
  - API: `Review_ThenDue_CardNoLongerDueToday`; `Review_UnknownCard_404`; `Review_InvalidGrade_400`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement `Sm2`, map `ReviewStateEntity` ↔ `ReviewState`, and add the endpoints. Inject `TimeProvider` (tests use `FakeTimeProvider` from `Microsoft.Extensions.TimeProvider.Testing`).
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: SM-2 spaced repetition question bank`.

---

### Task 8: Mock interview sessions and progress

**Files:**
- Create: `src/InterviewPrep.Core/Sessions/SessionPlanner.cs`
- Create: `src/InterviewPrep.Api/Endpoints/SessionEndpoints.cs`, `ProgressEndpoints.cs`
- Test: `tests/InterviewPrep.Core.Tests/SessionPlannerTests.cs`, `tests/InterviewPrep.Api.Tests/SessionEndpointsTests.cs`

**Interfaces:**
- Consumes: `JobMatcher` (Task 3), `ContentCatalog`, entities (Task 6)
- Produces:
  - `static IReadOnlyList<QuestionCard> SessionPlanner.Pick(IReadOnlyList<QuestionCard> cards, IReadOnlyList<string> topicIds, int count, Random rng)`: round-robin over `topicIds` in order, with a random card from each topic and no duplicates. Topics with no cards remaining are skipped. If fewer than `count` cards exist, it returns all of them.
  - `POST /api/sessions` `{ topicIds?: string[], jobDescription?: string, questionCount: int (1..30, default 10), minutes: int (5..120, default 45) }`. When `jobDescription` is set, topics come from `JobMatch.StudyTopicIds`. When neither is set → 400. Response: `{ id, startedUtc, endsUtc, questions: { cardId, question, topicId }[] }`.
  - `POST /api/sessions/{id}/answers` `{ cardId, answerText, selfScore: 0..4 }` → `{ answerMarkdown }` (the model answer is revealed only after you answer). Answering after `endsUtc` is still accepted but flagged `late: true`.
  - `GET /api/sessions` (history) and `GET /api/sessions/{id}` → `{ ..., answers[], averageScore }`
  - `GET /api/progress` → `{ topics: { topicId, name, profileWeight, cardsTotal, cardsReviewed, dueToday, avgSelfScore? }[], problems: { section, solved, total }[], streakDays }`. `streakDays` = consecutive UTC days, up to today, with ≥ 1 review, submission or answer.

- [ ] **Step 1: Write failing tests:**
  - `Pick_RoundRobinAcrossTopics`, `Pick_NoDuplicates`, `Pick_FewerAvailable_ReturnsAll`, `Pick_TopicWithNoCards_Skipped`.
  - API: `CreateSession_FromJobDescription_UsesMatchedTopics`, `CreateSession_NoTopicsNoJd_400`, `Answer_RevealsModelAnswer`, `Answer_CardNotInSession_400`, `Progress_CountsReviewsAndSolved`, `Progress_StreakCountsConsecutiveDays`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement as specified.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: mock interview sessions and progress`.

---

### Task 9: IL Explorer backend

**Files:**
- Create: `src/InterviewPrep.Compilation/IlDisassembler.cs`
- Create: `src/InterviewPrep.Api/Endpoints/IlEndpoints.cs`
- Test: `tests/InterviewPrep.Runner.Tests/IlDisassemblerTests.cs`

**Interfaces:**
- Consumes: `CSharpCompiler.Compile` (Task 4)
- Produces:
  - `record IlMethod(string TypeName, string MethodName, string Il)`; `record IlResult(CompileDiagnostic[] Diagnostics, IlMethod[] Methods)`
  - `static IlResult IlDisassembler.Disassemble(string code, bool optimize)`: compile (no execution), then use `ICSharpCode.Decompiler.Disassembler.ReflectionDisassembler` over a `PEFile` to disassemble each method of each user type, **including compiler-generated nested types** (async state machines, closures, so the user can see them).
  - `POST /api/il` `{ code, optimize }` → `IlResult`

- [ ] **Step 1: Write failing tests:**
  - `Disassemble_SimpleAdd_ContainsAddOpcode`: the IL contains `add` and `ret`.
  - `Disassemble_AsyncMethod_IncludesStateMachineType`: a type name contains `<` and `>d__`.
  - `Disassemble_ReleaseVsDebug_Differ`: `nop` appears only in Debug.
  - `Disassemble_CompileError_ReturnsDiagnosticsNoMethods`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the disassembler and the endpoint.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: IL explorer backend`.

---

### Task 10: Angular scaffold, API client and dashboard

**Files:**
- Create: `web/` via `npx @angular/cli@21 new web --routing --style=scss --ssr=false --skip-git`
- Create: `web/proxy.conf.json`, `web/src/app/core/api.models.ts`, `api.service.ts`, `web/src/app/app.routes.ts`, `web/src/app/pages/dashboard/dashboard.component.ts`
- Test: `web/src/app/core/api.service.spec.ts`, `web/src/app/pages/dashboard/dashboard.component.spec.ts`

**Interfaces:**
- Consumes: every endpoint from Tasks 3, 6, 7, 8 and 9
- Produces:
  - `api.models.ts`: TypeScript interfaces mirroring each response record (same camelCase names as above), for example `RunResult`, `ProblemSummary`, `ProblemDetail`, `CardDto`, `JobMatch`, `SessionDto`, `ProgressDto`, `IlResult`.
  - `ApiService` (`providedIn: 'root'`, uses `HttpClient`) with methods returning `Observable<T>`: `getProgress()`, `getCards(topicId?, kind?)`, `getDueCards(topicId?, limit?)`, `reviewCard(id, grade)`, `getProblems(section?)`, `getProblem(id)`, `submit(id, code)`, `getSolution(id)`, `disassemble(code, optimize)`, `match(jobDescription)`, `createSession(req)`, `answer(sessionId, cardId, answerText, selfScore)`, `getSessions()`, `getSession(id)`.
  - Routes: `''` dashboard, `cards`, `problems` (query `section`), `problems/:id`, `il`, `job-match`, `interview/:id`. Shell nav links: Dashboard · Question Bank · Algorithms · .NET Internals · IL Explorer · Job Match.
- Dashboard: per-topic table (topic, CV strength 0–3, reviewed/total, due today) sorted by due desc; problems solved per section; streak; "Start review" button → `/cards`.

- [ ] **Step 1: Write failing tests:** `ApiService.submit posts to /api/problems/{id}/submit` (`HttpTestingController`); `Dashboard renders a row per topic and the streak` (with a stubbed `ApiService`).
- [ ] **Step 2:** Run `cd web; npx ng test --watch=false`. Expected: FAIL.
- [ ] **Step 3:** Implement the models, the service, the routes, the shell and the dashboard (signals plus `toSignal`).
- [ ] **Step 4:** Run the tests. Expected: PASS. Then run the API (`dotnet run --project src/InterviewPrep.Api`) and `npx ng serve --proxy-config proxy.conf.json`, and confirm the dashboard loads real data at `http://localhost:4200`.
- [ ] **Step 5:** Commit: `feat(web): scaffold, api client, dashboard`.

---

### Task 11: Question bank page

**Files:**
- Create: `web/src/app/pages/cards/cards.component.ts`, `web/src/app/shared/markdown.pipe.ts`
- Test: `web/src/app/pages/cards/cards.component.spec.ts`

**Interfaces:**
- Consumes: `getDueCards`, `getCards`, `reviewCard` (Task 10)
- Produces: `MarkdownPipe` (`name: 'markdown'`, uses `marked.parse`, output bound via `[innerHTML]`), which Tasks 12 and 13 reuse.
- Behavior: topic filter dropdown and a "Due" / "Browse all" toggle. Each card shows the question → "Show answer" → the markdown answer → four grade buttons (Again/Hard/Good/Easy, keyboard shortcuts 1–4) → next card. When nothing is due, the page shows "Nothing due — browse all cards or start a mock interview".

- [ ] **Step 1: Write failing tests:** `shows question, reveals answer on click`; `grade button calls reviewCard and advances`; `empty due list shows empty state`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then try it manually against the running API.
- [ ] **Step 5:** Commit: `feat(web): spaced-repetition question bank`.

---

### Task 12: Problems list and code editor page

**Files:**
- Create: `web/src/app/shared/code-editor.component.ts`, `web/src/app/pages/problems/problems.component.ts`, `web/src/app/pages/problem-detail/problem-detail.component.ts`
- Test: `problems.component.spec.ts`, `problem-detail.component.spec.ts`

**Interfaces:**
- Consumes: `getProblems`, `getProblem`, `submit`, `getSolution`, `MarkdownPipe`
- Produces: `CodeEditorComponent` (selector `app-code-editor`, `value = model<string>()`, `readOnly = input(false)`). It uses CodeMirror 6 `EditorView` with `StreamLanguage.define(csharp)` from `@codemirror/legacy-modes/mode/clike` and `oneDark`. Task 13 reuses it.
- List: the section comes from the query param (`algorithms` | `dotnet-internals`), with filters for difficulty, pattern and solved, shown as a table with a solved ✓ column.
- Detail: the markdown description on the left, the editor on the right (pre-filled with `lastSubmissionCode ?? starterCode`, drafts autosaved to `localStorage` under the key `draft:{id}`), and Run/Submit buttons. The results panel shows: status badge; compile diagnostics listed as `line:col message`; per-test pass/fail with actual vs expected (hidden tests show only ✓/✗); stdout; and a "Reveal solution" button behind a confirm dialog. While the judge runs, the button is disabled and shows a spinner (runs can take up to ~7 s).

- [ ] **Step 1: Write failing tests:** `list filters by difficulty`; `submit shows diagnostics for CompileError`; `hidden test shows no expected value`; `draft restored from localStorage`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then solve one sample problem end to end in the browser and submit an infinite loop, checking that TLE shows up and the UI recovers.
- [ ] **Step 5:** Commit: `feat(web): problems and judge UI`.

---

### Task 13: Job match, mock interview and IL Explorer pages

**Files:**
- Create: `web/src/app/pages/job-match/job-match.component.ts`, `web/src/app/pages/interview/interview.component.ts`, `web/src/app/pages/il-explorer/il-explorer.component.ts`
- Test: one `.spec.ts` per component

**Interfaces:**
- Consumes: `match`, `createSession`, `answer`, `getSession`, `disassemble`, `CodeEditorComponent`, `MarkdownPipe`
- Job match: a textarea and an "Analyze" button. Results show the coverage %, Strengths as chips coloured by profileWeight, Gaps as warning chips, and the ordered study list. A "Start mock interview" button (question count and minutes inputs) calls `createSession({ jobDescription })` and navigates to `/interview/:id`.
- Interview: a countdown to `endsUtc`, then one question at a time: an answer textarea, Submit, the revealed model answer, and a 0–4 self-score. Past the end time the countdown turns red but answering still works. The summary shows the average score and per-topic scores, with links to the topic's cards.
- IL Explorer: an editor (default sample: a simple class with a loop, an `async` method and a lambda), a Debug/Release toggle and a "Show IL" button. The output lists the methods grouped by type, each IL shown in a `<pre>`, plus compile diagnostics.

- [ ] **Step 1: Write failing tests:** `job match renders gaps and starts session`; `interview reveals model answer after submit`; `interview countdown turns late after end`; `il explorer toggles optimize flag in request`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then run the flow manually: paste a real .NET job ad → start an interview → answer 2 questions.
- [ ] **Step 5:** Commit: `feat(web): job match, mock interview, IL explorer`.

---

### Task 14: Seed content and content validation suite

**Files:**
- Create/replace: `content/topics.json`, `content/cards/*.json`, `content/problems/**` (the full seed set from the spec's "Minimum seed content")
- Test: `tests/InterviewPrep.Content.Tests/ContentTests.cs`

**Interfaces:**
- Consumes: `ContentLoader.Load`, `Judge.Run`, `CSharpCompiler.Compile`
- Content requirements (from the spec): every CV topic and gap topic in the spec appears in `topics.json` with synonyms that cover common JD spellings. ≥ 6 cards per CV topic, ≥ 130 in total, ≥ 15 behavioral cards in STAR format based on the CV achievements. ≥ 25 algorithm problems that cover every listed pattern, including 2 CV-flavoured optimization problems (pick-route TSP on a small grid, knapsack). ≥ 15 dotnet-internals problems from the spec's list. Each problem has ≥ 3 visible and ≥ 2 hidden tests, including edge cases (empty input, single element, large values).
- Content may be authored in parallel batches (one batch per topic group or problem pattern), as long as every batch passes the test suite below.

- [ ] **Step 1: Write failing tests**, each parameterized over the real `content/` via `TestCaseSource`:
  - `Content_LoadsWithoutErrors`.
  - `EveryCvTopic_HasAtLeast6Cards`; `TotalCards_AtLeast130`; `Behavioral_AtLeast15`.
  - `Algorithms_AtLeast25`; `DotnetInternals_AtLeast15`; `EachProblem_HasAtLeast3VisibleAnd2HiddenTests`.
  - `EachProblem_ReferenceSolutionPassesAllTests` (`Judge.Run` with `solution.cs` → `Passed`).
  - `EachProblem_StarterCodeCompiles` (`CSharpCompiler.Compile` → no diagnostics).
  - `JobMatcher_SampleDotNetJobAd_FindsCoreTopics`: a fixed sample ad in the test → strengths include csharp-language, aspnet-core-webapi, sql-databases.
- [ ] **Step 2:** Run `dotnet test tests/InterviewPrep.Content.Tests`. Expected: FAIL (counts).
- [ ] **Step 3:** Author the content until every test passes.
- [ ] **Step 4:** Run `dotnet test` (the whole solution). Expected: all PASS.
- [ ] **Step 5:** Commit: `content: seed question bank, algorithms and .NET internals`.

---

### Task 15: Single-command run and Docker packaging

**Files:**
- Modify: `src/InterviewPrep.Api/Program.cs` (static files and SPA fallback), `src/InterviewPrep.Api/InterviewPrep.Api.csproj`
- Create: `Dockerfile`, `.dockerignore`, `README.md`
- Test: `tests/InterviewPrep.Api.Tests/SpaFallbackTests.cs`

**Interfaces:**
- Produces: `UseDefaultFiles()` + `UseStaticFiles()` + `MapFallbackToFile("index.html")`, excluding `/api/*`, so unknown API routes still return 404. An MSBuild target `BuildWeb` runs on `Release` publish (`npm ci && npx ng build` in `web/`) and copies `web/dist/web/browser/**` to `wwwroot`. The Dockerfile is a multi-stage build: node:24 builds the web app, `mcr.microsoft.com/dotnet/sdk:10.0` publishes, and the runtime image is `mcr.microsoft.com/dotnet/aspnet:10.0` with volumes for `/app/data` and `/app/content`. The runner dll ships in the same publish output.

- [ ] **Step 1: Write failing tests:** `UnknownApiRoute_Returns404NotIndexHtml`; `ClientRoute_ReturnsIndexHtml` (the test places a stub `wwwroot/index.html`).
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. The README covers dev mode (two terminals), `dotnet publish -c Release`, `docker build -t interview-prep . && docker run -p 5080:5080 -v ./data:/app/data interview-prep`, and how to add content.
- [ ] **Step 4:** Run `dotnet test`; then `docker build` and `docker run`, open `http://localhost:5080`, and submit one problem successfully from inside the container.
- [ ] **Step 5:** Commit: `build: single-command run and docker image`.
