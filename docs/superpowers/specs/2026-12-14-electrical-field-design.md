# Fields Phase 3: Electrical & Electronics — Design

**Date:** 2026-12-14
**Builds on:** the fields foundation and the Mechanical phase.
**Changes:** content only. The platform already supports several ready fields, hides the code tools, and has a dashboard that adapts to the field. This phase makes `electrical` ready, with its own content and no features.

## Content

Six sections, one topic each, about 72 original cards (about 12 per topic):

| Section (id) | Topic (id) | Card ids | Covers |
|---|---|---|---|
| Circuits & Electronics (`elec-circuits`) | `elec-circuits-electronics` | `ece-NN` | Ohm/Kirchhoff, Thevenin/Norton, AC phasors and impedance, RLC and resonance, filters, op-amps, diodes, BJTs and MOSFETs, power supplies (linear vs switching) |
| Power Systems & Distribution (`elec-power`) | `elec-power-systems` | `eps-NN` | three-phase systems, real/reactive/apparent power, power factor correction, transformers, per-unit, fault and short-circuit current, protection coordination, harmonics |
| Electrical Machines & Drives (`elec-machines`) | `elec-machines-drives` | `emd-NN` | induction motors (slip, torque curve), synchronous and DC machines, motor starting (DOL, star-delta, soft starter), VFDs, regenerative braking, motor protection |
| Automation, PLC & Control (`elec-automation`) | `elec-automation-control` | `eac-NN` | PLC scan cycle, IEC 61131-3 languages, I/O and interlocks, SCADA/HMI, PID tuning, sensors and transmitters (4–20 mA), fieldbus and industrial Ethernet, functional safety concepts |
| Embedded, Digital & Signals (`elec-embedded`) | `elec-embedded-signals` | `ees-NN` | digital logic, microcontrollers, interrupts, ADC/DAC and sampling (Nyquist, aliasing), serial buses (UART, SPI, I²C, CAN), PCB layout, signal integrity, EMC |
| Standards, Safety & Installation (`elec-safety`) | `elec-safety-installation` | `esi-NN` | earthing systems (TN/TT/IT), cable sizing and voltage drop, RCDs and breakers, arc flash and lockout/tagout, inspection, testing and commissioning, hazardous areas |

Rules (the same as Mechanical):
- Every card has a `shortAnswer` (≤ 3 sentences, 10–80 words, ≤ 400 characters) and a `level`.
- Card answers are 120–300 words, with correct units and checked arithmetic.
- Standards are named only (IEC 60364, IEC 61131-3, IEC 61508, NFPA 70E). No standard text is reproduced. All writing is original.
- Level mix: about 18% junior, 38% mid, 30% senior and 14% olympian. The full-set olympian share is now 10.65%, just above the 10% floor, so this phase must raise it.
- Job Match synonyms are specific terms only: "PLC", "SCADA", "Siemens TIA Portal", "Allen-Bradley", "EPLAN", "VFD", "power systems", "protection relay", "IEC 61131", "PCB design", "Altium", "embedded C" and so on.
  - No generic single words.
  - Tests must check that software ads don't false-hit. Watch "embedded", "CAN", "SPI" and "Ethernet", which also appear in software and firmware ads.
  - "Embedded C" and "firmware" may legitimately overlap with the Software field. Keep them in Electrical, but make sure Job Match scoped to Software is unchanged.
- Review the Mechanical synonym "thermal management", which overlaps with electronics, now that Electrical exists.
- An independent reviewer with an electrical-engineering background checks every card's physics, numbers and safety statements. Any wrong safety claim counts as Critical.

## Platform

- Electrical becomes `ready` with features `[]`, and the README lists it.
- No code changes are expected. If the content reveals a gap (for example icons), fix it minimally.

## Non-goals

Calculation practice mode; circuit diagrams; Marketing.
