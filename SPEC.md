# Spec: HII Ground Revamp v1

Status: ready for build. Max directed spec and build instructions Dec 31, 2026.

Evidence base: Dec 31, 2026 walkthrough capture and analysis, held privately. Screens seen: landing, task order Home, Details, Financial Projects and Funding, Initiation PIR, Deliverables Submissions, Documents empty state, User Access and Workflows with TAR configuration. Screens not yet captured are listed under Open evidence; where this spec designs past the evidence, it says so and the design is invented for the prototype.

## Demo objectives, in priority order

1. A non-expert can orient in two clicks: what program, what needs attention, what changed. No training, no taxonomy tour.
2. The workflow core reads as real: deliverables, approvals, travel, procurement, financials, each with states a user can follow end to end on synthetic data.
3. Metrics are defined where they appear. Every number can answer: counted how, over what period, against what threshold.
4. Exceptions surface themselves. Unassigned roles, unmapped money, reconciliation breaks, and overdue items appear as work, never as a silent zero.
5. Search carries throughout. Every screen is reachable by searching a name, a TDL, a document, or a dollar figure.
6. The comparison is honest. Same structure and module names as the real tool, invented records only, so the usability difference is the only variable.

## Hard boundaries

- Invented data only. No real program data, no real people, no real TDL codes, no real figures anywhere in the repo or the build. Program label is invented: Meridian Task Order. People are invented. TDL IDs are invented, format T-101 and up.
- Front end only. No backend, no accounts, no live connection, no permissions enforcement. Roles are shown and switchable for demo, not enforced.
- Not a production replacement and never described as one. Production needs the data model, Costpoint rules, workflow states, roles, migration, and security approval.
- Plain human speak in all copy. No em dashes anywhere, code comments included.
- Branch and pull request only. No merge, no publish without Max.

## Users the design serves

Five personas, switchable in the prototype so each home view can be judged:

1. Program admin: owns configuration, roles, reconciliation queue, readiness.
2. TDL lead: owns deliverables, travel, procurement for their TDLs.
3. Finance: owns funding, mapping, invoices, forecast.
4. Government approver: sees only what is submitted to government, approves or rejects, never sees drafts or internal sausage making.
5. External stakeholder: scoped to one TDL, read and respond only.

The real tool's sharpest trust break was a Home showing Open Items 0 while TAR workflow roles sat unassigned in admin. Every persona home in this revamp inherits the defects that persona owns.

## Information architecture

The real tool has thirteen top sections before More, two nav rows, dropdown taxonomy. The revamp keeps the module names and puts task entry points above them.

Primary nav, one row: Home, My Work, TDLs, Deliverables, Travel, Procurement, Financial, Documents, Admin.

- Home: attention first, money glance, module entry.
- My Work: everything assigned to the current persona, grouped by what blocks whom. This is the approval queue with aging.
- TDLs: list and detail. The entity spine everything hangs from.
- Deliverables, Travel, Procurement, Financial, Documents: module workspaces, same names as the real tool.
- Admin: workflows, roles, readiness preflight, program rules. Program Configuration, Program Excellence, Details, Staffing, Schedule, Risk, and Performance fold into these or wait for evidence; they do not get top-level slots in v1.

Search sits in the header on every screen, searches TDLs, people, deliverables, travel, procurement, project codes, and documents, and shows grouped results with the owning module labeled.

## Screens

### Home

- Attention list first: unassigned workflow roles, reconciliation breaks, unmapped money, late deliverables, approvals waiting on the current persona, each with owner and age. Zero means zero in the data.
- Metric cards, four, each with definition one click away: Open Items, Avg Cycle Time, On-Time Rate, Compliance. Definitions under Metric contract below. No blank dash card; if a metric cannot compute, the card says why.
- Money glance: negotiated ceiling, funded, invoiced to date, each labeled with source and as-of date. If sources disagree, the card shows both values and the delta, and links to the reconciliation queue. It never shows a warning without amount, age, and owner.
- Announcements and action items with real empty states that say what would appear there and who puts it there.

### TDL list and detail

