# UI Redesign, Grouped Question Bank & Soft Skills Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the interview-prep app a polished design system and dashboard, a section-first question bank, and a Soft Skills learning area with tracked lessons.

**Architecture:** Topics gain a `section` id backed by a new `content/sections.json`. New API endpoints expose section stats and soft-skills lessons, and lesson completion is stored in SQLite. The Angular app gets design tokens, light and dark themes, a sidebar shell, shared UI components, and new or redesigned pages built on them.

**Tech Stack:** Existing: .NET 10 Minimal API, EF Core SQLite, NUnit, Angular 21 with Vitest. New npm packages: `lucide-angular` (icons) and `@fontsource-variable/inter` (font), both bundled at build time.

**Spec:** `docs/superpowers/specs/2026-12-03-ui-redesign-soft-skills-design.md`

## Global Constraints

- All constraints from `docs/superpowers/plans/2026-12-02-interview-prep-app.md` still apply:
  - net10.0, nullable enabled, warnings as errors.
  - API on :5080, dev server on :4200 with an `/api` proxy.
  - NUnit; camelCase JSON with string enums.
  - Dates use `TimeProvider`; "today" is the local day and storage is UTC.
- No network calls at runtime. Fonts and icons come from npm and are bundled at build time.
- Schema uses `EnsureCreated` with no migrations. A new table requires deleting `data/interviewprep.db`; README already documents this.
- Mastery: a card counts as **mastered** when its ReviewState has `IntervalDays >= 6`. Section mastery % = `round(100 * mastered / totalCards)`, or 0 when totalCards is 0.
- Motion stays at or under 200 ms and is disabled under `prefers-reduced-motion: reduce`.
- Theme: `data-theme="dark"|"light"` on `<html>`. Dark is the default and the choice is persisted in `localStorage` under the key `theme`.
- Each main destination is reachable from the sidebar in one click. Study-mode keyboard shortcuts (Space/Enter to reveal, 1–4 to grade) keep working.
- Existing backend and web tests stay green, updated only where a contract deliberately changes (`Topic.Category` → `SectionId`; `/cards` → `/questions`).

## Review Focus

1. A topic referencing an unknown section id, or a duplicate section id, makes startup fail fast with the file path. Pinned in Task 1.
2. A section whose topics have no cards (gap topics only) shows 0 % mastery (never NaN) and an empty state rather than an error. Pinned in Tasks 2 and 7.
3. An unknown lesson id or a missing lesson markdown file returns 404 at runtime and fails at load time. Completing a lesson twice is idempotent. Pinned in Task 3.
4. The theme choice survives a reload. With no stored choice, the app follows `prefers-color-scheme`. Pinned in Task 5.
5. On a narrow viewport (< 900 px) the sidebar collapses to icons and the page content is never covered. Pinned in Task 5.

---

### Task 1: Sections content model

**Files:**
- Create: `content/sections.json`
- Create: `tests/InterviewPrep.Api.Tests/TestContent/sections.json`
- Create: `tests/InterviewPrep.Core.Tests/TestContent/sections.json`
- Modify:
  - `src/InterviewPrep.Core/Content/Models.cs` (Topic)
  - `src/InterviewPrep.Core/Content/ContentCatalog.cs`
  - `src/InterviewPrep.Infrastructure/Content/ContentLoader.cs`
  - `content/topics.json` and both TestContent `topics.json` files (`category` → `section`)
  - any code reading `Topic.Category`
- Test:
  - `tests/InterviewPrep.Core.Tests/ContentLoaderTests.cs`
  - `tests/InterviewPrep.Content.Tests/ContentTests.cs`

**Interfaces:**
- Produces:
  - `record Section(string Id, string Name, string Icon, string Description)`
  - `record Topic(string Id, string Name, string SectionId, string[] Synonyms, int ProfileWeight)`, with JSON property `section`
  - `ContentCatalog.Sections : IReadOnlyList<Section>` in file order
  - `Section? FindSection(string id)`, case-insensitive
  - `IReadOnlyList<Topic> TopicsInSection(string sectionId)`
- File format: `sections.json` is an ordered array of `{ id, name, icon, description }`. `icon` is a lucide icon name in kebab-case.

