# Marketing Field Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make Marketing a ready field with about 72 original cards.

**Architecture:** Two content halves, the same pattern as Electrical. Part 1 adds all 6 sections and topics plus three card files. Part 2 adds the other three card files, makes the field ready, and handles the "no coming-soon field left" case.

**Tech Stack:** JSON content; .NET 10, NUnit; Angular 21 + Vitest; Node scripts.

**Spec:** `docs/superpowers/specs/2026-12-17-marketing-field-design.md`

## Global Constraints

- Section, topic and card ids come from the spec table. Every section uses `"track": "marketing"`. Each topic has `profileWeight` 1. Card files are `content/cards/<topic-id>.json`.
- About 12 cards per topic. Each has a `shortAnswer` (≤ 3 sentences, 10–80 words, ≤ 400 characters; the checker exits 0), a `level`, and a 120–300 word answer.
- Level mix: about 18% junior, 38% mid, 30% senior, 14% olympian. The global olympian share stays within 10–15% for both the full and public sets.
- No benchmark or statistic is stated as fact. Example numbers are labelled as examples, and their arithmetic is correct.
- Privacy statements are correct and are not legal advice. Platform details that change often are avoided.
- Personal-experience answers use `[FILL IN: …]` markers.
- `mkx` answers contain these headings, in order: Clarify, Diagnose or size, Plan, Budget, Measure, Risks.
- Bare "SEO", "Google Analytics", "A/B testing", "content", "landing pages" and "conversion" are not synonyms.
- Never commit `content/cards/behavioral.json` or `.claude/`. Stage explicit paths only.

## Review Focus

1. A benchmark presented as fact, or a worked example with wrong arithmetic.
2. Wrong statistics: p-values, peeking, significance vs effect size, attribution treated as causation.
3. A front-end job ad that matches Marketing.
4. The picker and switcher when no field is coming soon.
5. The guard and the `track` 400 rule, which still need a coming-soon field in test fixtures.

---

### Task 1: Marketing content, part 1

**Files:**
- Modify: `content/sections.json`, `content/topics.json` (all 6 sections and topics)
- Create: `content/cards/mkt-strategy-brand.json`, `mkt-digital-channels.json`, `mkt-analytics-metrics.json`
- Test: `tests/InterviewPrep.Content.Tests/ContentTests.cs`

Marketing stays coming-soon.

- [ ] Failing tests: the section mapping includes the 6 sections; `MarketingPart1_HasAtLeast10CardsPerTopic`; `JobMatcher_FrontEndAd_HitsNoMarketingTopic` (the ad contains SEO, Google Analytics, A/B testing, content, landing pages and conversion); one `[TestCase]` per synonym phrase.
- [ ] Write the content.
- [ ] Checker, `dotnet test`, `node --test` and `ng test` green.
- [ ] Commit `content: marketing part 1 (strategy, digital, analytics)`

### Task 2: Marketing content, part 2, and go live

**Files:**
- Create: `content/cards/mkt-content-social.json`, `mkt-product-growth.json`, `mkt-cases-budget.json`
- Modify: `content/tracks.json` (ready), `README.md`, and the picker or switcher copy if it assumes a coming-soon field
- Test: `ContentTests.cs`, the API track tests, the demo interceptor spec

- [ ] Failing tests: `MarketingPart2_HasAtLeast10CardsPerTopic`; `MarketingCases_FollowOutline`; Marketing is ready and its `/api/tracks` count is right; a marketing ad scored in Marketing finds at least 4 topics and drops software topics; the picker renders with no coming-soon field. Coming-soon behaviour (the 400 and the disabled card) is tested with fixtures.
- [ ] Write the content and make the field ready.
- [ ] All suites and both builds green.
- [ ] Commit `content: marketing part 2 and enable the field`
