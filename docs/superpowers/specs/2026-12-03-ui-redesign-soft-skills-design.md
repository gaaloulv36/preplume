# UI Redesign, Grouped Question Bank, Soft Skills — Design

**Date:** 2026-12-03
**Builds on:** `2026-12-02-interview-prep-design.md` (same stack: .NET 10 Minimal API, EF Core SQLite, Angular 21, NUnit; local single-user; no network calls at runtime).

## Intent

The owner asked for (1) a much more polished, modern UI with a strong dashboard and a smooth end-to-end experience, (2) a new Soft Skills learning section, and (3) a question bank grouped into clear sections (Design Patterns, Backend, Database, Web, API, AI, Cloud & DevOps, ...). The owner opted out of design questions ("dive in"); every decision below is the controller's call and can be redirected.

## Goals

- A cohesive design system (tokens, typography, components) applied to every page.
- App shell with a left sidebar (icons + labels, collapsible), page headers, breadcrumbs where nested, light/dark theme toggle (dark default, persisted).
- A dashboard that answers "how ready am I and what should I do next": readiness per section, today's due work, streak, continue-where-you-left-off, recent mock interviews, problem progress.
- Question bank browsed by **section → topic → study session**, with per-section progress.
- A Soft Skills area for *learning* (short lessons with frameworks and example phrasing) plus *practice* (the behavioral and product-management cards), with lesson completion tracked.

## Non-goals

- No new AI/LLM features, auth, or multi-user.
- No rewrite of existing card/problem content (only re-sectioning topics and adding soft-skills lessons).
- No external CDN/font/network at runtime (fonts and icons bundled via npm).

## Anti-goals

- A prettier UI that is slower to use: every main action stays ≤ 2 clicks from the sidebar; keyboard shortcuts in study mode keep working.
- Visual noise: no gratuitous animation; motion is subtle (≤ 200 ms) and respects `prefers-reduced-motion`.
- Breaking existing flows or tests (judge, IL explorer, job match, interviews must keep working).

## Decisions (controller's calls)

### Sections (question-bank grouping)

New file `content/sections.json`: ordered list of `{ id, name, icon, description }`. Each topic's existing `category` field is replaced by a `section` id that must exist (loader validates). Mapping:

| Section id | Name | Topics |
|---|---|---|
| dotnet | .NET & C# | csharp-language, dotnet-runtime-internals, async-concurrency |
| backend | Backend | python-fastapi, signalr, testing-nunit |
| api | APIs | aspnet-core-webapi, rest-odata, graphql, grpc |
| database | Databases | sql-databases, ef-core, redis, nosql-cosmos |
| architecture | Design Patterns & Architecture | solid-design-patterns, clean-architecture-ddd, plugin-event-architecture, microservices-messaging, kafka, rabbitmq |
| web | Web & Frontend | angular-typescript, blazor, react |
| ai | AI & LLM | ai-llm-engineering |
| cloud-devops | Cloud & DevOps | docker-cicd, observability, azure-cloud, aws, kubernetes, terraform |
| domain | Domain & Optimization | erp-wms-aps-domain, optimization-algorithms |
| soft | Soft Skills | behavioral, product-management |

The `soft` section is shown in the Soft Skills area, not in the technical question bank.

### Soft Skills area

- Lessons are files: `content/soft-skills/<lessonId>.md` with a small JSON front-matter block (or a `content/soft-skills/lessons.json` index) giving `id, title, summary, minutes, order, relatedTopicIds`. ≥ 10 lessons: STAR storytelling; "Tell me about yourself"; communicating with non-technical stakeholders; handling disagreement and conflict; giving and receiving feedback; leadership, mentoring and influence without authority; prioritisation and saying no; handling "I don't know" and thinking aloud; questions to ask the interviewer; salary and offer negotiation; remote/async collaboration; product thinking for engineers. Each: why it matters, a framework, do/don't, example phrases, 3 practice prompts. Original writing; generic (not fabricated personal claims).
- Lesson completion stored in SQLite (`LessonProgress { LessonId, CompletedUtc }`).
- Pages: `/soft-skills` (hero, lesson grid with completion, "Practice behavioral questions" CTA, progress ring) and `/soft-skills/:lessonId` (reading view, mark complete, next lesson, related practice cards).

### Question bank UX

- `/questions` — section grid: icon, name, description, #questions, due today, mastery % bar (mastery = reviewed cards with interval ≥ 6 days / total).
- `/questions/:sectionId` — section header + topic list (each: CV strength badge, reviewed/total, due, "Study" button) + "Study whole section".
- Study mode (existing flashcard flow, restyled) accepts `section` or `topic` filters; keeps keyboard shortcuts.
- Old `/cards` route redirects to `/questions`.

### API additions

- `GET /api/sections` → sections with their topics and per-section stats (cards, reviewed, dueToday, mastery%).
- `GET /api/cards` and `/api/cards/due` accept `sectionId` (in addition to `topicId`).
- `GET /api/soft-skills/lessons`, `GET /api/soft-skills/lessons/{id}` (markdown), `POST /api/soft-skills/lessons/{id}/complete`, `DELETE .../complete`.
- `GET /api/progress` gains `sections[]` (same stats) and `lessons { completed, total }`.

### Visual design

- Design tokens in `styles.scss` (colors, spacing scale, radii, shadows, typography) for dark (default) and light themes via `[data-theme]`; Inter font via `@fontsource-variable/inter`; icons via `lucide-angular` (tree-shaken, bundled).
- Shared UI components in `web/src/app/shared/ui/`: page-header, stat-tile, progress-ring (SVG), progress-bar, section-card, badge, empty-state, skeleton loader.
- Sidebar: Dashboard, Questions, Soft Skills, Algorithms, .NET Internals, IL Explorer, Job Match, Mock Interviews (history list page `/interviews`).
- Dashboard: greeting + streak; KPI tiles (due today, cards mastered, problems solved, lessons completed); "Readiness by section" grid of rings; "Up next" panel (due cards CTA, next unsolved problem, next lesson); recent mock interviews; problems by section bars.
- Responsive down to ~768 px (sidebar collapses to icons).

## Left to the builder

Exact palette values, spacing scale, component APIs, copy text, and lesson prose — within the constraints above.
