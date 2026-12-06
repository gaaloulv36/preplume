# Mythic Ranks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add XP, a Greek-myth rank ladder (Mortal → Zeus ★n), a daily goal, XP toasts and a rank-up celebration. They work in the local app and in the GitHub Pages demo.

**Architecture:** An append-only `XpEvents` ledger has unique keys, so XP is idempotent and monotonic. Pure `RankLadder`/`XpRules` live in Core, and the ladder itself is content (`content/ranks.json`). Write endpoints award XP and return an optional `reward`, and `GET /api/rewards` serves the state. The Angular UI shows it, and the demo interceptor mirrors it with a localStorage ledger.

**Tech Stack:** .NET 10, EF Core SQLite, NUnit; Angular 21 + Vitest; Node scripts.

**Spec:** `docs/superpowers/specs/2026-12-06-mythic-ranks-design.md` (the ladder table, XP rules table and API shapes are binding).

## Global Constraints

- The rank ladder and XP rules are exactly the spec tables. Beyond Zeus (9,000 XP), add one star per additional 3,000 XP.
- Each XP event key pays at most once (a unique index on `Key`). XP never decreases, and the rank never drops.
- "Today" is the local day via `TimeProvider` (the same rule as the streak). Storage is UTC.
- The daily goal is 50 XP. The bonus +10 has key `daily:{localDate}`. The bonus itself counts toward `todayXp` but cannot re-trigger.
- Existing response contracts stay compatible: `reward` is an added nullable field. The only status change is lesson complete: 204 → 200 with a body.
- `DatabaseBootstrap` adds the `XpEvents` table and its unique index to older databases (`CREATE TABLE/INDEX IF NOT EXISTS`). Backfill runs once, idempotently, at startup.
- UI uses design tokens only. Toast and dialog motion is ≤ 200 ms and off under `prefers-reduced-motion`. The dialog is keyboard-accessible (focus trap, Esc closes).
- The demo build mirrors every rewards behaviour. The normal build stays free of demo code.
- Existing tests stay green (update only the lesson-complete 204 assertion).

## Review Focus

1. A double-submit or double-click on the same action (review twice the same day, submit an already-solved problem, re-complete a lesson). It must pay once, and no 500 on a unique-key race. Pinned in Task 2.
2. Crossing several ranks with one big reward (for example, backfill from Mortal to Hermes). It reports `leveledUp` with the final rank, and the dialog shows only the final rank. Pinned in Tasks 1 and 3.
3. Midnight boundary: XP earned at 23:59 and 00:01 local counts on different days, and the daily goal resets. Pinned in Task 2 (FakeTimeProvider with a local zone).
4. Exactly at a threshold (150 XP gives Hero, 149 gives Mortal) and far beyond Zeus (stars). Pinned in Task 1.
5. Rewards API down or failing. The dashboard rank hero shows a quiet fallback and the rest of the dashboard still works. Pinned in Task 3.

---

### Task 1: Ranks content and core rules

**Files:**
- Create: `content/ranks.json`
- Create: `src/InterviewPrep.Core/Rewards/{Rank.cs,RankLadder.cs,XpRules.cs}`
- Modify: `ContentCatalog.cs`, `ContentLoader.cs` (load and validate `ranks.json`), and both TestContent fixtures (add `ranks.json`)
- Test: `tests/InterviewPrep.Core.Tests/{RankLadderTests.cs,XpRulesTests.cs}`, `ContentLoaderTests.cs`, `ContentTests.cs`

**Interfaces:**
- `record Rank(string Id, string Name, string Title, int MinXp, string Icon, string Lore)`
- `ContentCatalog.Ranks : IReadOnlyList<Rank>`, ordered by `MinXp`
- `record RankStatus(Rank Rank, Rank? NextRank, int Stars, int ProgressPercent)`
- `static RankStatus RankLadder.Evaluate(IReadOnlyList<Rank> ranks, int totalXp)`
  - Rank = the highest rank with `MinXp <= totalXp`.
  - Below Zeus: `NextRank` is the following rank and `Stars` is 0. ProgressPercent = floor(100·(xp−cur.MinXp)/(next.MinXp−cur.MinXp)).
  - At or beyond the last rank: `NextRank` is null and Stars = (xp − last.MinXp) / 3000. ProgressPercent is progress toward the next star.