- List: ID, name, customer, lead, health, deliverables late and due soon, funded, percent burn. Filter by customer, lead, health. Sort by any column. Column control.
- Detail: header with lead, customer, period, ceiling, funded; tabs for Deliverables, Travel, Procurement, Financial, Documents, People. Every tab shows only that TDL's records, counts reconcile to the module lists.
- Design past evidence: TDL detail inside the real tool is not yet captured. This layout is invented for the prototype and marked as such in NOTES.md.

### Deliverables

- Queue at scale: total, scheduled, submitted, in review, approved, rejected, late, due soon, with the real tool's filter set kept: Late or Due Soon, Your Review, All, Late, Due Soon, Scheduled, Submitted, In Review, Approved, Rejected.
- Search by CDRL, date range, saved views, export of the current view.
- Bulk approve for items in the same state and step, with a confirmation that lists exactly what will change. Mass approval is a named user need at large scale.
- Detail: submission, workflow step history, version history, rejection loop with reason, government visibility state, audit trail with actor, timestamp, before, after.
- Aging on every open item. Assignee load visible to admin.

### Travel

- TAR list and detail, trip report list and detail, approval chain visible on the record: Travel step, then Project Lead step, internal versus government steps labeled.
- Government approver persona sees submitted TARs only. Drafts never appear in a government view. This is a tested invariant, not a hope.
- Design past evidence: TAR and trip report forms are not yet captured. Fields are invented to the minimum the workflow needs and marked as such.

### Procurement

- One chain view: ROM to RIP to PO, states on the record, who holds it now, how long it has sat.
- List filterable by state, TDL, age. Detail shows the full chain with timestamps and the funding line it draws on.
- Design past evidence: procurement transaction screens are not yet captured. Chain states are invented from the process record: ROM submitted, RIP submitted, RIP approved, PO issued, invoiced.

### Financial

- Category table kept from the real tool: Labor, Long-Distance Travel, Materials and Equipment, ODCs, Unmapped, Task Order Total. Columns ceiling, funded, billed, ETC, EAC, open commitments, delta, percent burn. Option year toggle, filters, expand all.
- Project code rows: ID, level, PM, type, money fields, percent burn. Column control and freeze panes; the table fits the viewport at desktop width with no horizontal page scroll.
- Reconciliation queue as a first-class screen: each break with source A, source B, delta, first seen, last refresh, owner, status, affected TDL or CLIN, resolution note. Unmapped money is a queue item with an owner, not only a table row.
- Ceiling appears once per scope with its label explained: total negotiated versus exercised to date are different numbers and the screen says which is which.

### Admin: workflows, roles, readiness

- Workflow list kept: Deliverables review, RIPs, TARs, TR, Draft Invoices. Step editor shows step type internal or government, and the real options: Required, Require signature, Can edit in place, Act early if urgent, Pin to specific person.
- A workflow with an unassigned required role shows as not ready everywhere it matters: Admin list, Home attention list for the admin persona, and the module it serves. It cannot present as healthy.
- Readiness preflight per task order: roles assigned, backups named, government approvers verified, templates present, financial mapping coverage, deliverable import exceptions, training owner. Score only with the drill list attached, never a naked percent.
- Roles view: who can do what, internal and external, scoped by entity. External stakeholder invite flow shown as prototype states.

### Documents and search results

- Documents: populated state and empty state. Empty state says what belongs here and who adds it.
- Search results grouped by type with module labels, keyboard navigable.

## Metric contract

Every metric card carries: name, plain definition, numerator, denominator, period, scope, source, refresh, owner, threshold, drill path.

- Open Items: count of records in a non-terminal state assigned to the current persona or their owned queues, including configuration defects they own. Period: now. Drill: My Work filtered.
- Avg Cycle Time: mean calendar days from submission to terminal approval for deliverables closed in the trailing 90 days. Numerator sum of days, denominator closed count. Drill: closed deliverables in period.
- On-Time Rate: deliverables approved on or before due date divided by deliverables due in the trailing 90 days. Drill: due-in-period list with late items flagged.
- Compliance: required workflow roles assigned divided by required workflow roles, across active workflows. If below 100 percent, the card lists the unassigned roles. This replaces the real tool's blank dash with a number that explains itself.

## Synthetic dataset

Seeded, deterministic, shaped like the real thing, invented throughout:

