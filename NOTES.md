# Notes

Goal, decisions and why, what did not work, what is next. Reasons live here because summaries lose them.

## Goal

Prove, with a playable prototype, that the HII Ground workflow core can carry a product wrapper worth using: orientation in two clicks, metrics defined, exceptions surfaced, search throughout. The comparison point is the real tool as captured Dec 31, 2026: 13 nav sections, undefined metrics, Open Items showing 0 while roles sat unassigned, a funded reconciliation warning, unmapped money, 1,841 deliverables.

## Decisions

- Dec 31, 2026, Max: public repo, invented data only, same posture as the existing portal mock. Real structure and module names stay; every record is made up.
- Dec 31, 2026: front end only. Production replacement is out of scope until data model, Costpoint rules, workflow states, roles, migration, and security approval exist.
- Boundary with Program View: Program View is the map and exception layer. This revamp is the transaction system presentation: approvals, financials, audit. Neither replaces the other.

## Save-format keys

None yet. When the prototype persists anything in the browser, keys get named here with a do-not-rename warning before the build that introduces them.

## What did not work

Nothing yet. First build has not started; SPEC.md is the gate.

## Next

1. Max reviews SPEC.md demo objectives and v1 scope.
2. Missing screens land as Max captures them: TDL detail, RIP to ROM to PO, TAR and trip report flows, deliverable audit, unmapped money, roles and external views, metric definitions, Martha spreadsheet. Each one widens what v1 can honestly recreate.
3. Archi build packet goes out only after spec approval.
- Dec 31, 2026, Max: Claude does all design in code for this build. No Gemini concept stills. Portal design is layout, states, and tables, judged playable, not from stills. Gemini slice, if ever, is decoration after v1 proves orientation.
