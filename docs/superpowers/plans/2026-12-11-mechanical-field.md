# Mechanical Field Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make Mechanical Engineering a ready field with about 72 original cards. Allow more than one field to be ready. Fix the start-up field fallback. Hide the code-judge widgets on the dashboard in fields that don't have the code judge.

**Architecture:**
- Platform changes come first. Mechanical stays coming-soon until its content exists.
- Content goes in two halves. The second half also flips Mechanical to ready.

**Tech Stack:** .NET 10, NUnit; Angular 21 + Vitest; Node scripts.

**Spec:** `docs/superpowers/specs/2026-12-11-mechanical-field-design.md` (it builds on `2026-12-10-fields-tracks-foundation-design.md`)

## Global Constraints
- **Sections**, in sections.json, after the existing ones, all with `"track": "mechanical"`. Each has one topic, with the ids, names and coverage from the spec table:

  | Section | Topic |
  |---|---|
  | `mech-mechanics` | `mech-strength-of-materials` |
  | `mech-thermal` | `mech-thermo-heat` |
  | `mech-fluids` | `mech-fluids-hydraulics` |
  | `mech-design` | `mech-machine-design` |
  | `mech-manufacturing` | `mech-manufacturing-quality` |
  | `mech-cad` | `mech-cad-gdt-fea` |

  Card files are `content/cards/<topic-id>.json`, with card ids `msm-NN`, `mth-NN`, `mfl-NN`, `mmd-NN`, `mmq-NN` and `mcg-NN`.
- **Cards:** about 12 per topic. Each has a `shortAnswer` (≤ 3 sentences, 10–80 words, ≤ 400 characters; the checker must exit 0) and a `level`. The level mix is roughly 20% junior, 40% mid, 28% senior and 12% olympian. The global olympian share stays at 10–15% for both the full and public sets. Answers are 120–300 words, with correct units and numbers.
- **Originality:** all writing is original. Formulas and standard names (ISO 286, ASME Y14.5, ISO 1101) are facts. No standard or textbook text is reproduced.
- **Topic synonyms:** specific terms only (tools, methods, standards). No generic single words like "design" or "quality". The existing no-false-hit tests must stay green.
- **Track rules:**
  - At least 1 ready track; more than one may be ready.
  - Mechanical becomes `ready` with features `[]` only in Task 3.
  - Electrical and Marketing stay coming-soon.
- **Privacy:** never commit `content/cards/behavioral.json`.
- **UI:** tokens only. Check at 375 px and in both themes. The normal build stays free of demo code.

## Review Focus
1. A user who switches to Mechanical never sees a flash of Software data, and no 400s appear at start-up.
2. Opening `/problems` or `/il` directly in Mechanical shows the guard page, and the nav hides them.
3. The dashboard in Mechanical has no problem tiles or suggestions and no empty gaps. Software is unchanged.
4. Job Match with a mechanical ad, in Mechanical, scores the mechanical topics. A software ad in Software is unchanged.
5. The demo mirrors all of this.

---

### Task 1: Multi-ready fields, start-up fallback, field-aware dashboard

**Files:**
- `ContentLoader.cs` (the ready rule)
- the loader tests and the content test for the ready count
- `web/src/app/core/field.service.ts`, plus the pages that use `trackId`
- the dashboard component, html and spec
- the demo interceptor, if it duplicates the ready rule

**Interfaces:**
- Loader: there must be at least 1 ready track. Zero ready tracks throws.
- `FieldService`:
  - `ready: Signal<boolean>` is true once the tracks have loaded.
  - `trackId: Signal<string | null>` is null until loaded, then the validated stored id, or else the first ready id.
  - Pages wait for a non-null `trackId` before loading field-scoped data.
- Dashboard: when `!field.has('codeJudge')`, hide the "Problems solved" tile and the "Next problem" up-next item. The stat grid reflows with no gap.

Steps:
- [ ] **Failing tests:**
  - Loader: two ready tracks load; zero ready throws.
  - FieldService: no field-scoped request goes out before the tracks load; a stored coming-soon id falls back.
  - Dashboard: in a fixture track without codeJudge, the problem tile and next-problem suggestion are hidden; with codeJudge they are shown.
  - Demo: the interceptor accepts a fixture with two ready tracks.
- [ ] RED run.
- [ ] Implement.
- [ ] Get all suites and both builds green.
- [ ] Commit `feat: multiple ready fields, start-up field fallback, field-aware dashboard`.

### Task 2: Mechanical content, part 1

**Files:**
- `content/sections.json` and `content/topics.json`: add all 6 mechanical sections and topics, with synonyms.
- `content/cards/mech-strength-of-materials.json`, `mech-thermo-heat.json`, `mech-fluids-hydraulics.json`
- `ContentTests.cs` (section mapping)

Mechanical stays `coming-soon` here. Sections that belong to a coming-soon track must be allowed: check the loader, and relax it only if it blocks this.

Steps:
- [ ] Failing tests: the section mapping includes the 6 mech sections; each of the 3 topics has at least 10 cards.
- [ ] Write the content. The checker must exit 0.
- [ ] Get all suites green.
- [ ] Commit `content: mechanical part 1 (mechanics, thermal, fluids)`.

### Task 3: Mechanical content, part 2, and go live

**Files:**
- `content/cards/mech-machine-design.json`, `mech-manufacturing-quality.json`, `mech-cad-gdt-fea.json`
- `content/tracks.json` (Mechanical becomes `ready`)
- `ContentTests.cs`
- `JobMatcher` tests (a mechanical ad finds the mechanical topics)
- README: Mechanical is listed as available

Steps:
- [ ] **Failing tests:**
  - Each of the 3 topics has at least 10 cards.
  - Mechanical is ready.
  - `/api/tracks` reports Mechanical as ready with the right count.
  - A Job Match mechanical ad scored in Mechanical finds at least 4 mech topics.
  - The olympian share stays in range.
- [ ] Write the content and flip Mechanical to ready.
- [ ] Get all suites and both builds green.
- [ ] Commit `content: mechanical part 2 and enable the field`.
