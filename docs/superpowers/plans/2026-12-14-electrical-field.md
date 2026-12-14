# Electrical Field Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make Electrical & Electronics a ready field with about 72 original cards.

**Architecture:** Content-only work, split into two halves, the same pattern as Mechanical. Part 1 adds all 6 sections and topics plus the first three card files. Part 2 adds the remaining three card files and flips the field to ready.

**Spec:** `docs/superpowers/specs/2026-12-14-electrical-field-design.md`

## Global Constraints

- Section, topic and card ids come from the spec table. Every section uses `"track": "electrical"`. Each topic has `profileWeight` 1. Card files are `content/cards/<topic-id>.json`.
- Each topic has about 12 cards. Every card has:
  - a `shortAnswer`: at most 3 sentences, 10–80 words, at most 400 characters. The checker must exit 0.
  - a `level`.
  - a full answer of 120–300 words.
- Units and arithmetic must be correct.
- All text is original. Standards are named, never quoted.
- Level mix: about 18% junior, 38% mid, 30% senior and 14% olympian. Afterwards the global olympian share must be within 10–15% for both the full and public sets.
- Synonyms must be specific. Add no-false-hit tests for software ads that mention CAN, SPI, Ethernet or embedded.
- Never commit `content/cards/behavioral.json` or `.claude/`. Stage explicit paths only.
- Run every suite and both builds.

## Review Focus

1. Safety statements (arc flash, lockout/tagout, earthing, RCD ratings) are correct.
2. Worked numbers are right: three-phase power, power factor, voltage drop, slip and fault current.
3. Software Job Match is unchanged, and software and firmware ads don't drift into Electrical.
4. Mechanical's "thermal management" synonym has been reconsidered.
5. The demo shows Electrical as ready.

---

### Task 1: Electrical content, part 1

**Files:**
- `content/sections.json` and `content/topics.json`: add all 6 sections and topics.
- Card files for `elec-circuits-electronics`, `elec-power-systems` and `elec-machines-drives`.
- `ContentTests.cs`: the section mapping, plus `ElectricalPart1_HasAtLeast10CardsPerTopic`.
- JobMatcher no-false-hit tests.

Electrical stays coming-soon in this task. The checker and all suites must be green.

Commit: `content: electrical part 1 (circuits, power, machines)`

### Task 2: Electrical content, part 2, and go live

**Files:**
- Card files for `elec-automation-control`, `elec-embedded-signals` and `elec-safety-installation`.
- `content/tracks.json`: set Electrical to ready.
- README.
- Tests:
  - `ElectricalPart2_HasAtLeast10CardsPerTopic`
  - Electrical is ready, and its `/api/tracks` count is correct.
  - A Job Match test: an electrical job ad scored with Electrical scope finds at least 4 Electrical topics, and the scope drops software topics.
  - The olympian share is in range.

Also reconsider Mechanical's "thermal management" synonym.

All suites and both builds must be green.

Commit: `content: electrical part 2 and enable the field`