- [ ] **Step 1: Write failing tests**
  - `Load_TopicWithUnknownSection_Throws`: `ex.FilePath` ends with `topics.json`; `ex.Reason` contains `"unknown section"`.
  - `Load_DuplicateSectionId_Throws`
  - `Load_MissingSectionsFile_Throws`
  - `Load_ValidFixture_ExposesSectionsInOrder`
  - Content suite:
    - `Sections_MatchSpecMapping`: assert the exact topic → section mapping table from the spec, all 37 topics.
    - `EverySection_HasAtLeastOneTopic`
- [ ] **Step 2:** Run `dotnet test tests/InterviewPrep.Core.Tests tests/InterviewPrep.Content.Tests`. Expected: FAIL.
- [ ] **Step 3:** Implement the change.
  - Rewrite `content/topics.json` per the spec table: the topic ids stay the same and only the `category` → `section` value changes.
  - `sections.json` ids, in this order: dotnet, backend, api, database, architecture, web, ai, cloud-devops, domain, soft.
  - Icons: `code-2`, `server`, `plug`, `database`, `layers`, `globe`, `sparkles`, `cloud`, `factory`, `users`.
  - Write one-sentence descriptions.
  - Update the fixtures with a minimal two-section set.
- [ ] **Step 4:** Run `dotnet test` (whole solution). Expected: all PASS.
- [ ] **Step 5:** Commit: `feat(content): sections model and topic regrouping`.

---

### Task 2: Section stats API and section-filtered cards

**Files:**
- Create:
  - `src/InterviewPrep.Api/Endpoints/SectionEndpoints.cs`
  - `src/InterviewPrep.Api/Stats/CardStats.cs`
- Modify:
  - `CardEndpoints.cs`
  - `ProgressEndpoints.cs`
  - `Program.cs`
- Test:
  - `tests/InterviewPrep.Api.Tests/SectionEndpointsTests.cs`
  - additions to `CardEndpointsTests.cs` and `SessionEndpointsTests.cs` (progress)

**Interfaces:**
- Consumes: `ContentCatalog.Sections`, `TopicsInSection`, `ReviewStates` (Task 1).
- Produces:
  - `record SectionStatsDto(int Cards, int Reviewed, int Mastered, int DueToday, int MasteryPercent)`
  - `record SectionTopicDto(string Id, string Name, int ProfileWeight, SectionStatsDto Stats)`
  - `record SectionDto(string Id, string Name, string Icon, string Description, SectionTopicDto[] Topics, SectionStatsDto Stats)`
  - `GET /api/sections` → `SectionDto[]`, in file order, including `soft`.
  - `GET /api/sections/{id}` → `SectionDto`, or 404.
  - `GET /api/cards` and `GET /api/cards/due` accept `sectionId` (combinable with `topicId`; both are ANDed). An unknown sectionId returns 404.
  - `ProgressDto` gains `SectionProgressItemDto[] Sections`, where `record SectionProgressItemDto(string Id, string Name, string Icon, SectionStatsDto Stats)`.
  - `CardStats.Compute(IEnumerable<QuestionCard> cards, IReadOnlyDictionary<string, ReviewStateEntity> states, DateOnly today) -> SectionStatsDto` is the single implementation used by both endpoints.
  - "dueToday" means unseen cards plus cards with DueDate ≤ today, consistent with `/api/cards/due`.

- [ ] **Step 1: Write failing tests**
  - `Sections_ReturnsAllInOrderWithStats`
  - `Section_Unknown_404`
  - `Section_NoCards_MasteryZeroNotNaN`: the fixture needs a section whose only topic is a gap topic. Assert `cards == 0` and `masteryPercent == 0`.
  - `Mastery_CountsIntervalAtLeast6`: seed two review states, one with interval 6 and one with interval 1, then assert `mastered == 1`.
  - `DueCards_FilterBySection`
  - `Cards_UnknownSection_404`
  - `Progress_IncludesSections`
- [ ] **Step 2:** Run `dotnet test tests/InterviewPrep.Api.Tests`. Expected: FAIL.
- [ ] **Step 3:** Implement per the interfaces.
- [ ] **Step 4:** Run `dotnet test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(api): section stats and section-filtered cards`.