- One task order, Meridian, 12 TDLs across 4 invented customers, 18 invented people across the five personas.
- Deliverables: about 240 records across all states, with late and due-soon items seeded deliberately, rejection loops with reasons, version history on a subset.
- Travel: about 40 TARs and 30 trip reports across states, including drafts that must never show in government view.
- Procurement: about 30 chains across ROM, RIP, PO, invoiced states, with two stuck chains aged past threshold.
- Financial: categories and project codes that mostly reconcile, with three deliberate defects: one unmapped money line, one funded source disagreement with a delta, one option year carry error. Each defect is a reconciliation queue item with owner and age.
- Workflows: five workflows from the real list, TAR workflow seeded with both roles unassigned on purpose, so the Home attention list and Compliance card have something true to show.
- Dataset lives in one seed file, named in NOTES.md. Every screen reads from it. No record exists on a screen that is not in the seed.

## Invariants, plain English, checked every build

- Every TDL in the synthetic set appears exactly once in every list that claims to show all TDLs.
- Every subcontractor joins to exactly one Vendor ID or is listed as unmatched. No silent drops.
- Headcount and money totals reconcile to the synthetic source set. If a total does not reconcile, the screen says so where the number sits.
- No name, TDL, or figure appears that is not in the synthetic source set.
- Search finds what the tab shows. A record visible in a list is findable by its name and its ID.
- An exception count of zero means zero exceptions in the data. Unassigned, unmapped, and overdue items always count.
- Every metric on screen carries its definition within one click.
- Draft records never appear in the government approver or external stakeholder view.
- A workflow with an unassigned required role never presents as ready on any screen.
- Module counts reconcile: deliverable state counts sum to the total; TDL tab counts sum to module totals.

## Acceptance checks, owned by the checker

The builder does not edit these checks to pass them.

1. Simple user path walked end to end in the real host: open the published page, switch persona, search a TDL, filter deliverables, open a record, follow an approval chain, export a view. Screenshot at desktop size.
2. Scripted pilot in repo, run by the builder before handoff, output shown: open, search, filter, open a record, approve, export, switch to government persona, confirm no drafts.
3. Invariants as property checks in scripts/check.sh, output shown. Any invariant that cannot be checked is labeled untested, never passed silently.
4. No em dashes anywhere in the build. Plain human speak in all copy.
5. Invented-data audit: grep the build for real names, real TDL codes, and real figures from the capture notes. Zero hits required.
6. No horizontal page scroll at 1440px desktop width on any screen. Tables manage their own overflow with column control.
7. What persists, what syncs, what reaches Max: stated in the handoff. Browser-only state is labeled as browser-only, with save-format keys named in NOTES.md under a do-not-rename warning.
8. Light verify pass: after checks, the builder spends a bounded pass trying to break the changed path on synthetic data and reports defects found and fixed, or none found.

## Visual system

- Palette: navy #0d2d6b, blue #006699 and #0069AA, deep blue #003560 and #004F82, teal #00C99C, page wash #f7f9fb, ink #1a1a1a, muted grays #6b7280 and #9ca3af, hairlines #e2eaf0 and #d0dce8.
- Home is calm. Density is earned in Financial and Deliverables tables, with column control, freeze panes, saved views, and export parity.
- Status is never color alone. Every RAG state carries a text label.
- Secondary text meets contrast minimums. Small type is for table data, not for labels a user must read to act.
- Desktop first, large screen is the design driver. Narrow window behavior degrades gracefully, no double scrollbars.

## Out of scope, v1

- Real data, real people, real task orders, live connections, accounts, enforced permissions.
- Staffing, Schedule, Risk, Performance, Program Excellence workspaces. No evidence captured yet; they enter scope when screens land.
- Template builder, form field admin, notification sending. Shown as states only where the workflow needs them.
- Mobile app. Narrow browser only.

## Open evidence, widens scope when captured

Priority order: TDL detail full scroll; procurement list and one RIP detail; TAR create, TAR approve, TR submit; deliverable submission detail with rejection loop and audit; Reconcile Codes screen and one unmapped break; user access roles and external invite; Home as government user and as TDL lead; metric definition source; Change-request spreadsheet; roadmap and backlog. Screenshots only if allowed inside the customer environment. Structure and labels enough, values can be masked.
