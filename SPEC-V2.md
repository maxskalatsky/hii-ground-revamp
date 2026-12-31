# Spec: HII Ground Revamp v2, dream big

Status: ready for build. Max direction Dec 31, 2026: v1 uplifted the current state but still looks like an older enterprise tool. V2 breaks from that. Modular design principles, top tier usability, simple areas for the eye to see, consolidate when needed. We do not have video of the entire tool or product requirements, so this is a pipe dream on purpose. Archi dreams big inside the boundaries below.

## What changes from v1

V1 kept the real tool's structure and made it honest. V2 keeps the honesty and drops the structure. The module names can stay where users know them, but nothing else owes the old tool anything: not the nav, not the tables-first density, not the taxonomy, not the screen-per-module sprawl.

Program View fuses in as the orientation layer. One app, two layers: map and transaction. TDL tiles, customer grouping, health, org, subcontractors, money glance with as-of date, accepted document links. Every tile, person, and dollar figure links into the transaction behind it. Shared IDs and definitions underneath. Snapshot versus live labeled on every number.

## Demo objectives, in priority order

1. First screen answers three questions in five seconds: am I okay, what needs me, what changed. Nothing else competes.
2. The eye always knows where to go. One primary thing per area, whitespace does the grouping, color means status and nothing else.
3. Consolidation over navigation. Fewer places, each place complete. A user finishes a job without touring modules.
4. Modular canvas. Every block is a module a persona can show, hide, reorder, and resize. Layout is theirs, saved, resettable.
5. Map to transaction in one click. Program View orientation and HII Ground execution feel like one product because they are one product here.
6. Keyboard and search first. Command palette reaches every record and every action. Mouse is optional.
7. Honesty carries over from v1 untouched: defined metrics, exceptions as work, drafts invisible to government, reconciliation owned, invented data only.

## Design principles

- Simple areas for the eye. Each screen has one hero area, one supporting area, one quiet area. If everything is emphasized, nothing is.
- Cards over tables by default. Tables are one view mode where density earns it, with column control. Board and list modes where state or ownership is the question.
- Progressive disclosure in three beats: summary on the card, detail in a drawer, full record on its own page only when the job needs it.
- Consolidate when needed. Home and My Work merge into one Today surface. Approvals across deliverables, travel, and procurement merge into one queue with module labels. Money is one view: glance, categories, project codes, reconciliation, unmapped, in that order on one scroll.
- Type does hierarchy. Large quiet numbers, small clear labels, no shouting headers, no dark dense chrome.
- Motion with purpose. Drawer slides, card reorder, state change confirmation. Nothing moves for decoration.
- Density is a user choice: comfortable default, compact for power users, saved per persona.
- Empty states teach. Every empty area says what belongs there, who puts it there, and what good looks like.
- Status is words first, color second. Never color alone.

## Surfaces

### Today, the fused home

- Hero: health sentence in plain words, for example "Two approvals waiting on you, one money break needs an owner, everything else on track." Generated from the data, always true.
- Needs you: one consolidated queue across modules, sorted by what blocks whom, aging shown, approve or open in place.
- What changed: digest since last visit, grouped by TDL, plain words.
- Money glance module, metric modules with definitions one click, announcements quiet at the bottom.
- Modular canvas: drag to reorder, hide, resize. Persona defaults differ. Reset layout always available.

### Map, Program View fused

- TDL tiles grouped by customer, health word and color, lead, late and due soon counts, money glance per tile.
- Org view: people, roles, who leads what, click a person to see their work queue.
- Subcontractors: vendor, TDLs, workshare, Vendor ID join state, unmatched listed plainly.
- Every element links into the transaction layer. Tile to TDL story, person to queue, dollar to financial line, document link to deliverable record.

### TDL story, one scroll

- One page per TDL that reads top to bottom: health sentence, money, deliverables, travel, procurement, people, documents. No tab tour.
- Sections collapse, counts reconcile to module totals, exceptions pinned at top of their section.

### Work queue, consolidated approvals

- One queue: deliverables, TARs, trip reports, RIPs, draft invoices. Filter by module, state, age, TDL. Bulk approve same-state items with exact confirmation list.
- Record drawer: summary, approval chain, audit trail, act without leaving the queue.

### Money, one view

- Glance, categories, project codes, reconciliation queue, unmapped. One scroll, sticky summary.
- Every break: both sources, delta, age, owner, next action. Mapping coverage as a defined metric with drill list.

### Admin as readiness

- Readiness board: roles, backups, approvers verified, templates, mapping coverage, import exceptions, training owner. Drill list attached to every score.
- Workflow editor visual: steps as a path, unassigned role breaks the path visibly, everywhere it matters.

### Helper

- Ask in plain words: "why is funded off," "what is late for T-107," "who approves TARs." Answers from definitions and the synthetic records, with links to the exact screen. No invented answers; if the data does not say, it says so.
- This is a prototype helper over invented data. Label it as such on screen.

## Synthetic dataset

Same seed discipline as v1, extended: org and subcontractor records for the Map layer, change events for the digest, enough history for what-changed to be true. Deterministic, one seed file, deliberate defects stay: unassigned TAR roles, unmapped money, funded disagreement, late items, stuck procurement chains.

## Invariants

All ten v1 invariants carry unchanged, plus:

- The Today health sentence is generated from the data and is always true. If it says two approvals waiting, the queue shows two.
- What-changed digest items each link to a record that exists and shows that change in its audit trail.
- Map counts reconcile to transaction counts. Tile late count equals deliverable queue late count for that TDL.
- Layout changes persist per persona and reset restores defaults. A hidden module never hides its exceptions from Today.
- Helper answers cite the record or definition they came from. No citation, no answer.

## Acceptance checks, owned by the checker

V1 checks carry, plus:

1. Five-second test: screenshot of Today at desktop size, a fresh reader can state health, needs, and changes without scrolling. Checker judges, builder does not.
2. Consolidation count: primary nav items and clicks from Today to approve a deliverable, to a TDL money line, to a reconciliation break. Report the numbers; fewer than v1 or explain why not.
3. Modular canvas pilot: hide, reorder, resize, reload, reset, per persona. Exceptions still surface with modules hidden.
4. Map to transaction pilot: tile to TDL story to deliverable record to approval, counts reconciling at each step.
5. Command palette pilot: keyboard only, find a TDL, a person, a deliverable, run approve, open money. No mouse.
6. Visual bar: no screen reads as dense dark enterprise table by default. Checker screenshots every surface at 1440px and judges against the principles above.

## Boundaries

- Invented data only, Meridian Task Order, invented people and TDL IDs. No real names, codes, or figures.
- Front end only, static GitHub Pages, no backend, roles shown not enforced.
- Plain human speak, no em dashes anywhere.
- Branch and pull request only. No merge, no publish without Max.
- Dream big inside these boundaries. If a principle and a v1 screen conflict, the principle wins and NOTES.md records the trade.
