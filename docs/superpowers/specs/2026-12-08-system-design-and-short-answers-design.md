# System Design section + "Short answer" on every card — Design

**Date:** 2026-12-08
**Owner's request:** add a System Design section built like the others; for each question, add the recommended short answer to give the recruiter or interviewer; take the top, currently-asked questions from *System Design Interview* (Alex Xu), not all of them. This ships before the next roadmap feature (spaced re-solve).

## Intent

Two gaps in the question bank:
- System design rounds are standard for senior roles and the bank has none.
- Every answer is long, so you can study it but not easily say it. A crisp 2–3 sentence "say this" answer gives a ready opening line, and the full answer stays below it for depth.

## Goals

- A new section, `system-design` ("System Design"), in `content/sections.json`, placed after `architecture`. It has two topics:
  - `system-design-fundamentals` ("System Design Fundamentals"), profileWeight 2: about 10 concept cards.
    - Scaling from one server to millions (stateless tiers, load balancer, DB replication, cache, CDN, sharding, message queues).
    - Back-of-the-envelope estimation, with numbers to know.
    - The 4-step interview framework: clarify, high level, deep dive, wrap up.
    - CAP and consistency models.
    - Caching strategies and pitfalls.
    - Consistent hashing.
    - Rate-limiting algorithms.
    - Database sharding and replication.
    - Unique ID generation (Snowflake-style).
    - Idempotency and retries.
  - `system-design-cases` ("System Design Problems"), profileWeight 1: one card per design problem.
    - URL shortener, rate limiter, key-value store, unique ID generator, web crawler, notification system, news feed, chat system, search autocomplete, video streaming (YouTube-style), file storage and sync (Drive-style).
    - Plus 2–3 widely-asked modern ones in the same style: a distributed cache, a payment or checkout flow, a ride-sharing/proximity service. The builder chooses from those.
  - Job-match synonyms: "system design", "distributed systems", "scalability", "high availability", "load balancing", "sharding", "caching", "high-traffic", "large-scale systems". Avoid generic single words.
- A required **`shortAnswer`** field on every card, existing and new.
  - 2–3 sentences (≈ 25–60 words), first person or direct and confident, the way you'd answer out loud.
  - It must be consistent with the full answer.
  - Behavioral cards get a short STAR-style answer with the same `[FILL IN]` markers. Nothing personal is invented.
- UI: when a card is revealed in Study, and in the mock interview's model answer, a highlighted **"Say this"** box shows `shortAnswer` first. The full markdown answer follows under a "Full answer" heading.
- The demo build carries `shortAnswer` too (catalog script + interceptor).

## Non-goals

Diagrams or drawing tools; new system design practice modes (timers, rubrics: that is a later roadmap item); changes to XP or ranks.

## Anti-goals

- Copying the book. The book is used only to choose *which* problems to cover. All card text is original, in our own words, with no reproduced passages, tables or diagrams. Standard industry facts (Base62, Snowflake layout, token bucket) are fine.
- Short answers that contradict or oversimplify their full answer into something wrong.
- Fabricated personal claims in behavioral short answers.

## Approaches considered

1. **A dedicated `shortAnswer` field (chosen).** Structured, validated by the loader and content tests, and shown in its own box. The UI can surface it anywhere: study, interviews, later the pressure mode.
2. **A "Short answer" paragraph inside `answerMarkdown`.** No schema change, but it can't be validated, styled or reused, and it's easy to forget on new cards.
3. **A separate "elevator pitch" deck.** It duplicates questions and splits review state. Rejected.

## Decisions (controller's calls)

- `QuestionCard` gains `ShortAnswer` (string, required, non-empty, ≤ 400 chars). The loader rejects a missing or empty value, with the path.
- Card DTOs (`CardDto`), `AnswerResponse` (mock interview) and the demo catalog all include `shortAnswer`.
- Content tests:
  - every card has a `shortAnswer` of 10–80 words;
  - the section contains the two system-design topics;
  - `system-design-cases` has ≥ 11 cards and `system-design-fundamentals` has ≥ 8;
  - topic mapping updated (`Sections_MatchSpecMapping` gains the new section and topics).
- Card ids: `sdf-NN` (fundamentals) and `sdc-NN` (cases).
- Case-card full answers follow a consistent outline:
  1. clarify requirements and scale
  2. rough estimates
  3. API and data model
  4. high-level design
  5. deep dives and trade-offs
  6. bottlenecks and wrap-up

  Each is 250–500 words (longer than other cards, since system design needs it).
- Short answers for the ~170 existing cards are written per topic file. Private `behavioral.json` is local-only and gitignored; its short answers are added locally and never committed.

## Left to the builder

The exact wording, which 2–3 modern extra problems to add, and the visual style of the "Say this" box (design tokens, both themes).
