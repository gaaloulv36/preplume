# Interview Prep

A local, single-user interview preparation app. No accounts, no LLM calls, no network access at runtime.

- **Dashboard**: readiness by section, due cards, streak, up-next suggestions, recent mock interviews and problem progress.
- **Three pillars**
  - **Sectioned question bank**: concept, technical and behavioral cards grouped into sections, with per-section mastery and spaced-repetition review (SQLite keeps your progress). Study a section, a topic, or everything due.
  - **Soft Skills lessons**: short markdown lessons (negotiation, STAR stories and more) that you can mark complete; progress shows on the dashboard.
  - **Coding problems** in C#: write a solution in the browser, hit Submit, and a judge runs your code in a separate process with a timeout (not a security sandbox: it has your user's rights) and checks the tests (5 s budget per run).
  - **.NET internals problems** alongside the algorithm set.
- **Job match**: paste a job description and get the topics, cards and problems to focus on.
- **Mock interview**: timed sessions drawn from the cards, with self-rating, plus a history of past sessions.
- **Dark/light theme**: toggle in the sidebar; dark is the default and the choice is remembered in the browser.
- **IL Explorer**: compile a C# snippet and inspect the generated IL.

## Prerequisites

- .NET 10 SDK
- Node 24 (npm 11)

## Dev mode (two terminals)

```powershell
# terminal 1: API on http://localhost:5080
dotnet run --project src/InterviewPrep.Api

# terminal 2: Angular dev server (proxies /api to :5080)
cd web
npm ci        # first time only
npx ng serve
```

Open http://localhost:4200.

## Production run (single process)

`dotnet publish -c Release` builds the Angular app (`npm ci` + `ng build`) and ships it as the API's `wwwroot`, so one process serves both UI and API.

```powershell
dotnet publish src/InterviewPrep.Api -c Release -o publish
cd publish
$env:Content__Root = "..\content"
$env:ConnectionStrings__Default = "Data Source=..\data\interviewprep.db"
dotnet InterviewPrep.Api.dll --urls http://localhost:5080
```

Open http://localhost:5080. Use `-p:SkipWebBuild=true` to skip the web build when `wwwroot` is already populated.
Defaults (`../../content`, `../../data/interviewprep.db`) are relative to the API project directory, so the overrides above are needed when running from a publish folder elsewhere.

## Docker

Docker Desktop must be running.

```powershell
docker build -t interview-prep .
docker run -p 5080:5080 -v ${PWD}/data:/app/data interview-prep
```

Then open http://localhost:5080. On Linux the host `./data` directory must be writable by the container user (APP_UID 1654): run `sudo chown 1654 ./data`, or use a named volume instead (`-v interviewprep-data:/app/data`).

"Today" and the streak use the local day. Containers run in UTC unless you set a time zone, e.g. `-e TZ=Africa/Tunis`.

The image runs as a non-root user, bundles `content/`, and keeps the SQLite database in the `/app/data` volume.

## Tests

```powershell
dotnet test
cd web
npx ng test --watch=false
```

## Adding content

All content lives in `content/` and is validated on startup (bad content stops the app) and by tests.

- **Topics**: `content/topics.json`, an array of `{ id, name, section, profileWeight, synonyms[] }` (`section` must be an id from `content/sections.json`, an ordered array of `{ id, name, icon, description }`). Synonyms drive job-match keyword detection.
- **Sections**: `content/sections.json`, an ordered array of `{ id, name, icon, description }`. Each topic's `section` references one of these ids.
- **Soft skills lessons**: `content/soft-skills/lessons.json`, an array of `{ id, title, summary, minutes, order, relatedTopicIds[] }`, plus one `content/soft-skills/<id>.md` body per lesson. Ids are kebab-case and `relatedTopicIds` must be existing topic ids.
- **Cards**: `content/cards/<topic-id>.json`, one file per topic, each an array of `{ id, kind, question, answerMarkdown, difficulty, tags[] }`. `kind` is `Concept`, `Technical` or `Behavioral`; `difficulty` is `Easy`, `Medium` or `Hard`. Card ids must be unique.
- **Problems**: `content/problems/<set>/<problem-id>/` (sets: `algorithms`, `dotnet-internals`) containing
  - `problem.json`: `title`, `pattern`, `difficulty`, `tags`, `methodName`, optional `orderInsensitive`, and `tests[]` of `{ name, args[], expected, hidden }`
  - `description.md`: statement, constraints, examples
  - `starter.cs`: stub `Solution` class shown in the editor
  - `solution.cs`: reference solution that must pass every test

Kebab-case ids, valid section and topic references, and the lesson files are all validated. Validate your additions with:

```powershell
dotnet test tests/InterviewPrep.Content.Tests
```

## Important notes

1. **No migrations.** The schema is created with `EnsureCreated()`. The `LessonProgress` table is added automatically to older databases at startup. For any other schema change, delete `data/interviewprep.db` and restart; this resets your review progress.
2. **Behavioral answers are templates.** `content/cards/behavioral.json` contains `[FILL IN]`, `[CONFIRM]` and `[TEMPLATE]` markers. Replace them with your real experience before rehearsing.
