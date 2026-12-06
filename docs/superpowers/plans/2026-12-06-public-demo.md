# Public Demo on GitHub Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Host the Preplume web app on free GitHub Pages from the same `gaaloulv36/preplume` repo (which becomes public), as a static demo that runs without the .NET API.

**Architecture:**
- A Node script turns `content/` into one `catalog.json`.
- An Angular `demo` build configuration swaps in a provider that registers an HTTP interceptor. The interceptor answers every `/api/*` call in the browser, using TypeScript ports of the backend rules and `localStorage`.
- A GitHub Actions workflow builds the demo and deploys it to Pages.
- Personal behavioral content leaves the repo (and its history) before the repo goes public.

**Tech Stack:** Node 24 (no extra deps), Angular 21 + Vitest, GitHub Actions (`actions/upload-pages-artifact`, `actions/deploy-pages`).

**Spec:** `docs/superpowers/specs/2026-12-06-public-demo-design.md`. The owner amended it: no separate repo, host from `preplume`, make it public, erase `content/cards/behavioral.json` from history, and rewrite the commit author email to the GitHub no-reply address.

## Global Constraints

- The normal build (`ng build`) and the real app's behaviour are unchanged. Demo code ships only in the `demo` configuration; the normal configuration's provider file is an empty array.
- The demo is served at `https://gaaloulv36.github.io/preplume/`, so the demo build uses `baseHref` `/preplume/`. Deep links work through `404.html`, a copy of `index.html`.
- No network calls besides fetching the app's own static files. Demo state lives in `localStorage` under keys prefixed `preplume-demo:`.
- Demo rules match the backend exactly:
  - SM-2: grades Again=0, Hard=3, Good=4, Easy=5. q<3 gives reps 0 and interval 1. Otherwise the interval is 1, then 6, then round(interval×EF), rounding midpoints away from zero. EF += 0.1 − (5−q)(0.08 + (5−q)·0.02), floored at 1.3.
  - A card is mastered when its interval is ≥ 6 days. Due = unseen or dueDate ≤ local today.
  - JobMatcher: case-insensitive term regex `(?<![\w#+.])TERM(?![\w#+])` over each topic's name and synonyms. Strengths are hits with weight > 0 and gaps are hits with weight 0, both ordered by mentions descending. StudyTopicIds are ordered by mentions descending, then weight ascending, then `behavioral` is appended. Coverage = round(100·strengths/(strengths+gaps)).
  - SessionPlanner: round-robin over the topics with a random card per topic and no duplicates.
- Submit and IL Explorer in the demo return a clear notice and never fake a pass. Reveal solution returns a 404-style "not available in the demo".
- `content/cards/behavioral.json` is private. It is gitignored and never committed or bundled. The app and tests must work with or without it.

## Review Focus

1. A first visit with empty `localStorage`. Expected: the dashboard shows 0 progress, with no errors. Pinned in Task 3.
2. Corrupt or old JSON in `localStorage`. Expected: it is ignored and reset, never a crash. Pinned in Task 3.
3. A deep link reload such as `/preplume/questions/database` on Pages. Expected: it loads via `404.html`. Pinned in Task 3 (build check).
4. Behavioral cards missing (a fresh clone or the Pages build). Expected: the content tests and the app still pass, and the behavioral topic shows "No questions yet". Pinned in Task 1.
5. Job-ad spellings ("C#", ".NET", "ASP.NET Core", "K8s"). Expected: the same hits as the backend. Pinned in Task 2.

---

### Task 1: Make behavioral content private and scrub personal references

**Files:**
- Modify:
  - `.gitignore`: add `content/cards/behavioral.json`.
  - `tests/InterviewPrep.Content.Tests/ContentTests.cs`: behavioral minimums apply only when the file exists.
  - `content/cards/product-management.json`: the "Interview tip" that cites the owner's 40% result becomes a generic prompt with `[FILL IN: …]`.
  - `docs/superpowers/specs/2026-12-02-interview-prep-design.md`: remove the CV file name and personal achievements. Describe the profile generically ("a .NET / AI engineer's CV").
  - `README.md` and `docs/content-guide.md`: note that behavioral cards are private, local-only, and optional.
