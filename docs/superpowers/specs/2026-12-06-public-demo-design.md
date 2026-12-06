# Public read-only demo on GitHub Pages — Design

**Date:** 2026-12-06
**Builds on:** the Preplume app (private repo `gaaloulv36/preplume`).

## Intent

Make Preplume viewable publicly at a github.io URL. GitHub Pages serves static files only and the main repo is private, so the public site is a **static demo build of the Angular app** that runs without the .NET API, published from a separate **public** repo. The real app and its source stay private.

## Approaches considered

1. **Static demo with an in-browser fake backend (chosen):** the same Angular app, built with a `demo` configuration whose HTTP interceptor answers `/api/*` from bundled JSON and stores progress in `localStorage`. Almost every screen works; no backend to host.
2. Landing page only: cheapest, but you can't click through the app.
3. Make the private repo public: exposes all code and CV-based content; rejected by the owner's earlier choice.

## Decisions

- **Hosting:** new public repo `gaaloulv36/preplume-demo`, Pages served from its `main` branch root, URL `https://gaaloulv36.github.io/preplume-demo/`. It holds only the built static files plus a short README; no source.
- **Build:** `ng build --configuration demo` uses `base-href /preplume-demo/` and file-replaces `environment.ts` with `demo: true`. The normal build is unchanged (`demo: false`, interceptor not registered).
- **Demo data:** a script (`scripts/build-demo-data.*`) reads `content/` and writes static JSON into the demo build: sections, topics, cards, lessons (with markdown), problem lists and details (no hidden tests, no reference solutions).
- **Fake backend (TypeScript, demo only):**
  - Cards, due cards and review run SM-2 in the browser, state in `localStorage`.
  - Sections and progress (mastery, due today, streak, lessons) are computed client-side with the same rules as the API.
  - Lessons can be completed and undone in `localStorage`.
  - Job match is a TypeScript port of `JobMatcher` (same regex rules).
  - Mock interviews use a `SessionPlanner` port, stored in `localStorage`.
  - Problems can be listed and viewed, and their starter code edited, but **Submit** returns a friendly "The code judge runs only in the full app" result.
  - IL Explorer returns the same kind of notice.
  - Reveal solution is disabled.
- **Demo banner:** a slim bar at the top says "Demo — progress is saved in this browser only. Code judge and IL Explorer need the full app."
- **Privacy:** the public demo **excludes `content/cards/behavioral.json`** (it holds CV-based personal stories and fill-in templates). Soft-skills lessons, product-management cards and all technical content are included.
- **Deep links:** copy `index.html` to `404.html` so Angular routes work on Pages.
- **Publishing:** `scripts/publish-demo.ps1` builds the demo and force-pushes the static output to `preplume-demo` `main`. Re-run it to update the site. Pages is enabled via `gh api`.

## Non-goals

Running C# code or IL in the browser; accounts; syncing demo progress anywhere.
