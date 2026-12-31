# Build packet for Archi: HII Ground Revamp v2, dream big

Sarah sequences and owns acceptance. Archi decomposes inside the task. Same VP of Engineering criteria as repo builds, plus the light verify pass on synthetic data only. Sarah QA and Max UAT unchanged. No merge, no publish without Max.

Reminder that travels with every HII build packet: Archi cannot see HII systems or a governing repo. SPEC-V2.md, SPEC.md, PROGRAM-VIEW-BRIEF.md, and the synthetic dataset are the whole world. The brief describes the real Program View structurally; structure transfers, data does not.

## Goal

Rebuild the revamp as the product it should be, not an uplift of the old tool. Modular canvas, top tier usability, simple areas for the eye, consolidation over navigation, Program View fused in as the map layer. V1 proved honesty. V2 proves desire: a program team should open this and feel the tool is on their side.

## Why

Max verdict on v1: uplifted current state, still looks like an older enterprise tool. We do not have the full tool on video or product requirements, so there is no recreation duty left. This is a pipe dream build. Dream big inside the boundaries.

## What done looks like

- Today surface with true health sentence, consolidated needs-you queue, what-changed digest, modular canvas with hide, reorder, resize, per-persona saved layout and reset.
- Map layer fused: TDL tiles by customer, org, subcontractors, every element linking into transactions, counts reconciling.
- TDL story one scroll, work queue consolidated across modules with record drawer, money one view with reconciliation queue, admin readiness board with visual workflow path, helper answering from definitions and records with citations.
- Command palette, keyboard first. Density choice comfortable and compact.
- Seed extended deterministically, deliberate defects kept. scripts/check.sh updated: v1 invariants plus v2 invariants, pilot covering canvas, map to transaction, palette, helper citations.
- NOTES.md updated: design decisions and why, trades where principle beat v1 screen, save-format keys do-not-rename, invented list.
- Pull request with screenshots of every surface at 1440px, consolidation counts versus v1, check output, tested versus untested, light verify pass report.

## Out of scope

- Real data, real people, real codes, real figures. Backend, accounts, enforced permissions.
- Recreating screens we have not seen. Design past evidence freely, flag it invented.
- Decoration that does not help orientation. Motion only with purpose.

## Hard boundaries

- Branch revamp-v2 from latest main. Pull request only, never push to main.
- Read SPEC-V2.md, SPEC.md, BUILD-PACKET.md, NOTES.md first. Acceptance checks owned by the checker. Do not edit a check to pass it.
- V1 honesty invariants carry untouched: defined metrics, exceptions as work, government draft invisibility, reconciliation owned, search finds what tabs show.
- No em dashes anywhere, code comments included. Plain human speak.
- Static GitHub Pages, no build step to view. Status words first, color second. No horizontal page scroll at 1440px.
- Report blockers instead of working around them. Smallest reasonable choice, flagged invented, when spec is silent.

## Feeling and quality bar

Calm, spacious, confident. One hero per screen. Whitespace groups, type hierarchizes, color only means status. It should feel like a modern product a team chooses, not a system a contract imposes. If a screen could pass for the old tool with new paint, redo it.

## Verify before handoff

1. scripts/check.sh green, output in PR. Invariants v1 plus v2, pilot canvas, map to transaction, palette keyboard only, helper citations.
2. Walk the simple user path yourself. Five-second Today test on your own screenshot, honestly.
3. Light verify pass on synthetic data. Defects found and fixed, or none found.
4. Invented-data audit grep clean. Em dash grep zero.
5. State what persists, what syncs, what reaches Max. Layout persistence per persona labeled browser-only with keys in NOTES.md.

## Report format

PR description: what was built, screenshots every surface, consolidation counts versus v1, check output, tested versus untested, design trades, decisions needing Max taste, blockers. Short.

## Swarm split, approved by Max Dec 31, 2026

Archi splits this build into parallel agents by surface, one integrator, Sarah checks, merge stays Max. Split:

1. Today and modular canvas: health sentence, needs-you queue, what-changed, hide, reorder, resize, per-persona layout.
2. Map layer: TDL tiles, org, subcontractors, links into transactions, count reconciliation.
3. TDL story and work queue: one-scroll story, consolidated approvals, record drawer, bulk approve.
4. Money: one view, categories, project codes, reconciliation queue, unmapped, mapping coverage.
5. Admin readiness, helper, command palette: readiness board, visual workflow path, helper citations, keyboard first.
6. Integrator: seed extension, shared design system and components, routing, scripts/check.sh and pilot, final PR. Integrator merges lanes, resolves conflicts, owns the report.

Contracts freeze before parallel work starts: seed schema, design tokens, component rules, route names, invariant list. No lane edits a check to pass it. Lanes report blockers to the integrator, integrator reports to Max in the PR. Taste conflicts go to Max, not settled by vote.