---

### Task 3: Soft-skills lessons backend

**Files:**
- Create:
  - `src/InterviewPrep.Core/Content/Lesson.cs`
  - `src/InterviewPrep.Api/Endpoints/LessonEndpoints.cs`
  - `content/soft-skills/lessons.json` plus 2 placeholder lessons. Task 4 writes the real ones.
  - the same structure under both TestContent folders
- Modify:
  - `ContentCatalog.cs`
  - `ContentLoader.cs`
  - `Infrastructure/Data/Entities.cs` and `AppDbContext.cs`
  - `ProgressEndpoints.cs`
  - `Program.cs`
- Test:
  - `ContentLoaderTests.cs`
  - `tests/InterviewPrep.Api.Tests/LessonEndpointsTests.cs`
  - `ContentTests.cs`

**Interfaces:**
- Produces:
  - `record Lesson(string Id, string Title, string Summary, int Minutes, int Order, string[] RelatedTopicIds, string Markdown)`
  - `ContentCatalog.Lessons`, ordered by `Order`
  - `Lesson? FindLesson(string id)`
  - File format: `content/soft-skills/lessons.json` is an array of everything except `markdown`. The markdown lives in `content/soft-skills/<id>.md`.
  - Loader validation fails, with the path, on any of: a missing `.md` file, a duplicate id, or a related topic id that is unknown.
  - Entity: `LessonProgress { string LessonId (key); DateTime CompletedUtc }`
  - Endpoints:
    - `GET /api/soft-skills/lessons` → `LessonSummaryDto[]`, where `{ id, title, summary, minutes, order, relatedTopicIds, completed: bool }`.
    - `GET /api/soft-skills/lessons/{id}` → `LessonDetailDto`: the summary plus `markdown`, `prevId?` and `nextId?`.
    - `POST /api/soft-skills/lessons/{id}/complete` → 204, idempotent.
    - `DELETE /api/soft-skills/lessons/{id}/complete` → 204.
    - Unknown id → 404.
  - `ProgressDto` gains `LessonProgressDto Lessons`, where `record LessonProgressDto(int Completed, int Total)`.
  - Lesson completion counts as activity for `streakDays`.
  - Content suite adds `Lessons_AtLeast12`, but under `[Ignore("Task 4 adds lessons")]` here. Task 4 removes the Ignore.

- [ ] **Step 1: Write failing tests**
  - Loader:
    - `Load_LessonMissingMarkdown_Throws`
    - `Load_LessonUnknownRelatedTopic_Throws`
    - `Load_DuplicateLessonId_Throws`
  - API:
    - `Lessons_ListOrderedWithCompletedFlag`
    - `Lesson_Detail_HasMarkdownAndNeighbours`
    - `Lesson_Unknown_404`
    - `Complete_Twice_Idempotent`
    - `Uncomplete_RemovesFlag`
    - `Progress_CountsLessons`
    - `Streak_CountsLessonCompletion`
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `dotnet test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(api): soft-skills lessons and completion tracking`.

---

### Task 4: Soft-skills lesson content

**Files:**
- Replace: `content/soft-skills/lessons.json` and `content/soft-skills/*.md`
- Test: `ContentTests.cs` (remove the Ignore on `Lessons_AtLeast12`)

**Interfaces:**
- Consumes: the lesson format from Task 3.

Write 12 lessons, in order:
1. star-storytelling
2. tell-me-about-yourself
3. non-technical-stakeholders
4. disagreement-and-conflict
5. feedback
6. leadership-and-influence
7. prioritisation-and-saying-no
8. thinking-aloud-and-i-dont-know
9. questions-for-the-interviewer
10. salary-and-offer-negotiation
11. remote-async-collaboration
12. product-thinking-for-engineers

Each lesson:
- 5–8 minutes of reading (about 600–1,000 words).
- Uses these sections, in this order:
  - `## Why it matters`
  - `## The framework`
  - `## Do` / `## Don't`
  - `## Phrases that work`
  - `## Practice prompts` (3 prompts)
