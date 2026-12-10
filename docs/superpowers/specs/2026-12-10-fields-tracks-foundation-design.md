# Fields (tracks) foundation — Phase 1 design

**Date:** 2026-12-10
**Owner's request:** make Preplume work for fields beyond IT, such as mechanical, electrical and marketing. Phase 1 builds the foundation only. Today's content moves into a "Software Engineering" field, and no new field content is added (that comes in Phase 2 with Mechanical).

## Goals

- A **Field** (internally a *track*) sits above sections. The user picks a field, and the questions, study, mock interviews, dashboard and navigation follow it.
- A shared **Core** layer is visible in every field: the "Soft Skills" question section (behavioral and product management) and the Soft Skills lessons.
- XP, the daily goal and the Mythic Ranks stay global. Learning in any field counts.
- Old data, URLs and the public demo keep working.

## Content model

New file `content/tracks.json`:

```json
[
  { "id": "software", "name": "Software Engineering", "icon": "code-2", "accent": "violet",
    "description": "…", "features": ["codeJudge", "ilExplorer"], "status": "ready" },
  { "id": "mechanical", "name": "Mechanical Engineering", "icon": "cog", "accent": "orange",
    "description": "…", "features": [], "status": "coming-soon" },
  { "id": "electrical", "name": "Electrical & Electronics", "icon": "zap", "accent": "yellow", "status": "coming-soon", … },
  { "id": "marketing", "name": "Marketing", "icon": "megaphone", "accent": "pink", "status": "coming-soon", … }
]
```

- Every section in `sections.json` gets `"track"`. The 10 IT sections get `"software"`; `soft` gets `"core"`. `core` is a reserved value that is not listed in tracks.json and means "shown in every field".
- Validation:
  - the loader rejects a section with a missing or unknown track;
  - exactly one track may have status `ready` in Phase 1, and at least one must;
  - `features` values are drawn from a known set.
- Cards, topics, problems and lessons are unchanged. A card's field comes from its section. Problems belong to the `codeJudge` feature, so they show only in fields that have it.
- No folder restructuring. Per-field card folders can come later if the number of files grows.

## Selected field

- It is stored in the browser (`localStorage` `preplume:field`), the same way the theme is. There is one local user, so there is no DB setting or schema change.
- The web app sends `track=<id>` on the relevant API calls. The API treats a missing `track` as "all fields", exactly as today, so old clients and tests keep working.
- If the stored field is unknown or not `ready`, the app falls back to the only ready field.

## API

- `GET /api/tracks` returns the tracks with per-track counts (cards, due) for the switcher and the picker.
- `?track=` filter, which always includes `core` sections:
  - `GET /api/sections`
  - `GET /api/cards`
  - `GET /api/cards/due`
  - `GET /api/progress` (dashboard stats)
  - `POST /api/sessions` (mock interview topic pool)
  - `POST /api/match` (Job Match only scores topics in the field and core)
- An unknown track returns 400. Rewards and ranks stay unfiltered.

## UI and UX

- **First launch.** A full-screen "What are you preparing for?" picker shows field cards with an icon, a description and a count. Coming-soon fields are greyed out and labelled "Coming soon". It appears once, when no field is stored. With only one ready field it still shows, so the user learns that fields exist, and it pre-selects Software.
- **Field switcher.** At the top of the sidebar, under the brand, a button shows the field icon and name with a ▾. It opens a menu of fields: ready fields can be chosen, and coming-soon ones are disabled. On a phone it sits in the drawer, and on the tablet rail it shows the icon only with a tooltip. Switching is instant: the page reloads its data, and the URL is kept when it still makes sense, otherwise it goes to the dashboard.
- **Adaptive navigation.** Algorithms, .NET Internals and IL Explorer appear only when the field has `codeJudge`/`ilExplorer`. Direct URLs to them in other fields show a friendly "Not part of <field>" page with a link back.
- **Dashboard.** The sections, weak topics, due count and mastery are for the current field plus core. XP, the rank, the streak and the daily goal stay global. The hero greeting names the field: "Software Engineering prep".
- **Field accent.** Each field has an accent token, shown on the switcher, the picker card and the dashboard hero only. The global theme does not change.
- **Questions, Study and Mock interviews** are scoped to the field plus core. The topic dropdowns list only those topics.
- **Branding copy.** The tagline and README change to "Interview prep for every field". The README says that Software is the first complete field.

## Demo

The catalog includes tracks, and the interceptor applies the same `track` filtering and 400s. The picker and switcher work in the demo.

## Testing

- Loader: missing or unknown section track is rejected, and the ready-count rule holds.
- API: each filtered endpoint with a track, with no track (unchanged), and with an unknown track (400). Core sections are always included.
- Web:
  - the picker appears on first run and not afterwards;
  - the switcher persists the choice and refetches;
  - navigation hides the code tools;
  - the guard page works;
  - the dashboard shows the field name;
  - layout at 375 px and in both themes.
- Demo interceptor parity.

## Non-goals (Phase 1)

New field content; per-field XP; calculation or case practice modes; auto-detecting the field in Job Match; accounts.
