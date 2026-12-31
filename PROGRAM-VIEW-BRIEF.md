# Program View brief for Archi: what to fuse, structure only

This brief describes the real LOGIX Program View structurally so the Map layer fuses the right thing. No real names, TDL codes, people, or figures appear here or may appear in the build. Invented equivalents only, Meridian Task Order.

## What Program View is

A static snapshot orientation layer Max runs alongside the transaction system. It cannot self-update; data is refreshed by hand and the snapshot date matters. Its job is orientation and exceptions, not approvals. Approvals stay in the transaction system. That split is the design: map layer orients, transaction layer executes.

Three tabs today:

- TDL: task orders grouped by customer, health shown as plain RAG dots, lead, deliverable and travel metrics per TDL, accepted document links, procurement cycle timing.
- Org: people, roles, reporting, who leads which TDL. Sorted by TDL. Click a person, connections light up.
- Subk: subcontractors, vendor identity, workshare, which TDLs they support. Vendor ID join is the hard part; unmatched is listed, never hidden.

Search carries throughout: name, role, TDL, subcontractor. One search box, everything findable.

## Design judgments already made, carry them

- Metrics present, not the main thing. Numbers support orientation; they do not dominate the screen.
- Trip reports and travel authorizations tracked separately, never blended into one travel number. Different owners, different meaning.
- Plain RAG dots with words. No decorative gauges.
- Procurement timing shown as cycle views with their own scales, hover shows month and value. Detail view shows distribution, not just average.
- Share everything inside the program. No role-based hiding in the map layer. Government and external scoping lives in the transaction layer personas.
- Large desktop is the design driver. Clean consistent layout, no wow for its own sake in v1; v2 earns calm modern, still no decoration that fights orientation.
- Snapshot intelligence only, labeled. Every number carries as-of. If sources disagree, the screen says so with the delta. Never silently pick one.

## What fusion means in v2

- Map layer modules on the Today canvas and their own Map surface: TDL tiles by customer, org, subcontractors, money glance, accepted documents.
- One click from map to transaction: tile to TDL story, person to their work queue, subcontractor to their deliverables and procurement, dollar to financial line, document to deliverable record.
- Counts reconcile across layers. Tile late count equals queue late count. If they ever differ, screen shows both and the delta, owned.
- The snapshot weakness becomes a feature when labeled: as-of date, source, delta when live transaction data has moved past the snapshot.

## What not to copy

- Static file limits, manual link gathering, hand-refreshed data. In v2 the seed is the source and counts reconcile by construction.
- Tab-per-audience sprawl. Consolidate: map modules compose on canvas, TDL story carries detail.
- Any real program content. Structure transfers, data does not.