- `static class XpRules`: each method returns `(string Key, int Xp, string Kind)`:
  - `Review(string cardId, string grade, DateOnly localDay)`: Again 0, Hard 2, Good 5, Easy 5. An Again result returns xp 0, and the caller skips it.
  - `Mastered(string cardId)` → 10
  - `Solved(string problemId, Difficulty d)` → 40 / 60 / 90
  - `Lesson(string lessonId)` → 25
  - `Answer(Guid sessionId, string cardId)` → 8
  - `SessionDone(Guid sessionId)` → 20
  - `DailyGoal(DateOnly localDay)` → 10
  - `const int DailyGoalXp = 50`, `const int StarXp = 3000`
- Loader validation for `ranks.json`:
  - ≥ 1 rank; unique ids;
  - first rank `minXp == 0`; `minXp` strictly increasing;
  - non-empty name, title, icon and lore.
- Ladder content is exactly the spec table (ids: `mortal, hero, demigod, hermes, hephaestus, apollo, artemis, poseidon, athena, zeus`), with original lore of 1–2 sentences each.

- [ ] **Step 1:** Write failing tests:
  - `Evaluate_149_Mortal`
  - `Evaluate_150_Hero`
  - `Evaluate_ProgressPercent` (for example, 275 XP gives Hero at 50 %)
  - `Evaluate_9000_Zeus_0Stars_NextNull`
  - `Evaluate_15500_Zeus_2Stars`
  - `Evaluate_BigJump_ReportsFinalRank`
  - an XpRules key/xp case for every rule
  - loader rejects: `minXp` not increasing, first rank not 0, duplicate id
  - the content test asserts exactly the 10 spec ranks with their thresholds
- [ ] **Step 2:** Run `dotnet test`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `dotnet test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(rewards): rank ladder content and XP rules`

---

### Task 2: XP ledger, awarding, backfill and rewards API

**Files:**
- Create: `src/InterviewPrep.Infrastructure/Data/XpEvent.cs` (entity) and `src/InterviewPrep.Api/Rewards/{XpService.cs,RewardEndpoints.cs}`
- Modify:
  - `AppDbContext.cs`: `DbSet<XpEvent> XpEvents`, with a unique index on `Key`.
  - `DatabaseBootstrap.cs`: create the table and index if they don't exist.
  - `Program.cs`: register `XpService`, then run backfill after `EnsureSchema`.
  - `CardEndpoints.cs`, `ProblemEndpoints.cs`, `LessonEndpoints.cs`, `SessionEndpoints.cs`
- Test: `tests/InterviewPrep.Api.Tests/RewardsTests.cs` (+ updated lesson-complete status test)

**Interfaces:**
- `XpEvent { long Id; string Key; string Kind; string? SourceId; int Xp; DateTime OccurredUtc }`
- `record RewardDto(int XpGained, int TotalXp, bool LeveledUp, RankDto Rank)`
- `record RankDto(string Id, string Name, string Title, string Icon, string Lore, int MinXp)`
- `record RecentXpDto(string Kind, int Xp, DateTime OccurredUtc, string Label)`
- `record RewardsDto(int TotalXp, int TodayXp, int DailyGoal, bool DailyGoalMet, RankDto Rank, RankDto? NextRank, int ProgressPercent, int Stars, RecentXpDto[] Recent)`
- `XpService` (scoped):
  - `Task<RewardDto?> AwardAsync(IEnumerable<(string Key,int Xp,string Kind,string? SourceId)> items, CancellationToken ct)`
    - Inserts every item that is new and has xp > 0. Items whose key already exists are skipped, and a `DbUpdateException` from a unique-key race counts as already awarded.
    - If today's total crosses 50 for the first time, it also awards `DailyGoal(today)`.
    - It returns `null` when nothing new was earned. Otherwise it returns XP gained (including the goal bonus), the new total, `leveledUp` (rank or stars increased) and the final rank.
  - `Task<RewardsDto> GetAsync(CancellationToken ct)`
  - `Task BackfillAsync(CancellationToken ct)`
    - Keys: `backfill:mastered:{cardId}`, `backfill:solved:{problemId}`, `backfill:lesson:{lessonId}`, `backfill:answer:{sessionId}:{cardId}`, `backfill:session:{sessionId}`.
    - It uses the original timestamps (`LastReviewedUtc`, `CreatedUtc` of the first Passed submission, `CompletedUtc`, `AnsweredUtc`). It doesn't award daily goals, and it's idempotent.
    - The live keys from XpRules and the backfill keys must not double-pay the same achievement. Before awarding a live event, the service also treats `backfill:{rest}` as existing (for example, `solved:x` is skipped if `backfill:solved:x` exists).