- Has `relatedTopicIds` drawn from `behavioral` and `product-management`.
- Is original, generic writing. Personal claims about the owner are allowed only as explicit `[FILL IN: …]` prompts. Salary advice stays general and region-neutral (no specific figures).

- [ ] **Step 1:** Remove the Ignore and run `dotnet test tests/InterviewPrep.Content.Tests`. Expected: FAIL (count).
- [ ] **Step 2:** Author the lessons.
- [ ] **Step 3:** Run `dotnet test`. Expected: PASS.
- [ ] **Step 4:** Commit: `content: soft-skills lessons`.

---

### Task 5: Design system and app shell

**Files:**
- Modify:
  - `web/package.json`: add `lucide-angular` and `@fontsource-variable/inter`.
  - `web/src/styles.scss`: tokens and themes.
  - `web/src/app/app.html`, `app.ts`, `app.scss`: the shell.
  - `web/src/app/app.routes.ts`
- Create:
  - `web/src/app/core/theme.service.ts`
  - `web/src/app/shared/ui/{page-header,stat-tile,progress-ring,progress-bar,badge,empty-state,skeleton}.component.ts`
  - `web/src/app/pages/interviews/interviews.component.ts`: the session history list at `/interviews`.
- Test: one `*.spec.ts` per new component and service, plus an updated `app.spec.ts`.

**Interfaces:**
- Produces:
  - `ThemeService` (`providedIn: 'root'`)
    - `theme: Signal<'dark'|'light'>`
    - `toggle(): void`
    - On init it reads `localStorage['theme']`, falling back to `matchMedia('(prefers-color-scheme: light)')`, and sets `document.documentElement.dataset.theme`.
  - UI components (standalone, `OnPush`, signal inputs):
    - `app-page-header`: `title: string`, `subtitle?: string`, with a content slot for actions.
    - `app-stat-tile`: `label`, `value: string|number`, `icon?: string`, `hint?: string`, `tone?: 'default'|'good'|'warn'|'accent'`.
    - `app-progress-ring`: `percent: number` (clamped 0–100; NaN → 0), `size = 64`, `stroke = 6`, `label?`. It renders an SVG with `role="img"` and `aria-label="{percent}%"`.
    - `app-progress-bar`: `percent`, `tone?`.
    - `app-badge`: `tone`, plus content.
    - `app-empty-state`: `icon`, `title`, `message?`, plus a slot for an action.
    - `app-skeleton`: `lines = 3`.
  - Tokens in `styles.scss`, defined on `:root[data-theme=dark]` and `:root[data-theme=light]`:
    - Colors: `--bg`, `--surface`, `--surface-2`, `--border`, `--text`, `--text-muted`, `--accent`, `--accent-contrast`, `--good`, `--warn`, `--bad`.
    - Shape and depth: `--radius-sm`, `--radius-md`, `--radius-lg`, `--shadow-sm`, `--shadow-md`.
    - Spacing: `--space-1` … `--space-8`, on a 4 px base.
    - Typography: `--font-sans: 'Inter Variable', system-ui, …`.
  - Existing classes `.btn`, `.card` and `table` are restyled onto the tokens. Add `.btn-secondary` and `.btn-ghost`.
  - Shell:
    - Sidebar items, each with a lucide icon:
      - Dashboard `/`
      - Questions `/questions`
      - Soft Skills `/soft-skills`
      - Algorithms `/problems?section=algorithms`
      - .NET Internals `/problems?section=dotnet-internals`
      - IL Explorer `/il`
      - Job Match `/job-match`
      - Mock Interviews `/interviews`
    - A theme toggle sits in the sidebar footer.
    - Below 900 px the sidebar collapses to a 64 px icon rail, with labels shown as `title` tooltips, and content shifts beside it rather than under it.
  - Routes:
    - `questions` and `questions/:sectionId`, as placeholders until Task 7.
    - `soft-skills` and `soft-skills/:lessonId`, as placeholders until Task 8.
    - `interviews`.
    - `cards` → `redirectTo: 'questions'`.
  - `ApiService` and `api.models.ts` gain:
    - `getSections()`, `getSection(id)`
    - `getCards`/`getDueCards` with `sectionId`
    - `getLessons()`, `getLesson(id)`, `completeLesson(id)`, `uncompleteLesson(id)`
    - Models mirroring Tasks 2–3: SectionDto, SectionStatsDto, SectionTopicDto, LessonSummaryDto, LessonDetailDto, plus `ProgressDto.sections` and `ProgressDto.lessons`.

