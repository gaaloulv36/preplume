# Mythic Ranks (XP & levels) — Design

**Date:** 2026-12-06
**Owner's words:** "I want the user to be motivated when using the app… create levels like old mythic gods… when there is more learning, the level goes up."

## Intent

Give every Preplume user a reason to come back for the next session: a visible ladder of Greek-myth ranks that you climb only by actually learning (cards graduating, problems solved, lessons finished, mock interviews done), plus a small daily goal so each session has a finish line. It stays personal and local: you against your past self.

## Goals

- XP earned from real learning actions, with ranks from **Mortal** to **Zeus**.
- A clear "next rank" target and a daily goal on the dashboard.
- A rewarding moment: an XP toast after an action, and a celebration when you rank up.
- It works the same in the local app and in the public GitHub Pages demo (per-browser).

## Non-goals

Leaderboards, accounts, sharing, badges/achievement collections, push notifications, spending XP. These are possible later.

## Anti-goals

- XP for clicking without learning: "Again" spam, toggling lessons, or re-submitting a solved problem must not farm XP.
- Nagging or guilt mechanics. Missing a day only resets the existing streak; ranks never go down.
- Animations that slow you down or ignore `prefers-reduced-motion`.

## Approaches considered

1. **XP ledger (chosen):** an append-only `XpEvents` table. Each rewarding action writes one event with an idempotency key, so the same achievement can never pay twice. Totals, today's XP and ranks are sums over the ledger, so XP is monotonic and ranks never drop. Existing progress is backfilled once.
2. **Derive XP from current state:** compute XP on the fly from mastered cards, solved problems and so on. No new table, but XP would *fall* when a card lapses ("Again"), which breaks "ranks never go down". There is also no notion of "today's XP".
3. **Client-only XP in localStorage:** simplest, but the local app would lose XP when the browser storage is cleared and could disagree with the server data. Rejected for the real app (the demo uses localStorage anyway, see below).

## The rank ladder (controller's call)

| # | Rank | Title | XP needed | Icon (lucide) |
|---|---|---|---|---|
| 1 | Mortal | Every legend starts here | 0 | `user` |
| 2 | Hero | Called to the quest | 150 | `shield` |
| 3 | Demigod | Blood of the gods | 400 | `swords` |
| 4 | Hermes | Messenger of swift minds | 800 | `feather` |
| 5 | Hephaestus | Forger of solutions | 1,400 | `hammer` |
| 6 | Apollo | Bringer of clarity | 2,200 | `sun` |
| 7 | Artemis | Hunter of patterns | 3,300 | `crosshair` |
| 8 | Poseidon | Master of the depths | 4,700 | `waves` |
| 9 | Athena | Goddess of wisdom | 6,500 | `brain` |
| 10 | Zeus | King of Olympus | 9,000 | `zap` |

Beyond Zeus: **Zeus ★1, ★2, …**, one star per additional 3,000 XP, so there is always a next target. Each rank has a one-to-two-sentence lore line (written by the builder, original, in the spirit of the myth). The ladder lives in `content/ranks.json` (`{ id, name, title, minXp, icon, lore }`) so it is content, not code.

## XP rules (controller's call)

Each event has a **key**, and a key pays at most once.

| Action | XP | Key (pays once) |
|---|---|---|
| Review a card: Hard / Good / Easy (Again = 0), **only if the card was due** before the review (never seen, or due date ≤ today) | 2 / 5 / 5 | `review:{cardId}:{localDate}`: once per card per day |
| A card becomes **mastered** (interval reaches ≥ 6 days) for the first time, **only if it was due** before the review | +10 | `mastered:{cardId}` |
| First accepted solution of a problem (Easy / Medium / Hard) | 40 / 60 / 90 | `solved:{problemId}` |
| Lesson completed for the first time (one-time 25 XP each, 300 XP in total; the cheapest XP by design) | 25 | `lesson:{lessonId}` (undo doesn't refund, re-complete doesn't repay) |
| Answer a mock-interview question with **at least 20 characters** after trimming | 8 | `answer:{sessionId}:{cardId}` |
| Finish a mock interview: **at least 3 questions, all answered** | 20 | `session:{sessionId}` |
| Reach the **daily goal** (50 XP in a local day) | +10 | `daily:{localDate}` |

Anti-farming notes (the "no XP for clicking without learning" anti-goal is binding):

- Cramming: reviewing a card that is not due yet pays nothing and no mastered bonus. If such a review is what first takes a card to a 6-day interval, a zero-XP row under `mastered:{cardId}` records it so the backfill cannot pay it later.
- Mock interviews: blank or short answers still save and show the model answer but earn nothing; a 1- or 2-question session never pays the finish bonus. Backfill applies the same rules.
- Awarding is best effort: if recording XP fails, the user's action still succeeds and `reward` is `null`.

Backfill on first run (key `backfill:*`) awards the same XP for existing data: mastered cards, solved problems, completed lessons, answered and completed sessions. Backfill events get `OccurredUtc` = the original activity time when it is known, so they don't count as "today". The backfill runs at startup in the API and on every request in the demo, and is idempotent through its keys (a rule is skipped when its live or `backfill:` key already exists), so a reset or corrupted demo ledger is re-credited from the progress data and nothing pays twice.

## How it's built

- **Data:** `XpEvent { long Id; string Key (unique); string Kind; string? SourceId; int Xp; DateTime OccurredUtc }`, added to older databases by `DatabaseBootstrap` (`CREATE TABLE IF NOT EXISTS`, plus a unique index on `Key`), like `LessonProgress`.
- **Core:** pure `RankLadder` (rank for an XP total, next rank, progress %, stars beyond Zeus) and `XpRules` (XP and key per action). Both are unit-tested.
- **API:**
  - `GET /api/rewards` returns `{ totalXp, todayXp, dailyGoal: 50, dailyGoalMet, rank, nextRank|null, progressPercent, stars, recent: [{kind, xp, occurredUtc, label}] (last 10) }`.
  - `rank` and `nextRank` are `{ id, name, title, icon, lore, minXp }`.
  - Existing write endpoints (card review, problem submit, lesson complete, session answer) add an optional `reward` object to their response: `{ xpGained, totalXp, leveledUp, rank }`. It is `null` when nothing was earned. This is additive, so existing clients keep working.
  - Card review and lesson complete keep their status codes. Lesson complete changes from 204 to 200 with a body.
- **Web:**
  - A dashboard **rank hero**: icon emblem, rank name and title, an XP bar to the next rank, a daily-goal ring, and the streak.
  - A compact rank chip in the sidebar footer, which links to the Ranks page.
  - A new **Ranks** page (`/ranks`): the full ladder with locked and unlocked state, lore, and recent XP.
  - A global **XP toast** ("+5 XP") after rewarded actions.
  - A **level-up celebration dialog**: new emblem, name and lore. Dismissible and keyboard accessible. Its gentle animation is disabled under reduced motion.
- **Demo (GitHub Pages):** the interceptor mirrors `/api/rewards` and the `reward` fields with a localStorage ledger (`preplume-demo:xp`), using the same rules. `ranks.json` is added to the demo catalog.

## Left to the builder

Lore text, exact visuals of the hero, toast and dialog (within the design tokens), recent-event labels, and the shared-logic structure between the API and the demo port.
