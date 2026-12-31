# Notes

Goal, decisions and why, what did not work, what is next. Reasons live here because summaries lose them.

## Goal

Prove, with a playable prototype, that the HII Ground workflow core can carry a product wrapper worth using: orientation in two clicks, metrics defined, exceptions surfaced, search throughout. The comparison point is the real tool as captured Dec 31, 2026: 13 nav sections, undefined metrics, Open Items showing 0 while roles sat unassigned, a funded reconciliation warning, unmapped money, 1,841 deliverables.

## Decisions

- Dec 31, 2026, Max: public repo, invented data only, same posture as the existing portal mock. Real structure and module names stay; every record is made up.
- Dec 31, 2026: front end only. Production replacement is out of scope until data model, Costpoint rules, workflow states, roles, migration, and security approval exist.
- Boundary with Program View: Program View is the map and exception layer. This revamp is the transaction system presentation: approvals, financials, audit. Neither replaces the other.

- Dec 31, 2026, Max: Claude does all design in code for this build. No Gemini concept stills. Portal design is layout, states, and tables, judged playable, not from stills. Gemini slice, if ever, is decoration after v1 proves orientation.
- v1 build: every screen reads from one view object per persona, made by `view()` in `js/model.js`. Search, exports, and counts read the same object. Drafts cannot leak through a screen because they are removed before any screen runs.
- v1 build: reconciliation breaks are worked out from the data, then matched to the queue. A break that is in the data and missing from the queue fails the checks.
- v1 build: browser changes are saved as a list of actions and replayed on the seed. The seed is never edited, so Reset always works.
- v1 build: the demo date is fixed at Jan 15, 2027. Ages and lateness stay the same whenever the page is opened.
- v1 build: the approval trail is the one repeated visual. Round steps are internal, square steps are government. It always says who has it and for how long.
- v1 build: status red, amber, and green are not in the SPEC.md palette, so three dark shades were added. Each one also has a shape and words.

## Invented past evidence

The real screens for these have not been captured. Layout, fields, and rules are made up for the prototype.

- TDL detail: the whole layout, header, and tabs.
- TDL health: At risk is 3 or more late. Watch is anything late, an open break, or burn above 95 percent.
- Travel request and trip report fields: travelers, place, dates, purpose, estimate, actual cost.
- A third TAR step, Government approval, after the Travel and Project Lead steps. SPEC.md needs a government approver to act on travel, and both named roles are empty on purpose.
- Who sits in every workflow step, and that government steps follow the customer.
- Deliverable steps: Quality check, Program review, Government approval. Submitted means nobody has reviewed it yet. In Review means at least one step is done.
- Procurement: chain states come from SPEC.md. Who holds each state, the two RIP review steps, and the 30 day stuck limit are invented.
- A rejected RIP goes back to ROM submitted inside the team. Government sees RIP rejected.
- Trip report and invoice steps, and all invoice records.
- Financial: three contract years, project code format, Delta as ceiling minus EAC, burn as billed over funded.
- Settling a break: the forms, and that the closed base year never moves.
- Government view: submitted records for all four customers, with internal steps folded into one. Funding shows the contract file only.
- Stakeholder view: one TDL, records already sent to government, documents marked for stakeholders, and questions to answer.
- Metric targets: 15 days, 90 percent, 14 day item age. SPEC.md asks for a threshold and does not give one.
- Extra seeded problems beyond the spec list: one subcontractor with no Vendor ID, one held import row, one role with no backup. Each gives a required check something true to find.

## Save-format keys

DO NOT RENAME THESE KEYS. Renaming one drops what people saved. They live in this browser only. Nothing syncs and nothing is sent.

- `hiiGround.v1.persona`: the persona last chosen.
- `hiiGround.v1.changes`: approvals, edits, and notes, as a list of actions.
- `hiiGround.v1.views`: saved Deliverables views, by persona.
- `hiiGround.v1.columns`: hidden columns, by table.

Each value is `{"v":1,"data":...}`. A value that cannot be read is ignored and the page loads without it.

## Libraries

The page uses none. No outside fonts, scripts, or calls. The checks use Node 22 and playwright 1.63.0 with Chrome, on the builder's machine only.

## What did not work

- Hiding step names was not enough for the outside views. A version still showed when the lead first saved it. Outside views now show the date it was sent.
- Skipping a step that was made optional moved the record without saying so in the audit trail. The random run in the checks found it.
- Approving the draft invoice made invoiced and billed disagree with no explanation. Home now shows the difference and why.
- The first project code table was wider than the window at 1440. Narrower columns fixed it without hiding any.

## Not covered

- Can edit in place and Act early if urgent are saved but do not change routing. SPEC.md names them and does not say what they do.
- No create forms for travel, procurement, or documents. Their screens have not been captured.
- Queue size was tested at 240 deliverables, not 5,000.

## Next

1. Max decides the open items in the v1 pull request.
2. Missing screens land as Max captures them. The order is in SPEC.md under Open evidence.
- Dec 31, 2026, Max: v1 uplifted current state, still looks like an older enterprise tool. V2 direction: modular design principles, top tier usability, simple areas for the eye, consolidate when needed, Program View fused as map layer. No full-tool video or product requirements, pipe dream build, Archi dreams big inside boundaries. SPEC-V2.md and BUILD-PACKET-V2.md written.
- Dec 31, 2026, Max: next time we give Archi what to build, say it does not need to be perfect. Especially on v2. Speed and playable over polish-complete.
