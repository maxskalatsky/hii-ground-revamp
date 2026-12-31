# Spec: HII Ground Revamp v1

Status: draft for Max review. No build starts until demo objectives and scope are approved.

## Demo objectives, in priority order

1. A non-expert can orient in two clicks: what program, what needs attention, what changed. No training, no taxonomy tour.
2. The workflow core reads as real: deliverables, approvals, travel, procurement, financials, each with states a user can follow end to end on synthetic data.
3. Metrics are defined where they appear. Every number can answer: counted how, over what period, against what threshold.
4. Exceptions surface themselves. Unassigned roles, unmapped money, reconciliation breaks, and overdue items appear as work, never as a silent zero.
5. Search carries throughout. Every screen is reachable by searching a name, a TDL, a document, or a dollar figure.
6. The comparison is honest. Same structure and module names as the real tool, invented records only, so the usability difference is the only variable.

## Scope, v1

- Shell and navigation rebuilt around user questions, not the 13-section system taxonomy.
- Program home: attention list first, then money glance, then module entry points.
- Deliverables: list, filter, detail, approval states, audit trail view.
- Travel: TAR and trip report list and detail, approval chain visible.
- Procurement: RIP to ROM to PO chain as one readable flow.
- Financials: ceiling, funded, committed, actuals, with unmapped money shown as its own line, never folded in silently.
- Roles view: who can do what, internal and external, unassigned roles flagged.
- Synthetic seeded dataset shaped like the real one: multiple TDLs, deliverables in every state, travel in flight, procurement chains at every step, money that does not fully map on purpose.
- Scripted pilot in repo: walks the simple user path (open, search, filter, open a record, approve, export) on the synthetic data, run by the builder before handoff, check output shown.

## Out of scope, v1

- Any real data, real people, real task orders. Invented records only.
- Costpoint, OneStream, or any live connection. No backend, no accounts, no permissions enforcement. Roles are shown, not enforced.
- Production claims of any kind. This is a prototype that proves presentation, not a system of record.
- Screens we have no evidence for yet. They enter scope when captured: TDL detail scroll, deliverable submit and reject flow, financial unmapped reconcile flow, user account management, metric definition pages, Martha spreadsheet contents.

## Invariants, plain English, checked every build

- Every TDL in the synthetic set appears exactly once in every list that claims to show all TDLs.
- Every subcontractor joins to exactly one Vendor ID or is listed as unmatched. No silent drops.
- Headcount and money totals reconcile to the synthetic source set. If a total does not reconcile, the screen says so where the number sits.
- No name, TDL, or figure appears that is not in the synthetic source set.
- Search finds what the tab shows. A record visible in a list is findable by its name and its ID.
- An exception count of zero means zero exceptions in the data. Unassigned, unmapped, and overdue items always count.
- Every metric on screen carries its definition within one click.

## Acceptance checks, owned by the checker

The builder does not edit these checks to pass them.

1. Simple user path walked end to end in the real host: open the published page, search a TDL, filter deliverables, open a record, follow an approval chain, export. Screenshot at desktop size.
2. Scripted pilot output shown, all steps green, run against the seeded synthetic set.
3. Invariants verified by check script, output shown. Any invariant that cannot be checked is labeled untested, never passed silently.
4. No em dashes anywhere in the build. Plain human speak in all copy.
5. Invented-data audit: grep the build for real names, real TDL codes, and real figures from the capture notes. Zero hits required.
6. What persists, what syncs, what reaches Max: stated in the handoff. Browser-only state is labeled as browser-only.
7. Light verify pass: after checks, the builder spends a bounded pass trying to break the changed path on synthetic data and reports defects found and fixed, or none found.

## Build packet rules for Archi

- Goal, why, what done looks like, what is out of scope, hard boundaries. Feeling and quality bar over framework and system lists.
- Same VP of Engineering criteria as repo builds: Sarah sequences and owns acceptance, Archi decomposes inside the task.
- Reminder in every packet: Archi cannot see HII systems or a governing repo. The spec and the synthetic set are the whole world. Anything not in them is invented only where the spec says invent, and flagged where invented.
- Branch and pull request only. No merge, no publish without Max.