- Run: `git rm --cached content/cards/behavioral.json`. The file stays on disk.
- Test: `ContentTests.cs`

**Interfaces:**
- `Behavioral_AtLeast15` uses `Assume.That(File.Exists(<content>/cards/behavioral.json))`, so it is inconclusive when the file is absent.
- `EveryCvTopic_HasAtLeast6Cards` exempts the `behavioral` topic when that file is absent.

- [ ] **Step 1:** Add the tests `ContentWithoutBehavioralFile_StillValid`. They copy `content/` to a temp dir without `behavioral.json`, then load it and run the count rules that apply. Expected: they FAIL against the current rules.
- [ ] **Step 2:** Implement. Run `dotnet test`. Expected: PASS both with the file present (the local machine) and in the temp copy without it.
- [ ] **Step 3:** Commit: `chore: keep behavioral answers private and scrub personal references`.

---

### Task 2: Demo catalog script and backend-rule ports

**Files:**
- Create:
  - `scripts/build-demo-data.mjs` (Node, no deps) and `scripts/build-demo-data.test.mjs` (`node --test`)
  - `web/src/app/demo/logic/{sm2,job-matcher,session-planner,card-stats}.ts` with a `.spec.ts` for each
- Modify: `.gitignore` (add `web/demo-data/`)

**Interfaces:**
- `node scripts/build-demo-data.mjs <contentRoot> <outFile>` writes `catalog.json`:
  - `{ sections, topics, cards, lessons, problems }`
  - `lessons` includes `markdown`.
  - `problems[]` holds the summary fields plus `descriptionMarkdown`, `starterCode`, `methodName` and `visibleTests: {name,args,expected}[]`. It never includes `hidden` tests or `solution.cs`.
  - Cards come from every `cards/*.json` except `behavioral.json`, which is never read.
  - Field names match `web/src/app/core/api.models.ts` (camelCase).
- `sm2.ts`:
  - `type ReviewState = { cardId: string; easeFactor: number; repetitions: number; intervalDays: number; dueDate: string /* YYYY-MM-DD */ }`
  - `newState(cardId: string, today: string): ReviewState`
  - `applySm2(s: ReviewState, grade: 'Again'|'Hard'|'Good'|'Easy', today: string): ReviewState`
- `job-matcher.ts`: `matchJob(topics: Topic[], text: string | null): JobMatch` (the `JobMatch` model from `api.models.ts`).
- `session-planner.ts`: `pickCards(cards: Card[], topicIds: string[], count: number, random: () => number): Card[]`
- `card-stats.ts`:
  - `computeStats(cards: Card[], states: Record<string, ReviewState>, today: string): SectionStatsDto`
  - `localToday(now: Date): string`

- [ ] **Step 1: Write failing tests**
  - Script:
    - The output has no `hidden: true` tests and no `referenceSolution`/`solution` keys.
    - With `cards/behavioral.json` present in a fixture dir, no behavioral cards are in the output.
    - Counts match the input.
  - SM-2:
    - first Good → interval 1, EF 2.5
    - second Good → 6
    - third Good → 15
    - Again from EF 2.5 → EF 1.7
    - floor at 1.3
    - Easy → +0.1
  - Matcher: `"We need C# / .NET 8, ASP.NET Core Web API, CI/CD and K8s."` with the fixture topics from the backend `JobMatcherTests` gives the same strengths, the gaps `[kubernetes]`, and coverage 75. Empty text gives `studyTopicIds ['behavioral']`.
  - Planner:
    - round-robin order
    - no duplicates
    - fewer cards than requested returns all of them
  - Stats:
    - mastery counts interval ≥ 6
    - 0 cards gives 0%, not NaN
    - unseen cards count as due