- Endpoint changes:
  - `POST /api/cards/{id}/review` → `ReviewResponse(... the existing ReviewState fields ..., RewardDto? Reward)`.
    - Awards `Review` (skipped for Again).
    - Also awards `Mastered` when the new interval is ≥ 6 and the previous one was < 6.
  - `POST /api/problems/{id}/submit` → `SubmitResponse(... the existing RunResult fields ..., RewardDto? Reward)`. On `Passed`, awards `Solved`.
  - `POST /api/soft-skills/lessons/{id}/complete` → `200 { reward }` (`LessonCompleteResponse(RewardDto? Reward)`).
  - `POST /api/sessions/{id}/answers` → `AnswerResponse(string AnswerMarkdown, RewardDto? Reward)`.
    - Awards `Answer`.
    - When every session question is answered, also awards `SessionDone`.
  - `GET /api/rewards` → `RewardsDto`. `recent` holds the last 10 events, newest first, each with a human label (for example "Solved Two Sum", "Mastered a card", "Daily goal reached").

- [ ] **Step 1:** Write failing tests in `RewardsTests`:
  - `Rewards_Empty_IsMortalZero`
  - `Review_Good_Gives5_OncePerDay`: a second review the same day gives `reward == null`.
  - `Review_Again_GivesNothing`
  - `Review_ReachingInterval6_GivesMastered10_Once`
  - `Submit_FirstPass_Medium_Gives60_SecondPassNothing`
  - `Submit_Failed_GivesNothing`
  - `LessonComplete_Returns200_Gives25_ReCompleteNothing_UndoKeepsXp`
  - `Answer_Gives8_LastAnswerAddsSessionDone20`
  - `DailyGoal_CrossingFifty_AddsBonusOnce`
  - `DailyGoal_ResetsAtLocalMidnight` (FakeTimeProvider with a UTC+10 zone)
  - `LevelUp_CrossingHero_ReportsLeveledUpTrue`
  - `ConcurrentDuplicateAward_PaysOnce` (two parallel `AwardAsync` calls with the same key)
  - `Backfill_AwardsExistingProgress_Idempotent_NoDoublePayWithLiveKeys`
  - `Bootstrap_AddsXpEventsToOldDb` (drop the table, re-run the bootstrap)
- [ ] **Step 2:** Run `dotnet test`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `dotnet test`. Expected: PASS, 0 warnings.
- [ ] **Step 5:** Commit: `feat(rewards): XP ledger, awarding, backfill and rewards API`

---

### Task 3: Rank UI

**Files:**
- Create: `web/src/app/core/rewards.service.ts` (+spec)
- Create: `web/src/app/shared/ui/{xp-toast,level-up-dialog,rank-emblem}.component.ts` (+specs)
- Create: `web/src/app/pages/ranks/ranks.component.ts` (+spec)
- Create: `web/src/app/pages/dashboard/rank-hero.component.ts` (+spec)
- Modify:
  - `api.models.ts`, `api.service.ts`: `getRewards()`, plus the `reward` fields on the review, submit, lesson-complete and answer responses.
  - `app.html` / `app.ts`: sidebar rank chip, plus a global toast and dialog host.
  - `app.routes.ts`: lazy route `ranks`.
  - `icon.component.ts`: add `user`, `shield`, `swords`, `feather`, `hammer`, `sun` (if missing), `crosshair`, `waves`, `brain`, `zap`, `trophy`.
  - The study, problem-detail, lesson and interview pages: pass every response's `reward` to `RewardsService.handle(reward)`.

