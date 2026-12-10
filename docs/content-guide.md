# Content guide

All study material lives in `content/` as plain files. It is validated when the API starts (bad content stops the app with the file path and the reason) and by the content test suite.

```
content/
  tracks.json                   fields (tracks), e.g. Software Engineering
  sections.json                 ordered sections shown in Questions, each in a field or core
  topics.json                   topics, each in one section
  cards/<topic-id>.json         flashcards for a topic
  soft-skills/lessons.json      lesson index
  soft-skills/<lesson-id>.md    lesson bodies
  problems/<set>/<problem-id>/  coding problems (set = algorithms | dotnet-internals)
```

After any change, run:

```powershell
dotnet test tests/InterviewPrep.Content.Tests
```

## Fields — `content/tracks.json`

Ordered array of `{ id, name, icon, accent, description, features, status }`. `icon` is a lucide name; `accent` is a UI accent token (for example `violet`). `features` may contain `codeJudge` (coding problems) and `ilExplorer`. `status` is `ready` or `coming-soon`, and exactly one field must be `ready` for now. The id `core` is reserved.

## Sections — `content/sections.json`

Ordered array of `{ id, name, icon, description, track }`. `track` is a field id from `tracks.json`, or `core` for sections shown in every field (today only `soft`). `icon` is a lucide icon name in kebab-case (for example `database`, `cloud`). The `soft` section holds behavioral and product topics and appears under Soft Skills rather than Questions.

## Topics — `content/topics.json`

Array of `{ id, name, section, profileWeight, synonyms[] }`.

- `section` must be an id from `sections.json`.
- `profileWeight` is 0–3: how strongly the topic is on your CV. 0 marks a **gap** (common in job ads, not on your profile) and shows up as a gap in Job Match.
- `synonyms` drive job-ad keyword matching. Prefer specific phrases ("asp.net core", "ef core", "grafana loki") over generic words that appear in every ad ("ownership", "monitoring"); a test checks ordinary prose produces no false hits.

## Cards — `content/cards/<topic-id>.json`

One file per topic, each an array of `{ id, kind, question, shortAnswer, answerMarkdown, tags[], level }`.

- `kind`: `Concept`, `Technical` or `Behavioral`.
- `level` (required) is the interview level: `junior` (fundamentals), `mid` (applied, "how would you use it"), `senior` (trade-offs, failure modes, scale) or `olympian` (deep internals and the trade-offs that separate staff/principal engineers). Keep olympian to 10–15% of all cards (a test checks it) and never use it for behavioral cards. Coding problems keep `difficulty` instead.
- Card ids are unique across all files (convention: `<topic-prefix>-NN`).
- Answers are markdown, ideally 80–250 words, with a short code snippet where it helps.
- `cards/behavioral.json` is private and optional: it is listed in `.gitignore`, never committed or bundled, and the app and tests work with or without it. Create it locally for your own STAR stories.
- Behavioral answers must only claim things that are true for you. Anything you still need to personalise goes in a `[FILL IN: …]` or `[CONFIRM: …]` marker.

## Ranks — `content/ranks.json`

The Mythic Ranks ladder, an array of `{ id, name, title, minXp, icon, lore }`, ordered from the lowest rank up.

- `id` is unique; `name`, `title`, `icon` (lucide icon name, kebab-case) and `lore` (one or two sentences) are required and non-empty.
- `minXp` is the XP needed to reach the rank. The first rank must have `minXp` 0 and every later `minXp` must be strictly greater than the previous one.
- The last rank is the top of the ladder; beyond it the app awards one star per 3,000 XP.
- The loader fails fast with the file path if any of this is violated. The demo build copies the file into its catalog (`node scripts/build-demo-data.mjs`), so re-run that after editing.

## Soft-skills lessons

`content/soft-skills/lessons.json` is an array of `{ id, title, summary, minutes, order, relatedTopicIds[] }`, plus one `content/soft-skills/<id>.md` per lesson.

- Ids are kebab-case; `order` sets the reading order; `relatedTopicIds` must be existing topics (usually `behavioral`, `product-management`).
- Start the markdown with `## Why it matters` (the page already shows the title), then `## The framework`, `## Do`, `## Don't`, `## Phrases that work`, `## Practice prompts`.
- Tables, blockquotes and code are styled by the reader.

## Coding problems — `content/problems/<set>/<problem-id>/`

| File | Contents |
|---|---|
| `problem.json` | `title`, `pattern`, `difficulty`, `tags`, `methodName`, optional `orderInsensitive`, and `tests[]` of `{ name, args[], expected, hidden }` |
| `description.md` | Statement, constraints, examples (examples must match the visible tests) |
| `starter.cs` | `public class Solution` with the method stub shown in the editor |
| `solution.cs` | Reference solution — must pass every test |

Rules:

- The judge calls `Solution.<methodName>` with each test's `args` deserialized from JSON, and compares the JSON result with `expected`.
- `orderInsensitive` sorts top-level arrays only; when several answers are valid, state a canonical order in the description.
- Each problem needs at least 3 visible and 2 hidden tests, including edge cases.
- Keep every problem's full test run well under the 5 s budget and fully deterministic (no timing or thread-scheduling assumptions).
