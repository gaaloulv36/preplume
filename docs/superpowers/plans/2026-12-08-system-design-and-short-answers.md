# System Design Section + Short Answers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every question card a required `shortAnswer` ("Say this"), shown first when a card is revealed. Add a System Design section of original cards covering the top problems from *System Design Interview*.

**Architecture:**
- Content first: Task 1 writes `shortAnswer` into every existing card file. System.Text.Json ignores the extra field until Task 2 makes it part of the model.
- Task 2 adds the field end to end: Core model, loader validation, the API DTOs, the "Say this" UI and the demo catalog.
- Task 3 adds the new section, its two topics and about 25 cards.

**Tech Stack:** .NET 10, NUnit; Angular 21 + Vitest; Node scripts.

**Spec:** `docs/superpowers/specs/2026-12-08-system-design-and-short-answers-design.md`

## Global Constraints

- `shortAnswer` is required, non-empty and ≤ 400 characters. The content tests also require 10–80 words.
- Each `shortAnswer` is 2–3 sentences, spoken style, and consistent with its full answer. It must not over-simplify into something wrong.
- Behavioral short answers use only `[FILL IN: …]`/`[CONFIRM: …]` markers for personal facts. `content/cards/behavioral.json` is private and gitignored: edit it locally, never commit or bundle it.
- System design content is original writing. The book chooses only *which* problems to cover. Do not copy its sentences, tables or diagrams. Standard industry facts are fine.
- New section: id `system-design`, name "System Design", placed right after `architecture` in `content/sections.json`, icon `network`. Topics:
  - `system-design-fundamentals` ("System Design Fundamentals", weight 2)
  - `system-design-cases` ("System Design Problems", weight 1)
- Card ids: `sdf-NN` and `sdc-NN`. Each case card's full answer follows the spec's 6-part outline in 250–500 words.
- Existing tests stay green, updated only where the contract deliberately changes. The normal build stays free of demo code.

## Review Focus

1. A card with a missing or empty `shortAnswer`, or one over 400 characters, makes startup fail fast with the file path. Pinned in Task 2.
2. Short answers that contradict their full answer. The content review spot-checks them; the controller dispatches an accuracy reviewer for Tasks 1 and 3.
3. On a phone (≤ 375 px), the "Say this" box wraps and fits, and long markdown below it still scrolls inside code blocks. Pinned in Task 2 (manual check at mobile width).
4. A mock interview model answer shows the short answer too. Pinned in Task 2.
5. Job Match recognises "system design", "distributed systems" and "scalability" without false hits on ordinary prose. Pinned in Task 3 (the matcher content tests).

---

### Task 1: Short answers for existing cards

**Files:**
- Modify: every `content/cards/*.json` file (add `"shortAnswer"` after `"question"` on each card).
- Modify locally only: `content/cards/behavioral.json`.
- Create: `scripts/check-short-answers.mjs` (+ `scripts/check-short-answers.test.mjs`).

**Interfaces:**
- Produces: every card object in `content/cards/*.json` carries `shortAnswer: string`.
- `node scripts/check-short-answers.mjs content` exits 1 when any card in any file has a missing or blank `shortAnswer`, one over 400 characters, or one outside 10–80 words. It lists `file#id: reason` for each, and exits 0 otherwise.

- [ ] **Step 1:** Write `check-short-answers.test.mjs` with a fixture directory: one valid card; one missing; one 5 words; one 90 words; one 401 characters. Assert the exit code and the reported ids. Run `node --test scripts/*.test.mjs`. Expected: FAIL (script missing).
- [ ] **Step 2:** Implement the script. Run the test. Expected: PASS. Run the script against `content`. Expected: FAIL, listing every card.
- [ ] **Step 3:** Write the short answers, one topic file at a time, re-running the script until it exits 0.
- [ ] **Step 4:** Run `dotnet test`. Expected: green (the field is ignored by the loader so far).
- [ ] **Step 5:** Commit: `content: short answers for every card` (behavioral.json stays uncommitted).

---

### Task 2: `shortAnswer` end to end

**Files:**
- Modify:
  - `src/InterviewPrep.Core/Content/Models.cs` (`QuestionCard`)
  - `ContentLoader.cs`
  - both TestContent card fixtures
  - `CardEndpoints.cs` (`CardDto`)
  - `SessionEndpoints.cs` (`AnswerResponse`)
  - `ContentTests.cs`
