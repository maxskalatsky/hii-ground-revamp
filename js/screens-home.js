// Today: am I okay, what needs me, what changed. Then a canvas each persona can arrange.
(function (root) {
  "use strict";
  const G = root.Ground, U = root.GroundUI, M = root.GroundModel, C = root.GroundCanvas;
  const { esc, money, plural, status, shortDate, stampText, date } = U;

  const NAMES = { needs: "Needs you", changed: "What changed", money: "Money", metrics: "Program metrics", map: "TDLs by customer", work: "Coming up", announcements: "Announcements" };
  const WIDTHS = [[4, "1/3", "one third"], [6, "1/2", "half"], [8, "2/3", "two thirds"], [12, "Full", "full"]];
  const store = U.store;

  // Kept in memory only. Leaving Today or changing persona puts both back.
  let arranging = "", all = "", grab = null;

  const layoutOf = (p) => C.normal(p, (store.get("layout", {}) || {})[p]);
  function save(p, l) { const x = store.get("layout", {}); if (l) x[p] = l; else delete x[p]; store.set("layout", x); }
  const STAMP = /^\d{4}-\d\d-\d\d \d\d:\d\d$/;
  function sinceOf(v) {
    const seen = store.get("seen", {})[v.persona.id], visit = v.s.visits[v.persona.id] || "";
    return typeof seen === "string" && STAMP.test(seen) && seen > visit ? { at: seen, caught: true } : { at: visit, caught: false };
  }
  // Records open beside the page. TDLs, people, and workflows have pages of their own.
  const MOVES = ["tdl", "person", "workflow"];
  const door = (ctx, id) => (M.kindOf(id) && !MOVES.includes(M.kindOf(id)) ? ctx.peek(id) : M.hrefOf(id));
  const live = (v) => U.fresh("live", v.asOf);
  const needsOf = (v) => M.queue(v, { scope: "mine" }).filter((w) => w.cls !== "later");

  /* Needs you: one list across modules, grouped by who is held up */
  function side(ctx, w) {
    if (w.canApprove) return `<button type="button" class="btn" data-act="approve-ask" data-type="${w.type}" data-id="${w.id}" id="ok-${w.id}" aria-label="Approve ${w.id}">Approve</button>`;
    if (w.action) return `<button type="button" class="btn" data-act="done-action" data-id="${w.action}" id="done-${w.action}">Mark done</button>`;
    const word = w.act || { "Unassigned role": "Fill the role", "No backup": "Add a backup", "Reconciliation break": "Settle it", "Unmapped money": "Map it", "Unmatched vendor": "Match it" }[w.kind] || "Open";
    return `<a class="btn" href="${hrefFor(ctx, w)}" aria-label="${esc(word)}: ${esc(w.title)}">${esc(word)}</a>`;
  }
  function hrefFor(ctx, w) {
    if (w.action) return "#/work?scope=mine&kind=asks";
    if (w.kind === "Question for you") return ctx.peek(w.href.split("/").pop());
    return M.kindOf(w.id) ? door(ctx, w.id) : w.href;
  }
  function needRow(ctx, w) {
    const v = ctx.v, c = U.count(w), t = w.tdl && v.tdls.find((x) => x.id === w.tdl);
    if (c.unit && !w.overdue && typeof w.dueIn !== "number") c.unit += w.ageText === "waiting" ? " waiting" : w.ageText === "open" ? " open" : "";
    const what = w.act === "Review" ? w.kind : w.cls === "questions" ? w.detail : w.detail && w.cls !== "roles" ? `${w.kind}. ${w.detail}` : w.detail || w.kind;
    const cost = w.amount || (w.act === "Review" && w.rec && (w.rec.amount || w.rec.estimate)) || 0;
    const money2 = cost ? `, <b>${money(cost)}</b>` : "";
    return U.row({ key: w.key, ...c, title: w.title, href: hrefFor(ctx, w), side: side(ctx, w), detail: `${esc(what)}${money2}${t && w.cls !== "breaks" ? `<span class="sep">, </span><a class="soft" href="#/tdl/${t.id}">${esc(t.id)} ${esc(t.name)}</a>` : ""}` });
  }
  function needs(ctx) {
    const v = ctx.v, list = needsOf(v), cap = ctx.density === "compact" ? 6 : 4, top = list.slice(0, cap), left = list.length - top.length;
    if (!list.length) return { n: 0, fresh: live(v), body: U.teach({ what: "Nothing needs you.", who: "Approvals, questions, late work, and money breaks land here as soon as they are yours.", good: "Empty is what good looks like." }) };
    const groups = M.GROUPS.map(([id, name]) => ({ name: id !== "later" && !v.internal ? "Blocks the program team" : name, items: top.filter((w) => w.group === id) })).filter((g) => g.items.length);
    return { n: list.length, fresh: live(v), body: `${groups.map((g) => `<h3 class="grp">${esc(g.name)}</h3><ul>${g.items.map((w) => needRow(ctx, w)).join("")}</ul>`).join("")}<p class="more"><a href="#/work?scope=mine">${left ? `${M.cap(M.word(left))} more in Work` : "Open the full queue in Work"}</a></p>` };
  }

  /* What changed: newest first, inside the TDL it belongs to. Your own steps and saved drafts sink. */
  function changed(ctx) {
    const v = ctx.v, me = v.person.id, since = sinceOf(v), d = M.digest(v, since.at);
    const again = since.caught ? '<button type="button" class="linkish" data-act="changed-again" id="changed-again">Show the earlier changes again</button>' : "";
    if (!d.total) return { fresh: live(v), body: `<div class="calm"><p>${status("Active", "You are caught up")}</p><p>Nothing has changed since ${esc(stampText(since.at))}. New steps on any record you can see will show here.</p>${again}</div>` };
    const small = (r) => r.actor === me || /^Saved a draft/.test(r.action), mine = (id) => v.tdls.some((t) => t.id === id && t.lead === me);
    const groups = d.groups.map((g) => {
      const items = g.items.slice().sort((a, b) => small(a) - small(b) || (a.at < b.at ? 1 : -1));
      return { ...g, items, minor: small(items[0]), at: items[0].at, own: mine(g.tdl) && !small(items[0]) };
    }).sort((a, b) => b.own - a.own || a.minor - b.minor || (a.at < b.at ? 1 : -1));
    const open = all === v.persona.id, cap = ctx.density === "compact" ? 5 : 3, shown = open ? groups : groups.slice(0, cap), per = open ? Infinity : 1;
    const one = (r) => `<li><a href="${door(ctx, r.id)}">${esc(r.title)}</a><span>${esc(r.actor === me ? r.text.replace(U.nameOf(v, me), "You") : r.text)}, <span class="nw">${esc(shortDate(r.at))}</span>.</span>${r.note ? ` <q>${esc(r.note)}</q>` : ""}</li>`;
    const extra = (g) => (g.items.length > per ? `<li class="muted">and ${esc(M.word(g.items.length - per))} more</li>` : "");
    return { n: d.total, fresh: live(v), body: `<p class="since">Since ${esc(stampText(since.at))}</p>
      ${shown.map((g) => `<div class="chg"><h3>${g.tdl ? `<a href="#/tdl/${g.tdl}">${g.tdl} <span>${esc(g.name)}</span></a>` : esc(g.name)}</h3><ul>${g.items.slice(0, per).map(one).join("")}${extra(g)}</ul></div>`).join("")}
      <p class="btns"><button type="button" class="btn" data-act="caught-up" id="caught-up">I am caught up</button>${open || groups.length > cap || groups.some((g) => g.items.length > per) ? `<button type="button" class="linkish" data-act="changed-all" id="changed-all" aria-expanded="${open}">${open ? "Show less" : `Show all ${d.total}`}</button>` : ""}</p>` };
  }

  /* Money: one line, and both sources whenever they disagree */
  function moneyMod(ctx) {
    const v = ctx.v, m = v.money, P = v.program, apart = v.internal && m.delta !== 0, b = v.recon.find((x) => x.kind === "funding" && x.status !== "Resolved");
    const paid = v.internal ? m.billed : m.invoiced, pc = (n) => Math.max(0, Math.min(100, (n / m.exercised) * 100)).toFixed(2), low = v.internal ? Math.min(m.contract, m.ledger) : m.contract, high = v.internal ? Math.max(m.contract, m.ledger) : m.contract;
    const fig = (k, name, val, d) => `<div><dt><i class="k ${k}"></i>${name}</dt><dd>${val}</dd>${d ? `<dd>${U.fresh("snapshot", d)}</dd>` : ""}</div>`;
    const line = `<div class="cash"><div class="cash-bar" role="img" aria-label="Of the exercised ceiling, ${pc(high)} percent is funded and ${pc(paid)} percent is ${v.internal ? "billed" : "invoiced"}."><i class="fund" style="width:${pc(low)}%"></i>${apart ? `<i class="gap" style="left:${pc(low)}%;width:${pc(high - low)}%"></i>` : ""}<i class="paid" style="width:${pc(paid)}%"></i></div>
      <dl>${fig("k-paid", v.internal ? "Billed" : "Invoiced", money(paid), v.internal ? P.ledgerAsOf : P.invoicesAsOf)}${apart ? fig("k-gap", "Gap in funded", money(Math.abs(m.delta))) : fig("k-fund", "Funded", money(m.contract), P.contractFileAsOf)}${fig("", "Exercised ceiling", money(m.exercised), P.contractFileAsOf)}</dl></div>`;
    if (!apart) return { body: `<div class="cash-in"><div><p class="lede">${v.internal ? "Both sources agree on funded." : `${Math.floor((paid / m.contract) * 100)} percent of funded money is invoiced.`}</p><p class="more"><a href="#/money">Open Money</a></p></div>${line}</div>` };
    const open = v.recon.filter((x) => x.status !== "Resolved").length, src = (n, name, d) => `<div><b>${money(n)}</b><span>${name}</span>${U.fresh("snapshot", d)}</div>`;
    return { fresh: status("Differs"), body: `<div class="cash-in"><div><p class="lede">Two sources disagree on what is funded.</p>
      <p class="quiet">${b ? `${U.who(v, b.owner)} owns it. <span class="nw">Open ${U.dayText(M.days(b.firstSeen, v.asOf))}.</span>` : "Nobody has opened a break for it yet."}</p>
      <p class="more"><a href="#/money?at=recon">${open > 1 ? `Reconcile this and ${M.word(open - 1)} more` : "Reconcile this"}</a></p></div>
      <div class="two">${src(m.contract, "Contract file", P.contractFileAsOf)}${src(m.ledger, "Cost ledger", P.ledgerAsOf)}</div>${line}</div>` };
  }

  /* Metrics strip: present, not main. Every number is a door, every definition one click. */
  function metrics(ctx) {
    const v = ctx.v, list = M.metrics(v);
    const due = v.deliverables.filter((d) => d.due <= v.asOf), acc = due.filter((d) => d.state === "Approved").length;
    const rate = due.length ? Math.round((acc / due.length) * 100) : 100;
    const open = (l) => l.filter((r) => !M.isTerminal(r)).length;
    const exc = M.queue(v, { scope: "mine" }).filter((w) => w.cls !== "later").length;
    const item = (href, big, label, note) => `<a class="strip-i" href="${href}"><b>${esc(big)}</b><span>${esc(label)}</span><small>${note}</small></a>`;
    const strip = [
      item("#/work?scope=all&module=deliverable&state=Approved", `${acc} of ${due.length}`, "Deliverables accepted of due", `${status(rate >= 98 ? "On track" : rate >= 90 ? "Watch" : "At risk")} ${rate}%`),
      item("#/work?scope=all&module=tr", String(open(v.trs)), "Trip reports open", `${v.trs.filter((r) => r.state === "Approved").length} approved`),
      item("#/work?scope=all&module=tar", String(open(v.tars)), "Travel authorizations open", "Counted apart from trip reports"),
      item("#/work?scope=mine", String(exc), "Open exceptions for you", exc ? "Needs you, beside the map" : "Nothing waiting"),
      v.money ? item("#/money", money(v.internal ? v.money.ledger : v.money.contract), "Funded", `${money(v.internal ? v.money.billed : v.money.invoiced)} ${v.internal ? "billed" : "invoiced"}`) : "",
    ].join("");
    const figs = list.filter((m) => m.ok !== null).map((m) => `<button type="button" class="fig" data-act="metric" data-id="${m.id}" id="metric-${m.id}"><b>${esc(m.display)}</b><span class="fig-l">${esc(m.name)}</span>${status(m.ok ? "Pass" : "Watch", m.status)}</button>`).join("");
    return { fresh: `${live(v)}${v.internal ? ` ${U.fresh("snapshot", v.s.snapshot.asOf)}` : ""}`, body: `<div class="strip">${strip}</div><div class="figs figs-sm">${figs}<button type="button" class="linkish" data-act="defs" data-ids="tar,tr,health,snapshot">What these words mean</button></div>` };
  }

  /* The program map on the front door. Every TDL carded, grouped by customer. */
  function map(ctx) {
    const v = ctx.v, groups = M.mapTiles(v);
    const rank = { "At risk": 0, Watch: 1, "On track": 2 };
    const healthOf = (t) => t.health || { label: M.tdlSentence(v, t.tdl.id).verdict };
    const tile = (t) => {
      const id = t.tdl.id, h = healthOf(t), m = t.money;
      const counts = [["late", "late"], ["soon", "due soon"], ["tars", "TARs"], ["trs", "trip reports"]].filter(([k]) => m || k === "late" || k === "soon")
        .map(([k, label]) => `<a href="${k === "late" || k === "soon" ? `#/work?scope=all&module=deliverable&tdl=${id}&flag=${k}` : `#/tdl/${id}?at=travel`}" data-count="${k}" aria-label="${t.live[k]} ${label}, ${id}"><b>${t.live[k]}</b><span>${label}</span></a>`).join("");
      const moved = t.moved.length ? `<span class="pt-delta" title="Since ${shortDate(v.s.snapshot.asOf)} snapshot: ${t.moved.map((x) => `${x.key} ${x.live}, was ${x.snap}`).join("; ")}">Moved ${shortDate(v.s.snapshot.asOf)}</span>` : "";
      return `<li class="ptile ptile-${h.label === "At risk" ? "risk" : h.label === "Watch" ? "watch" : "ontrack"}" data-tile="${id}">
        <p class="pt-st">${status(h.label)}${moved}<span>${id} <a href="${ctx.peek(id)}">Inspect</a></span></p>
        <h3><a href="#/tdl/${id}">${esc(t.tdl.name)}</a></h3><p class="pt-lead">${v.people.some((x) => x.id === t.tdl.lead) ? `Led by ${U.who(v, t.tdl.lead)}` : ""}</p>
        <p class="pt-n">${counts}<a href="#/map?view=documents&tdl=${id}" aria-label="${t.accepted.length} accepted, ${id}"><b>${t.accepted.length}</b><span>accepted</span></a></p>
        <p class="pt-foot">${m ? `<a href="#/tdl/${id}?at=money">${money(m.funded)} funded</a><span>${v.internal ? `${U.pct(m.burn)} billed` : `of ${money(m.ceiling)} ceiling`}</span>` : ""}</p></li>`;
    };
    const body = groups.map((g) => {
      const worst = g.tiles.map(healthOf).sort((a, b) => rank[a.label] - rank[b.label])[0];
      return `<section class="pgroup" aria-label="${esc(g.customer.name)}"><header><h3>${esc(g.customer.name)}</h3><p>${plural(g.tiles.length, "TDL")} ${worst ? status(worst.label) : ""}${v.people.some((x) => x.id === g.customer.approver) ? ` Approver ${U.who(v, g.customer.approver)}` : ""}</p></header><ul class="ptiles">${g.tiles.map(tile).join("")}</ul></section>`;
    }).join("");
    return { n: v.tdls.length, fresh: `${live(v)}${v.internal ? ` ${U.fresh("snapshot", v.s.snapshot.asOf)}` : ""}`, body: `${body}<p class="more"><a href="#/map">Open Map: TDL, Org, Subk</a></p>` };
  }

  /* Coming up: yours with time left. If you have none, what the program sees next. */
  function work(ctx) {
    const v = ctx.v, own = M.queue(v, { scope: "mine" }).filter((w) => w.cls === "later"), cap = ctx.density === "compact" ? 8 : 6;
    const by = (a, b) => (a.due ? 0 : 1) - (b.due ? 0 : 1) || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0);
    const mine = own.map((w) => ({ ...w, due: (w.rec && w.rec.due) || "" })).sort(by), next = mine.length ? [] : M.queue(v, { scope: "all", flag: "soon" }).sort(by);
    const list = mine.length ? mine : next;
    if (!list.length) return { fresh: live(v), body: U.teach({ what: "Nothing is due in the next two weeks.", who: "Deliverables show up here when their due date gets close. TDL leads set those dates.", good: "Good looks like a short list with nobody surprised by it." }) };
    return { n: list.length, fresh: live(v), body: `${mine.length ? "" : '<p class="since">Nothing of yours is on the way. Due next across the program:</p>'}<ul class="next">${list.slice(0, cap).map((w) => `<li><span class="next-d">${w.due ? esc(shortDate(w.due)) : esc(w.act === "Submit" ? "Draft" : U.dayText(w.age))}</span><span><a href="${door(ctx, w.id)}">${esc(w.title)}</a> <span class="muted">${mine.length ? `${esc(w.due ? "" : `${w.act}, `)}` : w.owner ? `${U.who(v, w.owner)}, ` : ""}${esc(w.tdl || "Task order")}</span></span></li>`).join("")}</ul>
      <p class="more"><a href="${mine.length ? "#/work?scope=mine&kind=later" : "#/work?scope=all&module=deliverable&flag=soon"}">${list.length > cap ? `See all ${list.length} in Work` : "See them in Work"}</a></p>` };
  }

  function announcements(ctx) {
    const v = ctx.v;
    const asks = v.actionItems.map((a) => `<li><p><b>${esc(a.title)}</b></p><p>Asked by ${U.who(v, a.by)}, ${esc(shortDate(a.since))}.</p><button type="button" class="linkish" data-act="done-action" data-id="${a.id}" id="ann-${a.id}">Mark done</button></li>`).join("");
    const news = v.announcements.map((a) => `<li><p><b>${esc(a.title)}</b></p><p>${esc(a.body)}</p><p class="muted">${U.who(v, a.by)}, ${esc(shortDate(a.at))}</p></li>`).join("");
    if (!asks && !news) return { body: U.teach({ what: "No announcements.", who: v.internal ? "The program admin posts them here when something affects everyone." : "The program team posts them here when something affects you.", good: "Good looks like one or two short notes, never a feed." }) };
    return { body: `${asks ? `<h3 class="grp">Asked of you</h3><ul class="ann">${asks}</ul><h3 class="grp">Posted</h3>` : ""}<ul class="ann">${news}</ul>` };
  }

  const MAKE = { needs, changed, money: moneyMod, metrics, map, work, announcements };

  /* One module. While arranging, its content is a still preview and its controls take over. */
  function block(ctx, x, i, n, on) {
    const m = MAKE[x.id](ctx), name = NAMES[x.id], attrs = ` data-mod="${x.id}" data-size="${x.size}"`;
    if (!on) return U.mod({ cls: `cv cv-${x.id}`, title: name, n: m.n, fresh: m.fresh, body: m.body, attrs });
    const at = (act, by, word, off) => `<button type="button" class="tool" data-act="${act}" data-id="${x.id}" id="${act}-${x.id}" aria-label="Move ${esc(name)} ${by}"${off ? ' aria-disabled="true"' : ""}>${word}</button>`;
    return `<section class="mod cv cv-${x.id} cv-edit"${attrs} aria-label="${esc(name)}, ${i + 1} of ${n}"><header class="tools-h">
        <button type="button" class="mod-grip" data-id="${x.id}" id="grip-${x.id}" aria-label="Drag ${esc(name)}, or move it with the arrow keys"><svg viewBox="0 0 12 18" aria-hidden="true"><circle cx="3" cy="3" r="1.6"/><circle cx="9" cy="3" r="1.6"/><circle cx="3" cy="9" r="1.6"/><circle cx="9" cy="9" r="1.6"/><circle cx="3" cy="15" r="1.6"/><circle cx="9" cy="15" r="1.6"/></svg><h2>${esc(name)}</h2></button>
        <button type="button" class="tool" data-act="mod-hide" data-id="${x.id}" id="mod-hide-${x.id}" aria-label="Hide ${esc(name)}">Hide</button></header>
      <div class="tools-b">${at("mod-earlier", "earlier", "Earlier", i === 0)}${at("mod-later", "later", "Later", i === n - 1)}
        <span class="seg" role="group" aria-label="Width of ${esc(name)}">${WIDTHS.map(([w, t, say]) => `<button type="button" data-act="mod-size" data-id="${x.id}" data-size="${w}" id="size-${x.id}-${w}" aria-pressed="${x.size === w}" aria-label="${esc(name)}, ${say} width">${t}</button>`).join("")}</span></div>
      <div class="mod-b peekin" inert>${m.body}</div></section>`;
  }

  G.screens.today = (ctx) => {
    const v = ctx.v, p = v.persona.id;
    if (arranging && arranging !== p) arranging = "";
    if (all && all !== p) all = "";
    const on = arranging === p, h = M.sentence(v), list = layoutOf(p), seen = list.filter((x) => !x.hidden), away = list.filter((x) => x.hidden);
    const year = (v.s.periods.find((x) => x.id === v.program.period) || {}).name;
    const lead = p === "lead", led = v.tdls.filter((t) => t.lead === v.person.id).length;
    const context = `${esc(year)}, ${esc(plural(v.tdls.length, "TDL"))}${lead ? `, you lead ${led}` : ""}. ${live(v)}`;
    const others = h.others.map((o) => `<a href="${o.href}" data-part="others-${o.key}" data-n="${o.n}">${esc(o.text)}</a>`);
    const rest = `${others.length ? `With other people: ${M.join(others)}. ` : ""}${h.tail}`;
    const quietNeeds = away.some((x) => x.id === "needs") ? needsOf(v).length : 0;
    const note = quietNeeds ? `<p class="cv-note">Needs you is hidden and holds ${esc(plural(quietNeeds, "thing"))}. <a href="#/work?scope=mine">See ${quietNeeds === 1 ? "it" : "them"} in Work</a></p>` : "";
    const bar = `<div class="cv-bar${on ? " on" : ""}">${on ? '<p><b>Arrange your Program</b> <span>Drag, resize, or hide. It saves as you go, for this persona only. The sentence above always stays.</span></p>' : note}
      ${on ? '<button type="button" class="btn" data-act="layout-reset" id="layout-reset">Reset layout</button>' : ""}<button type="button" class="${on ? "btn primary" : "quiet-btn"}" data-act="arrange" id="arrange" aria-pressed="${on}">${on ? "Done" : "Arrange"}</button>
      ${on && away.length ? `<div class="cv-tray" id="tray"><span>Hidden:</span>${away.map((x) => `<button type="button" class="tool" data-act="mod-show" data-id="${x.id}" id="mod-show-${x.id}" aria-label="Show ${esc(NAMES[x.id])}">Show ${esc(NAMES[x.id])}</button>`).join("")}${note}</div>` : ""}</div>`;
    const canvas = seen.length ? seen.map((x, i) => block(ctx, x, i, seen.length, on)).join("") : `<div class="mod cv" data-size="12">${U.teach({ what: "Every module is hidden.", who: "You hid them. Pick Arrange to bring any of them back, or reset the layout.", good: "The sentence above still tells you what needs you." })}</div>`;
    const clauses = h.parts.map((x) => `<a href="${x.href}" data-part="${x.key}" data-n="${x.n}">${esc(x.text)}</a>`);
    const say = clauses.length ? `${M.cap(M.join(clauses))}.` : esc(h.lead);
    const head = `<section class="hero prog-head"><div><p class="verdict">${status(h.verdict)}<span>Program View</span></p><h1 tabindex="-1">${esc(v.program.name)}</h1><p class="prog-ctx">${context}${v.internal ? ` ${U.fresh("snapshot", v.s.snapshot.asOf)}` : ""}</p></div><p class="hero-say">${say}</p></section>`;
    return { title: "Program", html: `${head}${bar}<div id="canvas" class="canvas${on ? " arranging" : ""}">${canvas}</div>` };
  };

  /* Motion. Modules glide from where they were to where they are, and only then. */
  const still = () => root.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const spots = () => new Map([...document.querySelectorAll("#canvas [data-mod]")].map((el) => [el.dataset.mod, el.getBoundingClientRect()]));
  function glide(was, skip) {
    if (still()) return;
    document.querySelectorAll("#canvas [data-mod]").forEach((el) => {
      if (el === skip) return;
      const a = was.get(el.dataset.mod), b = el.getBoundingClientRect();
      if (!a) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" }); return; }
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(.2, 0, .1, 1)" });
    });
  }
  // Said aloud for people who cannot see the move. It lives outside the page area, which is redrawn.
  const say = document.createElement("div");
  say.className = "sr"; say.setAttribute("aria-live", "polite"); document.body.appendChild(say);

  function put(api, next, focus, text) {
    const p = api.ctx().v.persona.id, was = spots();
    save(p, next); api.draw(); glide(was);
    const el = focus && document.getElementById(focus);
    if (el) { el.focus({ preventScroll: true }); if (!inView(el)) el.scrollIntoView({ block: "center" }); }
    if (text) say.textContent = text;
  }
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.top > 70 && r.bottom < root.innerHeight; };
  const mine = (api) => layoutOf(api.ctx().v.persona.id);
  const place = (l, id) => { const s = l.filter((x) => !x.hidden); return `${NAMES[id]} is now ${s.findIndex((x) => x.id === id) + 1} of ${s.length}.`; };
  const nudge = (api, id, by, focus) => { const l = C.step(mine(api), id, by); put(api, l, focus, place(l, id)); };

  G.on("arrange", (el, e, api) => {
    const was = spots(), p = api.ctx().v.persona.id;
    arranging = arranging ? "" : p;
    api.draw(); glide(was);
    document.getElementById("arrange").focus({ preventScroll: true });
    say.textContent = arranging ? "Arranging. Each module now has move, width, and hide controls." : "Layout saved.";
  });
  G.on("mod-earlier", (el, e, api) => { if (el.getAttribute("aria-disabled") !== "true") nudge(api, el.dataset.id, -1, el.id); });
  G.on("mod-later", (el, e, api) => { if (el.getAttribute("aria-disabled") !== "true") nudge(api, el.dataset.id, 1, el.id); });
  G.on("mod-size", (el, e, api) => put(api, C.size(mine(api), el.dataset.id, +el.dataset.size), el.id, el.getAttribute("aria-label")));
  G.on("mod-hide", (el, e, api) => put(api, C.hide(mine(api), el.dataset.id), `mod-show-${el.dataset.id}`, `${NAMES[el.dataset.id]} is hidden.`));
  G.on("mod-show", (el, e, api) => put(api, C.show(mine(api), el.dataset.id), `mod-hide-${el.dataset.id}`, `${NAMES[el.dataset.id]} is showing.`));
  G.on("layout-reset", (el, e, api) => { put(api, null, "layout-reset"); api.toast("Layout is back to where it started."); });
  function catchUp(api, at, focus) {
    const v = api.ctx().v, x = api.store.get("seen", {});
    if (at) x[v.persona.id] = at; else delete x[v.persona.id];
    all = ""; api.store.set("seen", x); api.draw();
    const el = document.getElementById(focus); if (el) el.focus({ preventScroll: true });
  }
  G.on("caught-up", (el, e, api) => catchUp(api, M.latest(api.ctx().v), "changed-again"));
  G.on("changed-again", (el, e, api) => catchUp(api, "", "caught-up"));
  G.on("changed-all", (el, e, api) => { all = all ? "" : api.ctx().v.persona.id; api.draw(); });

  /* Dragging. The module follows the pointer and the others make room. Escape puts it back. */
  const edge = () => { const t = document.querySelector(".cv-bar"); return t ? t.getBoundingClientRect().bottom : 80; };
  function follow() {
    const g = grab; if (!g) return;
    g.el.style.transform = "none";
    const r = g.el.getBoundingClientRect();
    g.el.style.transform = `translate(${g.x - g.dx - r.left}px, ${g.y - g.dy - r.top}px)`;
  }
  // The layout as it would be saved if the module were dropped right now.
  function landed(g) {
    const l = mine(G.api), after = g.el.nextElementSibling, rest = l.filter((x) => x.id !== g.id);
    const next = C.move(l, g.id, after ? rest.findIndex((x) => x.id === after.dataset.mod) : rest.length);
    return next.some((x, i) => x.id !== l[i].id) ? C.fit(next, g.id) : l;
  }
  function shift() {
    const g = grab;
    const over = document.elementsFromPoint(g.x, g.y).map((x) => x.closest && x.closest("#canvas [data-mod]")).find((x) => x && x !== g.el);
    if (!over) { g.last = null; return; }
    if (over === g.last) return;
    g.last = over;
    const was = spots(), ahead = g.el.compareDocumentPosition(over) & Node.DOCUMENT_POSITION_FOLLOWING;
    over.parentNode.insertBefore(g.el, ahead ? over.nextSibling : over);
    g.el.dataset.size = landed(g).find((x) => x.id === g.id).size;
    glide(was, g.el);
  }
  function tick() {
    const g = grab; if (!g) return;
    const top = edge(), by = g.y < top + 40 ? -9 : g.y > root.innerHeight - 50 ? 9 : 0;
    if (by && g.moved) { root.scrollBy(0, by); shift(); follow(); }
    g.frame = root.requestAnimationFrame(tick);
  }
  function drop(keep) {
    const g = grab; if (!g) return;
    grab = null; root.cancelAnimationFrame(g.frame);
    if (!g.moved) { g.el.classList.remove("held"); g.el.style.transform = ""; return; }
    const next = keep && g.el.isConnected ? landed(g) : mine(G.api);
    put(G.api, next, `grip-${g.id}`, place(next, g.id));
  }
  document.addEventListener("pointerdown", (e) => {
    const grip = e.target.closest && e.target.closest("#canvas .mod-grip");
    if (!grip || e.button || grab) return;
    const el = grip.closest("[data-mod]"), r = el.getBoundingClientRect();
    e.preventDefault(); grip.focus({ preventScroll: true });
    grab = { id: grip.dataset.id, el, pid: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false, last: null };
    grab.frame = root.requestAnimationFrame(tick);
  });
  document.addEventListener("pointermove", (e) => {
    const g = grab; if (!g || e.pointerId !== g.pid) return;
    g.x = e.clientX; g.y = e.clientY;
    if (!g.moved) { if (Math.hypot(g.x - g.sx, g.y - g.sy) < 5) return; g.moved = true; g.el.classList.add("held"); }
    shift(); follow();
  });
  document.addEventListener("pointerup", (e) => { if (grab && e.pointerId === grab.pid) drop(true); });
  document.addEventListener("pointercancel", (e) => { if (grab && e.pointerId === grab.pid) drop(false); });

  G.keys((e, ctx, api) => {
    if (e.key === "Escape" && grab) { e.preventDefault(); drop(false); return true; }
    if (!arranging || ctx.path[0] !== "today" || document.querySelector("dialog[open]") || ctx.q.open) return false;
    const grip = e.target.closest && e.target.closest(".mod-grip"), by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (grip && by) { e.preventDefault(); nudge(api, grip.dataset.id, by, grip.id); return true; }
    if (e.key === "Escape") { e.preventDefault(); document.getElementById("arrange").click(); return true; }
    return false;
  });
  G.after((main, ctx) => { if (ctx.path[0] !== "today") { arranging = ""; all = ""; grab = null; } });

  G.command((ctx) => [
    { id: "today-arrange", label: "Arrange Program", hint: "Move, resize, or hide modules", run: (api) => { arranging = api.ctx().v.persona.id; if (api.ctx().path[0] === "today") api.draw(); else api.go("#/today"); } },
    { id: "today-reset", label: "Reset the Program layout", hint: "Back to where it started", run: (api) => { save(api.ctx().v.persona.id, null); if (api.ctx().path[0] === "today") api.draw(); api.toast("Layout is back to where it started."); } },
    ...(M.digest(ctx.v, sinceOf(ctx.v).at).total ? [{ id: "today-caught-up", label: "I am caught up", hint: "Clear What changed", run: (api) => { catchUp(api, M.latest(api.ctx().v), ""); api.toast("You are caught up."); } }] : []),
  ]);
})(window);
