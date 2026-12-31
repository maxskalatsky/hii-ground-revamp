# V2 contracts, frozen Dec 31, 2026 before lanes started

Five lanes build surfaces in parallel. One integrator owns everything shared. If a contract is wrong, report it. Do not change it.

## Who owns what

| Lane | Files | Registers |
|---|---|---|
| 1 Today | `js/canvas.js`, `js/screens-home.js`, `css/lane-today.css` | `screens.today` |
| 2 Map | `js/screens-map.js`, `css/lane-map.css` | `screens.map`, `records.person`, `records.subcontractor`, `records.vendor`, `records.document` |
| 3 Story and work | `js/screens-modules.js`, `css/lane-work.css` | `screens.tdl`, `screens.work`, `records.deliverable`, `.tar`, `.tr`, `.chain`, `.invoice` |
| 4 Money | `js/screens-money.js`, `css/lane-money.css` | `screens.money`, `records.recon`, `records.code` |
| 5 Admin, helper, palette | `js/screens-admin.js`, `js/helper.js`, `js/palette.js`, `css/lane-admin.css` | `screens.admin`, `screens.workflow`, `screens.ask`, `screens.search`, `records.definition` |
| Integrator | everything else | seed, `model.js`, `orient.js`, `ui.js`, `ground.js`, `app.js`, `app.css`, `index.html`, all of `scripts/` |

## Routes

`#/today`, `#/map?view=tdls|people|vendors|documents`, `#/tdl/ID?at=SECTION`, `#/work?scope=mine|others|all&kind=&module=&state=&tdl=&age=&find=&flag=&lens=&view=list|board|table`, `#/money?sel=exercised|BASE|OY1|OY2&open=&at=SECTION`, `#/admin?at=SECTION`, `#/admin/WORKFLOWID`, `#/record/ID`, `#/person/ID`, `#/search?q=`, `#/ask?q=`.

Any surface plus `open=ID` shows that record in the drawer. Build that link with `ctx.peek(id)`. Use `ctx.peek` for a record inside a list, so the user keeps their place. Use `M.hrefOf(id)` for a real move. TDLs, people, and workflows always use `M.hrefOf`. One clash: on Money, `open` is the drawer. Expanded rows use `x=` with keys joined by a dot, or `x=all`.

## Registering

```js
Ground.screens.NAME = (ctx, id) => ({ title, html });
Ground.records.KIND = (ctx, id) => ({ title, html });  // ctx.mode is "drawer" or "page". Start html with an h1.
Ground.on("name", (el, event, api) => {});       // click on [data-act="name"]
Ground.submit("name", (form, data, api) => {});  // form[data-act="name"]
Ground.change("name", (el, event, api) => {});   // input or select with data-act="name"
Ground.after((main, ctx, api) => {});            // after every draw
Ground.keys((event, ctx, api) => true);          // return true if you used the key
Ground.command((ctx, text) => [{ id, label, hint, run: (api) => {} }]);  // palette actions
```