- Modify (web):
  - `web/src/app/core/api.models.ts`
  - `web/src/app/pages/questions/study.component.*`
  - `web/src/app/pages/interview/interview.component.ts`
  - `scripts/build-demo-data.mjs` (+ test)
  - `web/src/app/demo/demo-api.interceptor.ts` (+ spec)
- Create: `web/src/app/shared/ui/say-this.component.ts` (+ spec)

**Interfaces:**
- `QuestionCard(string Id, string TopicId, CardKind Kind, string Question, string ShortAnswer, string AnswerMarkdown, string[] Tags, Difficulty Difficulty)`. JSON is `shortAnswer`.
- The loader rejects a missing, blank or over-400-character value with a `ContentValidationException`. The path is the cards file and the reason contains `shortAnswer`.
- `CardDto` gains `ShortAnswer` (placed after `Question`). `AnswerResponse(string ShortAnswer, string AnswerMarkdown, RewardDto? Reward)`.
- `app-say-this`:
  - input `text: string`
  - renders a highlighted box with the label "Say this" (`role="note"`) and the text, which wraps freely
  - uses tokens only
- Study and the interview page show `<app-say-this>` first, then the full answer under the label "Full answer".
- The demo catalog includes `shortAnswer`, and the demo answer response includes it.

- [ ] **Step 1: Write failing tests**
  - Loader: `Load_CardMissingShortAnswer_Throws`, `Load_CardShortAnswerTooLong_Throws`.
  - Content: `EveryCard_HasShortAnswer_10to80Words`.
  - API: the card list includes `shortAnswer`; the answer response includes `shortAnswer`.
  - Web:
    - the say-this component renders its text and label;
    - study shows the say-this box before the full answer after reveal;
    - the interview shows it after submit;
    - the demo interceptor's answer response has `shortAnswer`;
    - the catalog script copies `shortAnswer`.
- [ ] **Step 2:** Run `dotnet test`, `node --test scripts/*.test.mjs` and `npx ng test --watch=false`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run all suites, `npx ng build` and the demo build. Expected: all green and clean. Manual check: reveal a card at 375 px width and in both themes.
- [ ] **Step 5:** Commit: `feat: short answer ("Say this") on every card`

---

### Task 3: System Design section

**Files:**
- Modify:
  - `content/sections.json`
  - `content/topics.json`
  - `tests/InterviewPrep.Content.Tests/ContentTests.cs` (the section mapping test plus the new count tests)
  - `web/src/app/shared/ui/icon.component.ts` (`network` icon, if missing)
- Create: `content/cards/system-design-fundamentals.json`, `content/cards/system-design-cases.json`

**Interfaces:**
- The fundamentals cards cover, at minimum:
  - scaling from one server to millions
  - back-of-the-envelope estimation
  - the 4-step interview framework
  - CAP/consistency
  - caching strategies
  - consistent hashing
  - rate-limiting algorithms
  - sharding/replication
  - unique IDs
  - idempotency/retries
- The case cards cover:
  - URL shortener, rate limiter, key-value store, unique ID generator
  - web crawler, notification system, news feed, chat
  - search autocomplete, video streaming, file storage/sync
  - plus 2–3 of: distributed cache, payment/checkout, ride-sharing/proximity
- Topic synonyms follow the spec list.

- [ ] **Step 1: Write failing tests**
  - `Sections_MatchSpecMapping` includes `system-design` with both topics.
  - `SystemDesignCases_AtLeast11`
  - `SystemDesignFundamentals_AtLeast8`
  - `CaseCards_FollowOutline`: each `sdc` answer contains the headings Requirements, Estimates, API, High-level design, Deep dive, Wrap-up, case-insensitive.
  - `JobMatcher_SystemDesignAd_FindsSystemDesign`
  - The existing ordinary-prose no-false-hits test still passes.
- [ ] **Step 2:** Run `dotnet test tests/InterviewPrep.Content.Tests`. Expected: FAIL.
- [ ] **Step 3:** Author the content (original wording). Run `node scripts/check-short-answers.mjs content`. Expected: exit 0.
- [ ] **Step 4:** Run `dotnet test`, the web tests and both builds. Expected: green. Manual check: the section appears in the Questions grid and its cards study correctly.
- [ ] **Step 5:** Commit: `content: system design section`
