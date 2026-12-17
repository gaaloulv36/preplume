<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="branding/preplume-logo-dark.svg">
    <img alt="Preplume" src="branding/preplume-logo-light.svg" width="300">
  </picture>
</p>

<p align="center"><b>Interview prep for every field — study smart, practise for real, walk in ready.</b></p>

<p align="center">
  .NET 10 · ASP.NET Core · EF Core SQLite · Roslyn · Angular 21 · runs 100% locally
</p>

---

Preplume is a local, single-user web app for preparing job interviews in your field: technical questions, behavioral practice and mock interviews. Its first complete field, Software Engineering, was built around one engineer's profile (.NET, architecture, AI engineering), and all content is plain files you can extend. No accounts, no LLM calls, no network access at runtime — your data stays on your machine.

### Fields

Preplume is organised by **field** (Software Engineering, Mechanical Engineering, Electrical & Electronics and Marketing). You pick yours on first launch and can switch any time from the sidebar; questions, study, mock interviews, Job Match and the dashboard follow it, while XP, the daily goal and ranks stay shared across fields. All four are available. Mechanical covers strength of materials, thermodynamics and heat transfer, fluids and hydraulics, machine design and materials, manufacturing and quality, and GD&T, CAD and FEA; Electrical covers circuits and electronics, power systems, machines and drives, automation and PLCs, embedded systems and signals, and electrical safety and installation; Marketing covers strategy and brand, digital channels and campaigns, analytics and experimentation, content and social, product marketing and growth, and case questions with budgets. The code tools appear only in Software Engineering. Fields are defined in `content/tracks.json`.

## Features

| Area | What you get |
|---|---|
| **Dashboard** | Readiness ring per section, due cards, streak, "Up next" suggestions, recent mock interviews and problem progress. |
| **Questions** | ~410 cards grouped into sections, studied with spaced repetition (SM-2). Software Engineering: .NET & C#, Backend, APIs, Databases, Design Patterns & Architecture, Web & Frontend, AI & LLM, Cloud & DevOps, Domain & Optimization. Mechanical Engineering (72 cards): Mechanics & Strength of Materials, Thermodynamics & Heat Transfer, Fluids, Hydraulics & Pneumatics, Machine Design & Materials, Manufacturing & Quality, and Drawings, GD&T, CAD & Simulation. Electrical & Electronics (72 cards): Circuits & Electronics, Power Systems & Distribution, Electrical Machines & Drives, Automation, PLC & Control, Embedded, Digital & Signals, and Standards, Safety & Installation. Marketing (72 cards): Strategy & Brand, Digital Channels & Campaigns, Analytics & Experimentation, Content, Copy & Social, Product Marketing & Growth, and Case Questions & Budgeting. |
| **Soft Skills** | 12 practical lessons (STAR stories, "tell me about yourself", conflict, feedback, negotiation, …) with completion tracking and links to behavioral practice. |
| **Algorithms** | 28 C# problems solved in a browser editor and judged by Roslyn against visible and hidden tests. |
| **.NET Internals** | 18 low-level problems — `Span<T>`, `stackalloc`, pooling, `Interlocked`, custom awaitables, unsafe code. |
| **IL Explorer** | Compile a snippet and read the IL it produces, Debug vs Release, including compiler-generated state machines. |
| **Job Match** | Paste a job ad to see your strengths, your gaps, a coverage score and a study list — then start a mock interview on it. |
| **Mock Interviews** | Timed sessions with self-scoring, model answers revealed after you answer, and a history of past sessions. |
| **Mythic Ranks** | Earn XP for real learning (reviewing due cards, solving problems, finishing lessons, answering mock-interview questions) and climb a ladder of Greek-god ranks from Mortal to Zeus, with a rank hero on the dashboard, a Ranks page, XP toasts and a level-up celebration. Ranks never go down. |
| **Themes** | Polished dark (default) and light themes; the choice is remembered. |

## Live demo

Try the backend-free demo at **https://gaaloulv36.github.io/preplume/**. It is the same Angular app with no backend: every `/api` call is answered in your browser from a bundled catalog, and your progress is kept in this browser's `localStorage` only.

- Works in the demo: dashboard, spaced-repetition study (SM-2), soft-skills lessons, job match, mock interviews, and browsing problems with their visible tests.
- Mythic Ranks work in the demo too: the XP ledger lives in this browser's `localStorage` (per browser, never synced). Solve XP needs the full app, because the demo has no code judge.
- Needs the full app (`dotnet run`): the C# code judge (submitting a solution) and the IL Explorer, which need Roslyn on the server. Reference solutions are not shipped in the demo.

## Quick start

Prerequisites: **.NET 10 SDK** and **Node 24**.

```powershell
# terminal 1 — API on http://localhost:5080
dotnet run --project src/InterviewPrep.Api

# terminal 2 — web app on http://localhost:4200 (proxies /api to :5080)
cd web
npm ci        # first time only
npx ng serve
```

Open **http://localhost:4200**.

## Documentation

| Guide | Contents |
|---|---|
| [docs/architecture.md](docs/architecture.md) | How the solution is put together: projects, the code judge, data model, API, frontend. |
| [docs/development.md](docs/development.md) | Dev mode, production build, Docker, tests, troubleshooting. |
| [docs/content-guide.md](docs/content-guide.md) | Adding sections, topics, cards, lessons and coding problems. |
| [branding/README.md](branding/README.md) | The Preplume name, logo files and colours. |
| [docs/superpowers](docs/superpowers) | Original design specs and implementation plans. |

## Before you rehearse

Behavioral STAR answers are private and optional: `content/cards/behavioral.json` is gitignored and local-only, so it is not part of the public repository. If you create it (see [docs/content-guide.md](docs/content-guide.md)), the app picks it up; if not, everything else still works. That file and the soft-skills lessons contain `[FILL IN]`, `[CONFIRM]` and `[TEMPLATE]` markers. Replace them with your own real experience — the app never invents your stories.

## Project status

Personal project. All rights reserved.