- [ ] **Step 2:** Run `node --test scripts/` and `cd web; npx ng test --watch=false`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same commands. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(demo): catalog export and client-side ports of backend rules`.

---

### Task 3: Demo interceptor, demo build and Pages workflow

**Files:**
- Create:
  - `web/src/app/demo/demo-api.interceptor.ts` (+spec)
  - `web/src/app/demo/demo-store.ts` (+spec)
  - `web/src/app/demo/demo-banner.component.ts`
  - `web/src/app/demo/demo.providers.ts`, which exports `demoProviders` registering the interceptor and the `DEMO_MODE` token
  - `web/src/app/demo/no-demo.providers.ts`: `export const demoProviders = []`
  - `.github/workflows/pages.yml`
- Modify:
  - `web/src/app/app.config.ts`: spread `demoProviders`, imported from `./demo/no-demo.providers`.
  - `web/angular.json`: a `demo` configuration with:
    - `fileReplacements` of `no-demo.providers.ts` → `demo.providers.ts`
    - `baseHref: "/preplume/"`
    - asset `{ glob: "catalog.json", input: "demo-data", output: "demo-data" }`
    - `outputPath: "dist/demo"`, production optimisations
  - `web/src/app/app.html`: show `<app-demo-banner>` when `DEMO_MODE` is true.
  - `README.md`: a "Live demo" link.

**Interfaces:**
- The interceptor handles every `ApiService` route (see `web/src/app/core/api.service.ts`):
  - It loads `demo-data/catalog.json` once, relative to the base href, and returns the same DTO shapes as the backend.
  - It returns `HttpErrorResponse` 404 for unknown ids, mirroring the API.
- `/api/problems/{id}/submit` returns a `RunResult` with status `Crashed` and an empty tests list. Its stdout is "The code judge runs only in the full Preplume app (dotnet run). This public demo can't execute C#."
- `/api/il` returns `{ diagnostics: [{line:0,column:0,message:"IL Explorer needs the full Preplume app — not available in the demo."}], methods: [] }`.
- `/api/problems/{id}/solution` returns 404.
- `DemoStore` (`localStorage`, keys `preplume-demo:reviews`, `preplume-demo:lessons`, `preplume-demo:sessions`):
  - Each key is a typed get/set. Invalid JSON resets that key to the empty value.
- Banner text: "Demo — progress is saved in this browser only. The code judge and IL Explorer need the full app." The banner can be dismissed for the session.
- `pages.yml`:
  - Runs on push to `main` and on `workflow_dispatch`.
  - Permissions: `pages: write`, `id-token: write`, `contents: read`.
  - Steps:
    1. checkout
    2. setup-node 24
    3. `node scripts/build-demo-data.mjs content web/demo-data/catalog.json`
    4. `cd web && npm ci && npx ng build --configuration demo`
    5. copy `dist/demo/browser/index.html` to `404.html`
    6. `actions/upload-pages-artifact` (path `web/dist/demo/browser`)
    7. `actions/deploy-pages`

- [ ] **Step 1: Write failing specs**
  - The interceptor serves `/api/sections` with stats from the catalog.
  - A review persists, then a reload shows the card as not due.
  - Lesson complete and undo persist.
  - Session create, then answer, then get.
  - Match returns strengths.
  - Submit returns the demo notice, never `Passed`.
  - An unknown problem returns 404.
  - Empty `localStorage` gives a valid progress response with zeros (Review Focus 1).
  - Corrupt store JSON is reset (Review Focus 2).
- [ ] **Step 2:** Run `npx ng test --watch=false`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests (PASS) and `npx ng build` (normal; no demo code in the bundle). Then generate the catalog, run `npx ng build --configuration demo`, and serve `dist/demo/browser` locally under `/preplume/` (for example `npx http-server`, or a tiny Node static server with a 404 fallback). Click through every page, including a deep-link reload.
- [ ] **Step 5:** Commit: `feat(demo): in-browser demo build and GitHub Pages workflow`.

---

### Controller steps (not delegated; destructive or outward-facing, all approved by the owner)

1. Back up `content/cards/behavioral.json` outside the repo.
2. Fetch `origin/feat/ui-redesign` locally. Rewrite all branches to:
   - remove `content/cards/behavioral.json` from every commit;
   - scrub personal lines from historical versions of the 2026-12-02 spec and product-management.json;
   - change the author and committer email `the personal gmail address` → `<id>+gaaloulv36@users.noreply.github.com`.
   Then verify that no personal strings remain in any commit, and force-push `main` and `feat/ui-redesign`.
3. Set `git config user.email` to the no-reply address for this repo.
4. `gh repo edit --visibility public --accept-visibility-change-consequences`. Enable Pages with `build_type=workflow`. Push, watch the workflow run, then verify the live site.
