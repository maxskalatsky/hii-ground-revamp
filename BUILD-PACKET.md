# Build packet for Archi: HII Ground Revamp v1

Sarah sequences and owns acceptance. Archi decomposes inside the task. Same VP of Engineering criteria as repo builds, plus the light verify pass on synthetic data only. Sarah QA and Max UAT unchanged. No merge, no publish without Max.

Reminder that travels with every HII build packet: Archi cannot see HII systems or a governing repo. SPEC.md and the synthetic dataset are the whole world. Anything not in them is invented only where the spec says invent, and flagged where invented, in NOTES.md.

## Goal

Build the v1 prototype in SPEC.md: a front-end revamp of the HII Ground portal that proves the workflow core can carry a product wrapper worth using. Orientation in two clicks, metrics defined, exceptions surfaced, search throughout, honest comparison against the real tool's structure with invented records only.

## Why

The real tool has a real workflow core and a thin product wrapper: thirteen nav sections, undefined home metrics, Open Items 0 beside unassigned workflow roles, a reconciliation warning with no amount or owner, unmapped money as a table row. This prototype is the counter-argument made playable. If a non-expert cannot orient in two clicks, it has failed its first objective no matter how complete the modules are.

## What done looks like

- Every screen in SPEC.md built and reachable: Home, My Work, TDL list and detail, Deliverables queue and detail, Travel, Procurement chain, Financial with reconciliation queue, Admin workflows and readiness, Documents, search results.
- Five switchable personas, each home inheriting the defects that persona owns.
- Synthetic seeded dataset per spec, one seed file, deterministic, deliberate defects included.
- scripts/check.sh in repo running the invariant property checks and the scripted pilot, green, output shown in the pull request.
- NOTES.md updated: decisions and why, what did not work, save-format keys with do-not-rename warning, invented-past-evidence list.
- Pull request with screenshots at desktop size, tested versus untested list, and the light verify pass report.

## Out of scope

- Real data, real people, real TDL codes, real figures. Invented records only, program label Meridian Task Order.
- Backend, accounts, live connections, enforced permissions.
- Staffing, Schedule, Risk, Performance, Program Excellence workspaces.
- Template builder, form field admin, notification sending.

## Hard boundaries

- Branch revamp-v1 from latest main. Pull request only, never push to main.
- Read SPEC.md and NOTES.md first. The acceptance checks in SPEC.md are owned by the checker. Do not edit a check to pass it. If a check looks wrong, say so in the pull request and build to the spec as written.
- No em dashes anywhere, code comments included. Plain human speak in all copy.
- Static site, GitHub Pages, no build step required to view. Vanilla HTML, CSS, JavaScript unless you argue otherwise in the pull request before building on it.
- Search on every screen. Status never color alone. No horizontal page scroll at 1440px.
- Report blockers instead of working around them. If the spec is silent on something load-bearing, flag it in NOTES.md, make the smallest reasonable choice, and mark it invented.

## Feeling and quality bar

Calm home, honest numbers, exceptions as work. A program admin opening this should feel the tool is on their side: it tells them what is broken, who owns it, and how old it is, before they go looking. Tables can be dense where density earns its keep, with column control and saved views. Nothing decorative that does not help orientation. The comparison to beat is three tabs and two clicks to detail.

## Verify before handoff

1. Run scripts/check.sh. Invariant property checks and scripted pilot green, output pasted in the pull request.
2. Walk the simple user path yourself in the published preview: persona switch, search, filter, open record, approval chain, export, government view draft check.
3. Light verify pass: bounded attempt to break the changed paths on synthetic data. Report defects found and fixed, or none found.
4. Invented-data audit grep clean: no real names, TDL codes, or figures.
5. State what persists, what syncs, what reaches Max. Browser-only state labeled as browser-only.

## Report format

Pull request description carries: what was built, screenshots, check output, tested versus untested, invented-past-evidence list, decisions needing Max taste, blockers. Short. No summary of the spec back to us.
