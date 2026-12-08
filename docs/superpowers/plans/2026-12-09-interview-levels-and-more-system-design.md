# Interview Levels + More System Design Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Every card gets a `level` (junior, mid, senior or olympian) that you can filter by in Study and choose in Mock Interviews. The System Design topics gain about 24 original follow-up questions.

**Architecture:**
- The card `difficulty` field is replaced by `level`, migrated by script. Problems keep `Difficulty`.
- The level flows through the loader, the DTOs, the card query and the session creation. The UI shows it as a badge, a filter and an interview setup choice.
- The demo mirrors all of it.
- Content comes last.

**Tech Stack:** .NET 10, NUnit; Angular 21 + Vitest; Node scripts.

**Spec:** `docs/superpowers/specs/2026-12-09-interview-levels-and-more-system-design-design.md`

## Global Constraints
- Card `level` values: `junior`, `mid`, `senior`, `olympian`. JSON is lower-case. Display labels are "Junior", "Mid-level", "Senior" and "Olympian".
- Required on every card. The loader rejects a missing or unknown value with the file path. The card `difficulty` field is removed; problems keep `Easy|Medium|Hard`, and solved-XP is unchanged.
- Migration: Easy → junior, Medium → mid, Hard → senior. Then promote 10–15% of all cards to olympian. These must be genuinely expert-level, and the reasons are listed in the report.
- Olympian badge: gold/mythic style built from existing tokens (the Ranks/Zeus colours). It must work in both themes and at 375 px.
- Book rule: the book only suggests *topics*. Agents must NOT open the PDF. All text and example numbers are original.
- Every new card has a `shortAnswer` (at most 3 sentences, 10–80 words, at most 400 characters) and passes `node scripts/check-short-answers.mjs content`.
- `content/cards/behavioral.json` is private. Migrate it locally and never commit it.

## Review Focus
1. Old saved URLs, or a mock-interview session created without `level`, still work as "Mixed".
2. A level with too few cards for an interview fills from the adjacent level and tells the user.
3. A level filter combined with a topic that has 0 matching cards shows a friendly empty state, not an error.
4. The demo interceptor applies the same level filtering and session fill rules as the API.
5. behavioral.json is migrated on disk, so the local app still starts, but it is never committed.

---

### Task 1: Levels end to end

**Files:**
- Core: `Models.cs` (new `CardLevel` enum; `QuestionCard.Level` replaces `Difficulty`), `ContentLoader.cs`
- Test fixtures
- API: `CardEndpoints.cs` (`level` in the DTO, plus `?level=` on the card list and the due/study queries), `SessionEndpoints.cs` (create request with optional `level`; fill from the adjacent level; response says `levelFilled: bool`)
- Content: `ContentTests.cs`, `scripts/migrate-card-levels.mjs` (one-off, committed), all `content/cards/*.json`
- Web:
  - `api.models.ts`
  - a new `shared/ui/level-badge.component.ts`
  - the study page (filter chips plus the `?level=` query param)
  - the section/topic page (level mix)
  - interview setup (level choice) and the interview page (notice when levels were filled)
  - the card list
- Demo: `build-demo-data.mjs` and `demo-api.interceptor.ts`, plus their tests

**Interfaces:**
- `enum CardLevel { Junior, Mid, Senior, Olympian }`, serialised lower-case.
- `CardDto.Level`.
- `GET /api/cards?level=senior`. An invalid level returns 400.
- Session create: `{ …existing, level?: 'junior'|'mid'|'senior'|'olympian'|null }`. Null means Mixed.
- The session response gains `levelFilled: boolean`.
- Adjacent fill order: same level, then the nearest lower level, then the nearest higher level.
- Web: `type CardLevel = 'junior'|'mid'|'senior'|'olympian'`. `<app-level-badge [level]>`.

Steps:
- [ ] **Failing tests:**
  - Loader: missing or unknown level throws.
  - Content: every card has a level, and the olympian share is between 10% and 15%.
  - API:
    - the `?level` filter;
    - an invalid level returns 400;
    - a session at a level uses only that level when enough cards exist;
    - the session fills from adjacent levels and sets `levelFilled` when they don't;
    - a session without a level behaves as before.
  - Web:
    - the badge renders all 4 levels;
    - the study filter sets the URL and filters;
    - the empty state;
    - interview setup sends the level;
    - the filled notice.
  - Demo:
    - the interceptor filters and fills the same way;
    - the catalog has the level and no difficulty.
- [ ] RED run.
- [ ] Migrate the content with the script, promote the olympian cards (with reasons), and implement the code.
- [ ] Green: dotnet test, node --test, ng test, ng build, the demo build, and the checker. Do a manual check at 375 px.
- [ ] Commit `feat: interview levels (junior to olympian) on every card`. Do not include behavioral.json.

### Task 2: More System Design questions

**Files:**
- `content/cards/system-design-fundamentals.json` (`sdf-12…`)
- `content/cards/system-design-cases.json` (`sdc-15…`)
- `ContentTests.cs` (raise the minimum counts)

**Coverage:** about 24 cards covering the spec's list:
- Scaling and storage:
  - stateless vs stateful tiers
  - cache pitfalls
  - CDN considerations
  - multi-primary replication
  - node add/remove with virtual nodes
  - quorum N/W/R
  - vector clocks vs last-write-wins
- Failure handling:
  - gossip failure detection
  - hinted handoff and Merkle trees
- IDs and URLs:
  - ticket server vs UUID vs Snowflake
  - 301 vs 302
- Crawler and notifications:
  - crawler BFS/politeness/priority
  - duplicate-content detection
  - notification retry/dedup
- Feed, chat and search:
  - fan-out with celebrities
  - WebSocket vs long polling vs SSE
  - chat message ordering
  - presence
  - trie top-k caching and data collection
- Video and file sync:
  - transcoding DAG
  - pre-signed uploads
  - long-tail CDN cost
  - block delta sync and conflicts
- Rate limiting:
  - distributed rate-limit races and headers

Concept-style cards are 120–300 words. Each has a `shortAnswer` and a `level`. At least 30% are senior and at least 20% olympian.

Steps:
- [ ] Failing tests: fundamentals ≥ 22 cards, cases ≥ 26 cards, ids unique.
- [ ] RED run.
- [ ] Write the content. The checker must exit 0.
- [ ] Green on all suites and both builds.
- [ ] Commit `content: more system design questions`.
