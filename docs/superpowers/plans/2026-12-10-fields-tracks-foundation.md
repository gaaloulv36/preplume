# Fields (Tracks) Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A Field (track) layer above sections. Users pick a field, and questions, study, interviews, Job Match, the dashboard and the nav follow it. A shared Core is always included. XP and ranks stay global.

**Architecture:**
- `content/tracks.json` lists the fields, and each section gets a `track` (`core` is reserved).
- The API gains `GET /api/tracks` and an optional `track` filter on the content endpoints. Without the filter, behaviour is unchanged.
- The web app stores the chosen field in localStorage, sends it to the API, and adapts the UI.
- The demo interceptor mirrors the API.

**Tech Stack:** .NET 10, NUnit; Angular 21 + Vitest; Node scripts.

**Spec:** `docs/superpowers/specs/2026-12-10-fields-tracks-foundation-design.md`

## Global Constraints
- **Track ids:** `software` (ready; features `codeJudge`, `ilExplorer`), plus `mechanical`, `electrical` and `marketing` (all `coming-soon`, no features). `core` is reserved and is not in tracks.json.
- **Section tracks:** the 10 IT sections are `software`, and the `soft` section is `core`.
- **Loader rejects:**
  - a section with a missing or unknown track
  - a feature outside `{codeJudge, ilExplorer}`
  - a ready-track count other than exactly 1
  - duplicate track ids
- **The `track` filter:**
  - Without it, every existing endpoint behaves exactly as today.
  - With it, results are the track's sections plus core.
  - An unknown or coming-soon track returns 400.
  - Rewards and ranks are never filtered.
- **Storage:** the selected field lives in localStorage key `preplume:field`, wrapped in try/catch. An unknown or non-ready stored value falls back to the only ready field. No DB change.
- **UI:** tokens only, accent tokens per field. It must work at 375 px, on the tablet rail, and in both themes. The normal build stays free of demo code, and the Angular budgets are respected.
- Never commit `content/cards/behavioral.json`.

## Review Focus
1. Existing users (no stored field) see the picker once. Software is pre-selected, and their progress is intact.
2. An interview session created before tracks existed still opens and works.
3. Direct URLs to /problems or /il in a field without codeJudge show the guard page, not an error.
4. A field switch while on a section page that does not belong to the new field goes to the dashboard.
5. Demo parity: the same filters and 400s, and the picker works in the demo.

---

### Task 1: Tracks in content, API and demo data

**Files:**
- Content: `content/tracks.json` (new), `content/sections.json`
- Core: `Models.cs` (`Track` record, `Section.Track`), `ContentLoader.cs`, `ContentCatalog.cs`
- API: `TrackEndpoints.cs` (new); the `track` filter in the Section, Card (list and due), Progress, Session-create and Match endpoints
- Tests: test fixtures, API tests, content tests
- Demo: `scripts/build-demo-data.mjs` (+test), `web/src/app/demo/demo-api.interceptor.ts` (+spec)
- Web: `web/src/app/core/api.models.ts` (`Track` type), `api.service.ts` (optional `track` param on the affected calls)

**Interfaces:**
- `record Track(string Id, string Name, string Icon, string Accent, string Description, string[] Features, TrackStatus Status)` with `enum TrackStatus { Ready, ComingSoon }`. JSON uses `"ready"` and `"coming-soon"`.
- `GET /api/tracks` returns `TrackDto[]`: the Track fields plus `cardCount` and `dueCount` (computed over the track and core; 0 for coming-soon tracks).
- `ContentCatalog.SectionIdsFor(string trackId)` returns the track's sections plus core.
- Web:
  - `type TrackStatus = 'ready' | 'coming-soon'`
  - `interface Track { id; name; icon; accent; description; features: string[]; status; cardCount; dueCount }`
  - `api.tracks()`
  - an optional `track?: string` on `sections()`, `cards()`, `dueCards()`, `progress()`, `createSession()` and `match()`

- [ ] **Failing tests:**
  - Loader: each rejection rule.
  - Content: every section has a valid track, and `soft` is core.
  - API, for each filtered endpoint:
    - no track gives the same result as before;
    - `software` gives the IT sections plus soft;
    - `mechanical` returns 400 (coming soon);
    - an unknown track returns 400.
  - API: `/api/tracks` shape and counts; rewards are unaffected.
  - Demo: the catalog has tracks and section tracks, and the interceptor matches the API filtering and 400s.
- [ ] RED run.
- [ ] Implement.
- [ ] Green: dotnet test, node --test, ng test, both builds, and the checker.
- [ ] Commit `feat: fields (tracks) in content and API`.

### Task 2: Field picker, switcher and adaptive UI

**Files:**
- Web:
  - `core/field.service.ts` (new; signals)
  - `pages/field-picker/*` (new; route `/welcome`)
  - `shared/ui/field-switcher.component.ts` (new)
  - `shared/ui/not-in-field.component.ts` (new)
  - `app.html`, `app.ts`, `app.routes.ts` (first-run redirect and code-tool guard)
  - dashboard, questions, section, study, interviews, job-match (pass the field and reload on change)
  - `styles.scss` (field accent tokens)
  - specs for each of the above
- Docs: `README.md` tagline and a fields note; `docs/architecture.md` tracks section

**Interfaces:**
- `FieldService`:
  - `tracks: Signal<Track[]>`
  - `current: Signal<Track | null>`
  - `hasChosen: Signal<boolean>`
  - `select(id: string): void` (persists the choice and redirects as the Review Focus requires)
  - `has(feature: string): boolean`
- `canMatch` guard:
  - It sends to `/welcome` on first run.
  - `/problems*` and `/il` render `<app-not-in-field>` when the feature is missing.

Steps:
- [ ] **Failing tests:**
  - FieldService persistence, fallback and try/catch.
  - Picker: shown on first run; the coming-soon fields are disabled; choosing one stores it and goes to the dashboard.
  - Switcher: lists the fields; disabled items; switching refetches; the section-page redirect.
  - Nav: hides Algorithms, .NET Internals and IL Explorer without the features.
  - The guard page renders.
  - The dashboard shows the field name, and XP stays global.
  - The pages send `track`.
- [ ] RED run.
- [ ] Implement.
- [ ] Green on all suites and both builds. Manual check at 375 px, on the tablet rail, and in both themes.
- [ ] Commit `feat(web): field picker, switcher and adaptive navigation`.