- [ ] **Step 1: Write failing specs**
  - `ThemeService` defaults to dark, honours stored `light`, follows `prefers-color-scheme` when nothing is stored, and `toggle` persists the choice.
  - `ProgressRing` clamps 120 → 100 and NaN → 0, and sets its aria-label.
  - `App` renders 8 sidebar links with the hrefs above, and the theme toggle flips `data-theme`.
  - `/cards` redirects to `/questions`.
  - `Interviews` lists sessions newest first, each linking to `/interview/:id`, with an empty state when there are none.
  - `ApiService.getDueCards` sends `sectionId`.
- [ ] **Step 2:** Run `cd web; npx ng test --watch=false`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and `npx ng build`.
  - Expected: PASS, with the initial bundle within budget. Raise the budget warning to 600 kB if Inter pushes it over, and say so in the report.
  - Manually check both themes and a 800 px viewport in the browser.
- [ ] **Step 5:** Commit: `feat(web): design system, themes and sidebar shell`.

---

### Task 6: Dashboard redesign

**Files:**
- Modify: `web/src/app/pages/dashboard/*`
- Test: `dashboard.component.spec.ts`

**Interfaces:**
- Consumes:
  - `getProgress()`, which now includes `sections` and `lessons`.
  - `getSessions()`.
  - `getProblems()` (for "next unsolved problem").
  - `getLessons()` (for "next lesson").
  - The shared UI components from Task 5.

Layout, top to bottom:
1. Page header: "Good {morning|afternoon|evening}" (by local hour), with a streak badge.
2. Four KPI `app-stat-tile`s: Due today; Cards mastered (sum over technical sections); Problems solved (x / y across both sections); Lessons completed (x / y).
3. **Up next** panel with three action rows. Each row is hidden when there is nothing to do.
   - "Review N due cards" → `/questions` study of all due.
   - "Next problem: {title}" (first unsolved; algorithms first) → `/problems/:id`.
   - "Continue lesson: {title}" (first incomplete) → `/soft-skills/:id`.
4. **Readiness by section**: a grid of cards, one per technical section (excluding `soft`). Each card shows an icon, a name, an `app-progress-ring` with mastery %, "due N" and "N cards", and links to `/questions/:id`.
5. Two columns: **Recent mock interviews** (last 5; link "See all" → `/interviews`) and **Problems** (progress bars per problem section).

Every block has a skeleton while loading. The existing API-down error state is kept.

- [ ] **Step 1: Write failing specs**
  - The greeting depends on the hour (fake `Date`).
  - Four tiles show the right values.
  - Up-next rows hide when there is nothing to do.
  - The readiness grid excludes `soft` and links to `/questions/:id`.
  - The error state shows when progress fails.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and the build. Expected: PASS. Then check visually in the browser.
- [ ] **Step 5:** Commit: `feat(web): redesigned dashboard`.

---

### Task 7: Section-first question bank

**Files:**
- Create:
  - `web/src/app/pages/questions/questions.component.ts` (section grid)
  - `web/src/app/pages/questions/section.component.ts` (`/questions/:sectionId`)
  - `web/src/app/pages/questions/study.component.ts`
- Modify:
  - `app.routes.ts`
  - Move the flashcard logic from `pages/cards/` into `study.component.ts`, keeping its behaviour and tests; delete `pages/cards/`.
- Test: specs for all three components. Port the existing cards specs to `study.component.spec.ts`.

**Interfaces:**
- Consumes: `getSections()`, `getSection(id)`, `getDueCards({sectionId?, topicId?})`, `getCards(...)` and `reviewCard`.
- Routes:
  - `questions` → grid.
  - `questions/:sectionId` → section.
  - `questions/study` with query params `section?`, `topic?`, `mode=due|all`. Declare it before `:sectionId`.