**Interfaces:**
- `RewardsService` (root):
  - `state: Signal<RewardsDto | null>`
  - `refresh(): void`
  - `handle(reward: RewardDto | null | undefined): void`
    - When `reward` is null, it does nothing.
    - Otherwise it shows the toast "+{xpGained} XP", updates the state optimistically, then calls `refresh()`.
    - When `leveledUp`, it opens the level-up dialog with `reward.rank`.
  - `toast: Signal<{ xp: number; id: number } | null>`
  - `levelUp: Signal<RankDto | null>`
  - `dismissLevelUp(): void`
- Rank hero (dashboard top):
  - Emblem, then the rank name and title, then the XP bar "{total} / {next.minXp} XP" (or "Zeus ★{stars}").
  - Daily goal ring "{todayXp}/50", plus the existing streak.
  - A link to `/ranks`.
  - Its own skeleton and its own quiet error state. It never blocks the dashboard.
- Sidebar chip:
  - A small emblem with the rank name; in the collapsed rail, the emblem alone with a title.
  - Links to `/ranks`.
- Ranks page:
  - The ladder as a vertical timeline. Reached ranks are highlighted; locked ranks are dimmed, with their XP needed.
  - The current rank is marked, and each rank shows its lore.
  - A "Recent XP" list.
- Toast: bottom-right, ≤ 2.5 s, `role="status"`, multiple toasts merge.
- Level-up dialog:
  - `role="dialog"`, `aria-modal`.
  - Big emblem, "You ascended to {name}", the title and the lore.
  - A "Continue" button. It traps focus and closes on Esc.

- [ ] **Step 1:** Write failing specs:
  - `RewardsService.handle(null)` does nothing.
  - `handle` with xp shows the toast and calls refresh.
  - `handle` with `leveledUp` sets `levelUp`.
  - The hero renders the bar and the daily ring, and a failing `getRewards` shows the fallback without breaking the dashboard.
  - The Ranks page marks the current rank and lists 10 ranks.
  - The dialog closes on Esc and returns focus.
  - The study page passes `reward` to the service after grading.
  - The interview answer passes `reward`.
- [ ] **Step 2:** Run `cd web; npx ng test --watch=false`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and `npx ng build`. Expected: PASS. Then manually run the API and the dev server, grade a card (toast), and cross into Hero (dialog).
- [ ] **Step 5:** Commit: `feat(web): mythic rank hero, ranks page, XP toasts and level-up dialog`

---

### Task 4: Mirror rewards in the public demo

**Files:**
- Modify:
  - `scripts/build-demo-data.mjs` (+test): include `ranks` from `content/ranks.json`.
  - `web/src/app/demo/demo-api.interceptor.ts` (+spec)
  - `web/src/app/demo/demo-store.ts` (+spec): key `preplume-demo:xp`.
- Create: `web/src/app/demo/logic/{rank-ladder.ts,xp-rules.ts}` (+specs): TypeScript ports with the same rules as Task 1.

**Interfaces:**
- The interceptor serves `/api/rewards` and adds `reward` to the review, submit, lesson-complete and answer responses.
  - It uses the same keys, daily goal and level-up rules as Task 2.
  - Demo submit never passes, so it never awards `Solved`.
- The store's xp ledger is `Record<string /*key*/, { kind, xp, occurredUtc, sourceId? }>`. Corrupt JSON resets it.

- [ ] **Step 1:** Write failing specs:
  - the rank-ladder ports mirror the Task 1 cases;
  - an interceptor review gives a reward and a second review the same day gives null;
  - lesson complete returns 200 with a reward;
  - `/api/rewards` sums the ledger;
  - the daily goal bonus is paid once;
  - corrupt xp storage resets;
  - the catalog script outputs 10 ranks.
- [ ] **Step 2:** Run `node --test scripts/*.test.mjs` and `npx ng test --watch=false`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run them again. Expected: PASS. Then build the demo (`node scripts/build-demo-data.mjs content web/demo-data/catalog.json` and `npx ng build --configuration demo`), serve it with `node scripts/serve-demo.mjs`, and check: grade a card, see the toast, see the rank hero.
- [ ] **Step 5:** Commit: `feat(demo): mythic ranks in the public demo`
