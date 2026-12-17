# Architecture

Preplume is a single-user web app: an ASP.NET Core Minimal API (.NET 10) serves JSON to an Angular 21 single-page app. In production the API also serves the built SPA from `wwwroot`, so one process runs everything. At runtime the API connects only to its PostgreSQL database on Neon.

```
 Browser (Angular SPA) ──/api──▶ InterviewPrep.Api ──▶ ContentCatalog (read-only, from content/)
                                      │            └──▶ AppDbContext (PostgreSQL on Neon: your progress)
                                      ├──▶ Compilation (Roslyn compile, IL disassembly)
                                      └──▶ child process: InterviewPrep.Runner (runs your code)
```

## Solution layout

| Project | Responsibility |
|---|---|
| `src/InterviewPrep.Core` | Pure domain, no I/O: content records (`Section`, `Topic`, `QuestionCard`, `CodingProblem`, `Lesson`), `ContentCatalog`, `JobMatcher`, SM-2 scheduler (`Sm2`), `SessionPlanner`, judge contracts (`RunRequest`, `RunResult`). |
| `src/InterviewPrep.Compilation` | Roslyn compilation of user code (`CSharpCompiler`) and IL disassembly (`IlDisassembler`, ICSharpCode.Decompiler). |
| `src/InterviewPrep.Runner` | Console process: reads one `RunRequest` from stdin, runs the tests in a collectible `AssemblyLoadContext`, writes one `RunResult` to stdout. |
| `src/InterviewPrep.Infrastructure` | `ContentLoader` (validates every content file, fails fast with the path), EF Core `AppDbContext` + migrations, `DatabaseConnection`, `ProcessCodeExecutionService` (spawns and supervises the runner). |
| `src/InterviewPrep.Api` | Minimal API endpoints, stats (`CardStats`), static SPA hosting. |
| `web/` | Angular 21 standalone app: pages, shared UI components, design tokens, theme service. |
| `tests/*` | NUnit suites: Core, Runner (judge), Api (integration via `WebApplicationFactory`), Content (validates the real `content/`). |

Project and namespace names keep the original `InterviewPrep.*` prefix; the product brand is **Preplume**.

## The code judge