- Grid:
  - One card per technical section (`soft` excluded), in API order.
  - Each card shows the icon, name, description, "{cards} questions", a "due {n}" badge, and a mastery progress bar.
  - The page header has a "Study all due" button.
- Section page:
  - Header with the icon, name and mastery ring.
  - Buttons "Study due in section" and "Browse section".
  - Topic rows: name, CV strength badge (0 → "gap", 1–3 dots), reviewed/total bar, due count, "Study" button.
  - Topics with 0 cards show "No questions yet — gap topic" and have no Study button.
  - Unknown section → empty state with a link back.
- Study:
  - The existing flashcard UX (reveal, grade 1–4, browse/due, progress "n / N", end and empty states), restyled.
  - The header shows a breadcrumb: Questions › {Section} › {Topic?}.
  - The empty state links to `/job-match`, as before.

- [ ] **Step 1: Write failing specs**
  - The grid excludes `soft` and links each card to `/questions/:id`.
  - A section with 0 cards renders the gap message and has no Study button.
  - Study passes `sectionId` to `getDueCards`.
  - All previously existing cards behaviours still pass under the study component.
  - `/cards` redirect still works.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and the build. Expected: PASS. Then check the flow manually.
- [ ] **Step 5:** Commit: `feat(web): section-first question bank`.

---

### Task 8: Soft Skills pages

**Files:**
- Create:
  - `web/src/app/pages/soft-skills/soft-skills.component.ts`
  - `web/src/app/pages/soft-skills/lesson.component.ts`
- Test: specs for both.

**Interfaces:**
- Consumes:
  - `getLessons`, `getLesson`, `completeLesson`, `uncompleteLesson`.
  - `getSection('soft')` for the practice stats.
  - The `markdown` pipe.
- Hub `/soft-skills`:
  - Hero with a title, a one-line intro, and an `app-progress-ring` for lessons completed.
  - A "Practice behavioral questions" button → `/questions/study?section=soft&mode=due`.
  - A lesson grid in order. Each card shows its number, title, summary, "{minutes} min", and a completed check.
  - The "Continue" CTA points to the first incomplete lesson.
- Lesson `/soft-skills/:lessonId`:
  - A reading layout with max width 72ch.
  - Header with the title, minutes, and a completed badge.
  - Rendered markdown.
  - A sticky footer with "Mark as complete" / "Completed ✓ (undo)" and Prev / Next buttons.
  - "Practice related questions" → `/questions/study?topic=<first related>&mode=all`.
  - Unknown lesson → empty state.

- [ ] **Step 1: Write failing specs**
  - The hub lists lessons in order with completed checks.
  - Continue points to the first incomplete lesson.
  - The lesson renders markdown.
  - Complete calls the API and flips the badge; undo reverts it.
  - Prev / Next navigate.
  - An unknown id shows the empty state.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and the build. Expected: PASS. Then check manually.
- [ ] **Step 5:** Commit: `feat(web): soft skills hub and lesson reader`.

---

### Task 9: Polish the remaining pages

**Files:**
- Modify the pages problems, problem-detail, job-match, interview and il-explorer (html/scss/ts) to use the page-header, badges, progress, empty-state and skeleton components, plus the tokens.
- Remove the duplicated problem title: the description markdown's leading `# H1` is stripped when it equals the problem title (a helper in problem-detail).
- Test: update the existing specs and add one for the title de-duplication.

**Interfaces:**
- Consumes: Task 5's UI components and tokens.
- Requirements:
  - No behaviour changes. Existing specs pass, with selector updates only.
  - Every page has an `app-page-header`. Loading states use `app-skeleton`. Empty states use `app-empty-state`.
  - Status badges (Passed/Failed/…) use `app-badge` tones.
  - Code and IL blocks are readable in both themes. The CodeMirror theme switches with `ThemeService.theme()`: `oneDark` for dark, the default for light.

- [ ] **Step 1: Write a failing spec:** `problem-detail strips leading H1 equal to title`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement the restyle and the helper.
- [ ] **Step 4:** Run `npx ng test --watch=false`, `npx ng build` and `dotnet test`. Expected: all PASS. Then do a manual pass of all pages in both themes.
- [ ] **Step 5:** Commit: `feat(web): polish remaining pages on the design system`.