`ctx`: `v` (the persona's view), `q` (query), `path`, `sel` (picked IDs), `index` (search index), `mode`, `peek(id)`, `density`.
`api`: `ctx()`, `state()`, `go(hash)`, `setQ(patch, replace)`, `draw()`, `change(action, doneText)`, `askApprove(type, ids)`, `setPersona(id)`, `setDensity("compact")`, `peek(id)`, `dialog(html, wide)`, `closeDialog()`, `toast(text)`, `store.get(key, fallback)`, `store.set(key, data)`, `sel`.

Ready made `data-act` values: `approve-ask` (`data-type`, `data-id`), `reject-ask`, `submit`, `advance`, `done-action`, `sort`, `page`, `setq` (`data-k`, `data-val`), `export`, `metric` (`data-id` is open, cycle, ontime, compliance, or mapping), `defs` (`data-ids` is glossary IDs without the prefix, joined by commas), `close`, `density`. Forms: `respond`, `match`, `map-money`, `resolve-break`, `note-break`. Changes: `col`, `pick`, `pick-all`, `wf-set` (`data-wf`, `data-step`, `data-field`). A select or input with `data-q="name"` writes itself to the address.

## Data rule

Read only from `ctx.v` and the functions on `GroundModel`. `ctx.v.s` is the raw state. Use it only for lookups the view already allows (`customers`, `periods`, `categories`, `subs` names, `invites` for the persona, `program`). Never list records from it. That is what keeps drafts out of the government view.

Useful: `M.sentence(v)`, `M.tdlSentence(v, id)`, `M.queue(v, filters)`, `M.digest(v, since)`, `M.latest(v)`, `M.mapTiles(v)`, `M.org(v)`, `M.heldBy(v, id)`, `M.subcontractors(v)`, `M.cycles(v, tdl)`, `M.accepted(v, tdl)`, `M.metrics(v)`, `M.mappingCoverage(v)`, `M.readiness(v)`, `M.moneyTable(s, sel, keep)`, `M.breakValues(s, b)`, `M.glossary(v)`, `M.get(v, id)`, `M.kindOf(id)`, `M.search(index, text)`.

## Components, from GroundUI

`hero`, `clauses`, `mod`, `sec`, `row` and `count`, `big`, `meter`, `facts`, `seg`, `teach`, `trail`, `status`, `table`, `fresh`, `who`, `tdlLink`, `link`, `opts`, `esc`, `date`, `shortDate`, `stampText`, `money`, `pct`, `plural`, `dayText`. Read `js/ui.js` for arguments.

## Design rules

- One hero, one supporting area, one quiet area per surface. If two things shout, turn one down.
- Every surface opens with a true sentence built from data. Clauses are links.
- Color is status only. Blue is for things you can click. No tinted panels, no colored headers, no icons as decoration.
- Status is words first. Use `U.status`. Never a bare dot.
- Whitespace groups. A box inside a box is a mistake.
- No table by default. `U.table` is only for a view the user picked, or real figures in columns.
- Numbers are large, light, and quiet. Labels are small and plain.
- Every number says how fresh it is. Put `U.fresh("live", v.asOf)` or `U.fresh("snapshot", date)` on the module, section, or hero side that holds it.
- Travel requests and trip reports are counted apart, always.
- Empty areas use `U.teach`: what belongs here, who puts it here, what good looks like.
- Motion only shows what changed. Under 220 ms. Respect reduced motion.
- Copy is plain and short. No em dashes, no en dashes. Avoid hyphens in prose. Buttons say what they do.
- Both densities must work. Use the tokens, not fixed sizes.
- No sideways page scroll at 1440. Works down to 390.
- Every ID, name, and dollar figure on screen must be in the persona's data and findable by search. Do not print a figure you computed that search cannot find. Totals over a filter are fine as counts, not dollars.

## Hooks the pilot uses

- Today: `#canvas`, `[data-mod="needs|changed|money|metrics|map|work|announcements"]`, `[data-act="arrange"]`, then `[data-act="mod-hide"]`, `[data-act="mod-show"]`, `[data-act="mod-earlier"]`, `[data-act="mod-later"]`, `[data-act="mod-size"][data-size]`, all with `data-id`, `[data-act="layout-reset"]`, `[data-act="caught-up"]`, `.mod-grip` to drag.
- Map: `[data-tile="ID"]` holding `[data-count="late|soon|tars|trs"]` with the live number as its text.
- TDL story: section IDs `money`, `deliverables`, `travel`, `procurement`, `people`, `documents`, `cycles`. The first `.n` in a section heading is its record count. Travel shows two counts, `[data-count="tars"]` and `[data-count="trs"]`.
- Work: `#queue` holds `.row[data-key]`, or `#t-work` in table view, or `.board` in board view. Filters `#f-module`, `#f-state`, `#f-tdl`, `#f-age`, `#f-find`. `#bulk` approves what is picked. `#pick-all`. `#views` is the saved views menu, with `#view-name`.
- Records: `.trail`, `#audit`, `[data-act="approve-ask"]`, `.rec-st` for status.
- Money: section IDs `categories`, `recon`, `unmapped`, `carry`, `invoices`. Table ID `t-codes`. Rows `[data-break="ID"]`.
- Admin: `[data-check="ID"]` per readiness check, sections `workflows` and `rules`. Workflow: `#wf-ready`, `#wf-0-assignee`, `#wf-0-backup`, `#wf-0-required` and so on.
- Palette: `dialog#palette`, input `#cmd`, results `[role="option"]`, the chosen one `[aria-selected="true"]`. Opens on Ctrl K, Cmd K, or slash.
- Helper: `#answer`, each citation `[data-cite="ID"]`.

## Exports the checks use

- `js/canvas.js` in Node: `{ defaults(persona), normal(persona, junk), hide(l, id), show(l, id), move(l, id, index), size(l, id, 4|6|8|12), surfaced(v, layout) }`. A layout is `[{ id, size, hidden }]`. All pure. `surfaced` returns every exception key a user can still reach from Today.
- `js/helper.js` in Node: `{ answer(v, question) }` giving `{ known, text, cites: [{ id, label, href }] }`. `href` is `M.hrefOf(id)`. No network. Later a model can sit behind this one function.

## Storage

Keys live in `ui.js`. Lanes use `api.store` with `layout`, `views`, `seen`. Shape for each is an object keyed by persona.