1. The API receives a submission and builds a `RunRequest` (code, method name, test cases, timeout).
2. `ProcessCodeExecutionService` starts `dotnet InterviewPrep.Runner.dll`, writes the request to stdin, and reads stdout/stderr through bounded buffers (so a flood of output can't exhaust memory).
3. The runner compiles with Roslyn (a separate syntax tree holds global usings, so diagnostics keep your line numbers), loads the assembly into a collectible context, invokes `Solution.<Method>` per test, awaits `Task`/`ValueTask` results, and compares JSON (optionally order-insensitive).
4. The whole run has a 5 s budget plus grace. On timeout the process tree is killed and the result is `TimeLimitExceeded`; a crash such as a stack overflow becomes `Crashed`.
5. Hidden tests return pass/fail only.

This is process isolation with a timeout, **not** a security sandbox: user code runs with your user's rights. The connection string is removed from its environment, but do not let other people submit code.

## Data

- **Content** (version-controlled, read-only): `content/` — sections, topics, cards, lessons, problems. Loaded once at startup into `ContentCatalog`. See [content-guide.md](content-guide.md).
- **Progress** (PostgreSQL on Neon, schema managed by EF Core migrations; see [0001](decisions/0001-neon-postgres.md)):

| Table | Holds |
|---|---|
| `ReviewStates` | SM-2 state per card (ease, interval, repetitions, due date, last review). |
| `Submissions` | Every judge submission (problem, code, status, time). |
| `Sessions`, `SessionQuestions`, `SessionAnswers` | Mock interviews, their ordered questions, your answers and self-scores. |
| `UserSettings` | The field each user chose. No row until they choose one. |
| `LessonProgress` | Completed soft-skills lessons. |
| `XpEvents` | Append-only XP ledger for Mythic Ranks: one row per reward with an idempotency `Key` that is unique per user, `Kind`, `Xp`, `OccurredUtc`. Totals, today's XP and the rank are sums over it, so ranks never drop. Rows with `backfill:` keys credit progress that predates the ledger; a zero-XP row records a reward deliberately withheld. |

Every row has a `UserId`, and keys are unique per user. Two independent checks keep users apart:

1. `AppDbContext` filters every query by the current user (`ICurrentUser`) and refuses to save other users' rows.
2. PostgreSQL row-level security compares `UserId` with `app.user_id`, which `UserSessionInterceptor` sets whenever a connection opens. The app's login cannot bypass it and only has the permissions each table needs.

The current user is the `sub` of a Neon Auth token (`SignedInUser`). `NeonAuthentication` checks its EdDSA signature, issuer, audience and expiry, and a fallback policy requires a confirmed email address on every endpoint except `/api/health` and `/api/config`. A new endpoint is therefore protected unless it opts out. Tokens last 15 minutes, so one already issued stays valid that long after signing out.

In the web app, `AuthService` restores the session and keeps the token in memory, and `authInterceptor` adds it to API calls.

Storage is UTC, while "today" (due cards, streaks, daily goal) is the user's day: the browser sends its time zone in `X-Time-Zone`, and `UserClock` falls back to the server's zone.

A card counts as **mastered** when its review interval reaches 6 days or more; section mastery % = mastered / total cards.

## HTTP API

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/progress` | Dashboard data: per-topic and per-section stats, problems, lessons, streak. |
| GET / PUT | `/api/settings` | The user's chosen field: `{ fieldId }`, null until they choose. |
| GET | `/api/sections`, `/api/sections/{id}` | Sections with their topics and mastery stats. |
| GET | `/api/cards?topicId&sectionId&kind` | Cards (filters combine). |
| GET | `/api/cards/due?topicId&sectionId&limit` | Due and unseen cards, oldest first. |
| POST | `/api/cards/{id}/review` | Grade a card (`Again`/`Hard`/`Good`/`Easy`). Response adds `reward`. |
| GET | `/api/soft-skills/lessons`, `/api/soft-skills/lessons/{id}` | Lessons, with markdown and neighbours. |
| POST / DELETE | `/api/soft-skills/lessons/{id}/complete` | Mark a lesson complete (200 with `{ reward }`) or undo (204). |
| GET | `/api/problems?section`, `/api/problems/{id}` | Problem list and detail (no hidden test data). |
| POST | `/api/problems/{id}/submit` | Run your code through the judge. Response adds `reward` on a first pass. |
| GET | `/api/problems/{id}/solution` | Reference solution (explicit reveal). |
| POST | `/api/il` | Compile and disassemble a snippet (Debug/Release). |
| POST | `/api/match` | Job-description match: strengths, gaps, study list. |
| POST / GET | `/api/sessions`, `/api/sessions/{id}`, `/api/sessions/{id}/answers` | Mock interviews. Posting an answer returns `{ answerMarkdown, reward }`. |
| GET | `/api/rewards` | Mythic Ranks summary: total and today's XP, daily goal, rank, next rank, progress %, Zeus stars, last 10 XP events. |
| GET | `/api/ranks` | The whole rank ladder, ascending by `minXp` (for the Ranks page). |

The four write endpoints above (card review, problem submit, lesson complete, session answer) return an optional `reward` (`{ xpGained, totalXp, leveledUp, rank }`, or `null` when nothing was earned). Awarding is best effort: if recording XP fails, the action itself still succeeds and `reward` is `null`. XP rules live in `XpRules` (Core); a review pays only for a card that was due before the review, and mock-interview XP needs a real answer (20+ characters) and, for the finish bonus, 3+ questions all answered.

## Fields (tracks)

A **field** (internally a *track*) sits above sections. `content/tracks.json` lists them with an icon, an accent token, a description, feature flags (`codeJudge`, `ilExplorer`) and a status (`ready` or `coming-soon`); each section in `sections.json` names its track, and the reserved track `core` (Soft Skills) is shown in every field.

- **API.** `GET /api/tracks` returns the tracks with card and due counts. An optional `?track=` filters `/api/sections`, `/api/cards`, `/api/cards/due`, `/api/progress`, `POST /api/sessions` and `POST /api/match` to that field plus core; no `track` means every field (the old behaviour), and an unknown or coming-soon track is a 400. Rewards and ranks are never filtered. The demo interceptor mirrors this.
- **Selection.** `FieldService` (web) saves the chosen id to the user's account (`UserSettings`, through `GET`/`PUT /api/settings`) and falls back to the first ready field when the stored one is unknown or not ready. Until `/api/tracks` answers, `trackId` is null and pages send no field-scoped request; they load once the stored id is confirmed ready (or replaced by the fallback), so a stale id never causes a 400 and one field never flashes another field's data. If the tracks fail to load, pages show their error state. A user without a `UserSettings` row has not chosen yet, so `fieldChosenGuard` sends them to `/welcome`. The demo has no accounts and keeps the choice in `localStorage` (`preplume:field`).
- **First run.** Until a field is stored, a `canMatch` guard sends every route to `/welcome`, a full-screen picker (coming-soon fields shown but disabled).
- **Switcher.** A menu button under the sidebar brand (icon-only on the tablet rail) following the ARIA menu-button pattern: focus moves into the menu, arrow keys/Home/End skip disabled fields, Escape or a choice returns focus to the button. Switching keeps the page and pages re-fetch with the new `track`; a code tool the new field lacks, or a section outside it, goes to the dashboard.
- **Adaptive UI.** Algorithms and .NET Internals need `codeJudge`, IL Explorer needs `ilExplorer`: the nav hides them otherwise, and `/problems*` and `/il` render `<app-not-in-field>` through a feature `canMatch` guard. The dashboard hero names the field and its stats are field-scoped; XP, rank, streak and daily goal stay global. Field accents (`--field-violet|orange|yellow|pink`) appear only on the switcher, picker cards and the dashboard hero.

## Frontend

- **Shell**: sidebar with the field switcher under the brand, grouped into Study, Practice and Career, which collapses to an icon rail below 900 px; dark/light theme via `data-theme` on `<html>` (`ThemeService`, applied before first paint).
- **Design system**: tokens in `web/src/styles.scss` (colours, spacing, radii, shadows, typography with Inter Variable); shared components in `web/src/app/shared/ui/` (page header, stat tile, progress ring/bar, badge, empty state, skeleton, icon via lucide-angular).
- **Pages**: field picker (`/welcome`, first run and "Change field"), dashboard, questions (section grid → section → study), soft skills (hub → lesson), problems and problem detail (CodeMirror 6 editor, follows the theme), IL explorer, job match, mock interviews (history + session); `/problems*` and `/il` fall back to a "not part of this field" page when the field lacks the feature.
- **Patterns**: each page loads with a `{ data, error }` + `catchError` state and guards against stale responses; heavy pages (editor, study, lessons) are lazy-loaded routes.
