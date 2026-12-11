# Fields Phase 2: Mechanical Engineering — Design

**Date:** 2026-12-11
**Builds on:** `2026-12-10-fields-tracks-foundation-design.md`. This makes the `mechanical` track ready with its own content. It is the first field where the code tools are hidden.

## Content

Six sections, each with one topic. About 72 original cards, roughly 12 per section:

| Section (id) | Topic (id) | Covers |
|---|---|---|
| Mechanics & Strength of Materials (`mech-mechanics`) | `mech-strength-of-materials` | free-body diagrams, stress/strain, Hooke's law, beams (bending, shear, deflection), torsion, buckling, stress concentration, failure theories (von Mises, Tresca), fatigue and S-N curves |
| Thermodynamics & Heat Transfer (`mech-thermal`) | `mech-thermo-heat` | laws of thermodynamics, cycles (Rankine, Brayton, refrigeration), efficiency/COP, conduction/convection/radiation, heat exchangers (LMTD, effectiveness), insulation |
| Fluids, Hydraulics & Pneumatics (`mech-fluids`) | `mech-fluids-hydraulics` | Bernoulli, Reynolds number, pressure losses, pumps (curves, NPSH, cavitation), hydraulic and pneumatic circuits, valves, actuators |
| Machine Design & Materials (`mech-design`) | `mech-machine-design` | shafts, bearings, gears, belts, fasteners and preload, springs, tolerances and fits (ISO 286), material selection, steels and alloys, heat treatment, corrosion |
| Manufacturing & Quality (`mech-manufacturing`) | `mech-manufacturing-quality` | machining, casting, forming, welding, additive manufacturing, DFM/DFA, lean, 5S, SPC/Cp-Cpk, FMEA, root cause (8D, 5 Whys) |
| Drawings, GD&T, CAD & Simulation (`mech-cad`) | `mech-cad-gdt-fea` | drawing standards, GD&T (datums, position, profile, MMC), tolerance stack-ups, CAD best practice, FEA (meshing, boundary conditions, convergence, validation) |

Rules:
- Every card has a `shortAnswer` (≤ 3 sentences, 10–80 words, ≤ 400 characters) and a `level`.
- Rough level mix: 20% junior, 40% mid, 28% senior, 12% olympian.
- Questions are written the way mechanical interviewers ask them, including short worked numeric examples where that's natural (e.g. a beam deflection estimate).
- Standards are named, not quoted: ISO/ASME exist as facts, but no standard text is reproduced.
- All writing is original. Formulas are standard engineering facts and fine to use.
- Accuracy matters. An independent reviewer with an engineering lens checks every card's physics, units and numbers.
- Job Match synonyms per topic: "mechanical engineer", "SolidWorks", "CATIA", "Creo", "GD&T", "FEA", "ANSYS", "hydraulics", "thermodynamics", "HVAC", "machining", "CNC", "lean manufacturing", "FMEA", and so on. Avoid generic single words, as before.
- Core (the behavioral cards and soft-skills lessons) shows in Mechanical too, unchanged.

## Platform changes

- **More than one field can be ready.** Drop the loader rule "exactly one ready track" and replace it with "at least one ready". `mechanical` becomes ready, with no features. Electrical and Marketing stay coming soon.
- **Start-up fallback** (from the Phase 1 review): before the fields list loads, the app must not send a stale or wrong field.
  - The stored field id is sent only once the list has loaded and confirmed it is ready. Until then, field-scoped requests wait.
  - Pages and the demo stay consistent.
  - Picking Mechanical never briefly shows Software data.
- **Dashboard in a field without the code judge.** Hide the "Problems solved" tile and the "Next problem" suggestion, and keep the layout balanced. Software is unchanged.
- **Picker and switcher.** Mechanical becomes selectable and shows its card count. No other UI changes are needed: the code tools hide automatically, which Phase 1 already built.
- **Demo.** The catalog includes the Mechanical cards. The guard and dashboard behave the same as locally.
- **Olympian share.** The existing global 10–15% test stays, and the new cards must keep both sets in range.

## Non-goals

Calculation practice mode (numeric answers with tolerance); field-specific XP; Electrical and Marketing content.
