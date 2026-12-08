# Interview levels + more System Design questions — Design

**Date:** 2026-12-09
**Owner's request:**
- Add more questions to the System Design category, using the *System Design Interview* book as the source of further questions.
- Add an interview level to questions: junior, medium, senior, plus a "god level" tier named after a mythic figure.

## Part A: Interview levels

Cards currently carry `difficulty: Easy | Medium | Hard`. This is shared in code with coding problems, where it drives solved-XP. Cards and problems will diverge:

- **Cards** get a new required field `level`. Allowed values:

  | Value | Label | Meaning |
  |---|---|---|
  | `junior` | Junior | Fundamentals any developer should answer |
  | `mid` | Mid-level | Applied knowledge; "how would you use it" |
  | `senior` | Senior | Trade-offs, failure modes, design at scale |
  | `olympian` | **Olympian** | "God level": deep internals, novel trade-offs, the questions that separate staff/principal engineers. The name matches the existing Mythic Ranks theme. |

  - The card `difficulty` field is removed, and all card files are migrated by script: Easy → junior, Medium → mid, Hard → senior.
  - The builder then promotes roughly 10–15% of the hardest senior cards to `olympian`, and fixes any clearly misjudged levels.
  - The reviewer spot-checks the levels.
- **Problems keep** `Easy | Medium | Hard`. Solved-XP is unchanged.
- **UI:**
  - Every card shows a level badge. Olympian gets a distinct gold/mythic style using existing tokens: the Zeus/accent colours from Ranks.
  - **Study** gets a level filter (All, Junior, Mid, Senior, Olympian) next to the topic picker, stored in the URL (`?level=`).
  - **Section/topic pages** show the level mix.
  - **Mock interview setup** gets an "Interview level" choice (Junior, Mid, Senior, Olympian, Mixed). The session draws cards at the chosen level. If a topic set has too few cards at that level, it fills from the adjacent level and says so.
- **API:**
  - `CardDto.level` replaces `difficulty`.
  - `GET /api/cards?level=`
  - The session create request gains an optional `level`.
- **Demo:** the catalog and interceptor mirror the API.
- **XP:** unchanged. Olympian doesn't pay more, to keep the farming rules simple.

## Part B: More System Design questions (~24 new cards)

- **Source.** The book is used to *choose topics*: its sub-sections (stateless tiers, CDN and cache considerations, quorum, vector clocks, gossip, Merkle trees, URL frontier, fan-out, WebSocket vs polling, tries, transcoding DAGs, delta sync, and so on).
- **Originality.** Every question and answer is written in our own words. We take no text, tables, diagrams or example numbers from the book, the same rule as the first System Design release.
- **New cards.** About 24 focused follow-up questions of the kind interviewers ask during a design round, e.g.:
  - Stateless vs stateful web tier.
  - What to watch out for when adding a cache, or a CDN.
  - Multi-primary replication and its conflicts.
  - Consistent hashing: what moves when a node is added or removed, and why virtual nodes help.
  - Quorum N/W/R tuning.
  - Vector clocks vs last-write-wins.
  - Gossip-based failure detection.
  - Hinted handoff and Merkle-tree anti-entropy.
  - Ticket server vs UUID vs Snowflake.
  - 301 vs 302 redirects.
  - Crawler: BFS vs DFS and politeness/priority queues.
  - Duplicate-content detection.
  - Notification retries, dedup and idempotency.
  - Fan-out on write vs read, and celebrity users.
  - Real-time delivery: WebSocket vs long polling vs SSE.
  - Ordering chat message IDs.
  - Online presence.
  - Trie top-k caching and data collection.
  - Video transcoding DAG and pre-signed uploads.
  - CDN cost control for long-tail video.
  - File sync: block-level delta and conflicts.
  - Distributed rate limiting: race conditions and headers.
- Each card has a `shortAnswer` and a `level`. Many will be senior or olympian.
- Cards go into the existing topics: `system-design-fundamentals` for concepts, `system-design-cases` for problem-specific deep dives. New ids continue `sdf-12…` and `sdc-15…`.

## Non-goals

New XP rules for levels; levels on soft-skills lessons or coding problems; adaptive levelling.

## Order

Part A first, so new cards are written with `level`. Then Part B. You test both together before merge.
