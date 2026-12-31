# Spec: Revamp v2.1 correction, Program View front door

Status: ready for build. Max verdict Dec 31, 2026 on v2 live: feels worse, where is the Logix Program connection. Diagnosis agreed: v2 fused data underneath and buried the orientation layer. Today opens as a text inbox, Map sits one click away, only At risk TDLs get cards, org and subcontractors are tabs, procurement timing gone, no Program View identity. V2.1 fixes structure, not polish. It does not need to be perfect. Playable and fast.

## Correction in one line

First screen is the program. Program View is the front door, transactions behind it, Today queue is a module beside the map, not a hero sentence.

## First screen, Program

- Identity: program name invented Meridian Task Order, snapshot as-of and live date both visible, search carrying throughout.
- Metrics strip, present not main: deliverables accepted of due with RAG word, trip reports, travel authorizations tracked separately, open exceptions, money funded and billed with as-of. Every metric defined one click, every number links to its queue.
- TDL tiles, all carded, grouped by customer. Every tile equal structure: health word and RAG dot, TDL code and name, lead, late, due soon, travel counts, funded and billed, accepted documents count linking to records. At risk may carry stronger border, never the only card.
- Customer group header: customer, approver, TDL count, group health.
- Needs-you module on the same canvas, right rail or below metrics: consolidated queue top items, approve in place, link to full Work queue. Health sentence shrinks to one line above the map or goes. No giant type.
- What-changed module, compact, below or beside needs-you.
- Modular canvas carries: modules move, hide, resize, saved per persona, exceptions never hidden.

## Map tabs, named like the real thing

Tabs: TDL, Org, Subk. Those words, that order.

- TDL: tiles as above.
- Org: people and roles visual, who leads which TDL, reporting where seed supports it, click person opens inspector with their work queue, connections light. Not a flat list.
- Subk: subcontractors, vendor identity, Vendor ID join state, TDLs supported, workshare, unmatched listed plainly with owner.
- Inspector panel pattern from Program View: click tile, person, or subcontractor, inspector shows summary and links into transactions. Search finds name, role, TDL, subcontractor from every screen.

## Restore what v2 dropped

- Procurement timing views: cycle graphs with own scales, hover month and value, distribution detail. On TDL story and a program-level module.
- Accepted document links prominent on tile and TDL story, opening deliverable records.
- Snapshot versus live delta on tiles and metrics, labeled, owned when they disagree.

## Keep from v2

Honesty layer untouched: invariants v1 and v2, defined metrics, exceptions as work, government draft invisibility, reconciliation owned, helper citations, command palette, density choice, consolidated Work queue, Money one view, Admin readiness, TDL story one scroll. Consolidation counts must not regress.

## Acceptance, checker owned

1. First-screen screenshot at 1440px: a fresh reader sees program identity, customer groups, all TDL tiles carded, metrics strip, needs-you module, without scrolling or clicking. Checker judges.
2. Program connection test: from first screen, one click to a TDL story, one click to org person queue, one click to subcontractor unmatched item, one click to accepted document record.
3. Tabs read TDL, Org, Subk. Search from first screen finds a person, a subcontractor, a TDL.
4. Metrics strip numbers reconcile to queues; TR and TAR separate; snapshot and live both labeled.
5. check.sh green, invariants unchanged or stronger, pilot updated for first screen.
6. Visible checkpoint: screenshot of first screen pushed before any redo loop. Max steers on evidence.

## Boundaries

Invented data only. No real names, codes, figures. Front end only, static Pages. Plain human speak, no em dashes. Branch revamp-v21, pull request only, no merge without Max. Does not need to be perfect.
