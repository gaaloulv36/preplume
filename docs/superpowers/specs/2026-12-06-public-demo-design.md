# Public read-only demo on GitHub Pages — Design

**Date:** 2026-12-06
**Builds on:** the Preplume app (repo `gaaloulv36/preplume`).

## Amended 2026-12-06 by the owner

This supersedes the private-repo / separate-repo design below. The shipped design:

- The **same repo `gaaloulv36/preplume` is made public**; there is no separate `preplume-demo` repo and no `publish-demo.ps1`.
- GitHub Pages is deployed by `.github/workflows/pages.yml` (GitHub Actions), served at `https://gaaloulv36.github.io/preplume/` (base href `/preplume/`).
- `content/cards/behavioral.json` stays private: it is gitignored and was erased from history; the demo build excludes it.
- Local preview: `node scripts/serve-demo.mjs`.

## Intent

Make Preplume viewable publicly at a github.io URL. GitHub Pages serves static files only, so the public site is a **static demo build of the Angular app** that runs without the .NET API, deployed from the (now public) repo by a GitHub Actions workflow.

## Approaches considered

1. **Static demo with an in-browser fake backend (chosen):** the same Angular app, built with a `demo` configuration whose HTTP interceptor answers `/api/*` from bundled JSON and stores progress in `localStorage`. Almost every screen works; no backend to host.
2. Landing page only: cheapest, but you can't click through the app.
3. Make the repo public (originally rejected, adopted in the amendment above): the CV-based content is kept out via the gitignored, history-erased `behavioral.json`.

## Decisions

- **Hosting:** the same repo `gaaloulv36/preplume`, made public. Pages is deployed via GitHub Actions (`.github/workflows/pages.yml`), URL `https://gaaloulv36.github.io/preplume/`.
- **Build:** `ng build --configuration demo` uses `base-href /preplume/` and file-replaces `environment.ts` with `demo: true`. The normal build is unchanged (`demo: false`, interceptor not registered).
- **Demo data:** a script (`scripts/build-demo-data.*`) reads `content/` and writes static JSON into the demo build: sections, topics, cards, lessons (with markdown), problem lists and details (no hidden tests, no reference solutions).
- **Fake backend (TypeScript, demo only):**
  - Cards, due cards and review run SM-2 in the browser, state in `localStorage`.
  - Sections and progress (mastery, due today, streak, lessons) are computed client-side with the same rules as the API.
  - Lessons can be completed and undone in `localStorage`.
  - Job match is a TypeScript port of `JobMatcher` (same regex rules).
  - Mock interviews use a `SessionPlanner` port, stored in `localStorage`.
  - Problems can be listed and viewed, and their starter code edited, but **Submit** returns a friendly "The code judge runs only in the full app" result.
  - IL Explorer returns the same kind of notice.
  - Reveal solution is hidden, and the submit notice is shown as a neutral info message rather than a "Crashed" badge.
- **Demo banner:** a slim bar at the top says "Demo — progress is saved in this browser only. Code judge and IL Explorer need the full app."
- **Privacy:** the public demo **excludes `content/cards/behavioral.json`** (it holds CV-based personal stories and fill-in templates). Soft-skills lessons, product-management cards and all technical content are included.
- **Deep links:** copy `index.html` to `404.html` so Angular routes work on Pages.
- **Publishing:** pushing to `main` (or running the workflow manually) runs the script tests, builds the demo and deploys it to Pages. Local preview: `node scripts/serve-demo.mjs`.

## Non-goals

Running C# code or IL in the browser; accounts; syncing demo progress anywhere.
