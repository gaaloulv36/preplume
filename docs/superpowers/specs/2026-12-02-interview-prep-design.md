# Interview Prep App — Design

**Date:** 2026-12-02
**Owner:** single user, runs locally
**Source profile:** a .NET / AI engineer's CV (not stored in this repository)

## Purpose

A personal web app to prepare for technical interviews at any company whose job
description fits the owner's profile. It has three pillars:

1. **Profile-driven question bank:** technical, concept and behavioral
   questions for every skill on the CV, studied as flashcards with spaced
   repetition.
2. **Algorithms:** LeetCode-style C# problems. The user's code is compiled with
   Roslyn and judged against test cases.
3. **Low-level .NET:** runtime-internals exercises (memory, `Span<T>`, structs,
   GC, `unsafe`, async state machines, threading). They run on the same judge,
   and an **IL Explorer** shows the IL the compiler generates (Debug vs Release).

There are also two cross-cutting features:

- **Job matcher:** paste a job description to see which skills it asks for, how
  they map to the profile (strengths vs gaps), and a ranked study list. One click
  starts a mock interview on those topics.
- **Mock interview:** a timed session of N questions. You write an answer,
  reveal the model answer, and score yourself 0–4. Session history and per-topic
  progress feed the dashboard.

## Decisions (fixed)

| Area | Decision |
|---|---|
| Backend | ASP.NET Core Minimal API, .NET 10, C# |
| Frontend | Angular 21 (standalone components, signals), TypeScript |
| Code judge | Roslyn compile + execute in a separate child process (`InterviewPrep.Runner`), killed on timeout |
| AI | **None.** All content is static, curated JSON/Markdown/C# files in `content/` |
| Users/hosting | Single user, local; no auth; SQLite (EF Core); optional Docker image |
| Backend tests | NUnit (matches CV) |
| Ports | API `http://localhost:5080`; Angular dev server `http://localhost:4200` proxies `/api` |

## Content model

Content lives in files under version control and is loaded read-only at startup.
User state (reviews, submissions, sessions) lives in SQLite.

- `content/topics.json`: every skill topic, with synonyms (used for job-description
  matching) and `profileWeight` (0 = not on the CV, so a gap; 1–3 = strength).
- `content/cards/<topicId>.json`: question cards for that topic.
- `content/problems/<section>/<problemId>/`: `problem.json` (metadata and tests),
  `description.md`, `starter.cs`, `solution.cs`. The section is `algorithms` or
  `dotnet-internals`.

### Topics derived from the CV (profileWeight ≥ 1)

csharp-language, dotnet-runtime-internals, async-concurrency, aspnet-core-webapi,
rest-odata, signalr, sql-databases, ef-core, clean-architecture-ddd, solid-design-patterns,
plugin-event-architecture, microservices-messaging (incl. MQTT), testing-nunit,
docker-cicd (Docker, GitLab CI, TeamCity, SonarQube), observability (Grafana,
Prometheus, Loki), angular-typescript, python-fastapi, ai-llm-engineering (RAG,
embeddings, MCP, agents, prompt/context engineering), optimization-algorithms
(genetic algorithms, metaheuristics, routing), erp-wms-aps-domain, azure-cloud,
product-management, behavioral.

### Common job-description topics not on the CV (profileWeight 0, shown as gaps)

kubernetes, kafka, rabbitmq, redis, aws, graphql, grpc, blazor, react, terraform, nosql-cosmos.

### Minimum seed content

- ≥ 6 cards per CV topic (≥ 130 cards in total), including ≥ 15 behavioral cards
  in STAR format drawn from the owner's own CV achievements. These cards are
  private: `content/cards/behavioral.json` is gitignored and optional, and the app and tests work without it.
- ≥ 25 algorithm problems covering these patterns: arrays/hashing, two pointers,
  sliding window, stack, binary search, linked list, trees, graphs (BFS/DFS,
  topological sort), heap, intervals, dynamic programming, greedy, backtracking,
  plus ≥ 2 optimization problems tied to the CV (TSP-style pick route, knapsack).
- ≥ 15 dotnet-internals problems (e.g. implement `ArrayPool`-style buffer reuse,
  `Span<T>` parsing without allocations, a ring buffer `struct`, a thread-safe LRU
  cache, a custom awaitable, bit manipulation, `stackalloc`, an
  `Interlocked`-based counter, `IDisposable` patterns, a string builder without LINQ).

## Code judge contract

The user's code must declare `public class Solution` with a public instance
method named by the problem's `methodName`. Each test case gives the arguments
and the expected result as JSON. Results are compared as JSON, optionally
ignoring order for arrays. Limits: 5 s timeout per run, stdout truncated at
64 KB, `unsafe` allowed. Compile errors report line and column **relative to the
user's code**. Hidden tests show only pass/fail.

## Non-goals

Authentication, multi-user features, cloud deployment, LLM features, languages
other than C#, and code-sandbox security beyond process isolation and a timeout
(the only user is the owner, running their own code).
