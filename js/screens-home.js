// Shared screen helpers, plus Home, My Work, people, and search.
// Each screen takes ctx { v, q, sel, index } and returns { title, html, fill }.
// Screens draw from ctx.v, the view for the current persona.
(function (root) {
  "use strict";
  const M = root.GroundModel, U = root.GroundUI;
  const { esc, date, shortDate, money, pct, plural, status, table } = U;

  const nameOf = (v, id) => (v.s.people.find((p) => p.id === id) || {}).name || "";
  const known = (v, id) => v.people.some((p) => p.id === id);
  const who = (v, id) => (!id ? "" : known(v, id) ? `<a href="#/people/${id}">${esc(nameOf(v, id))}</a>` : "Program team");
  const tdl = (v, id) => v.tdls.find((t) => t.id === id);
  const tdlLink = (v, id) => (id && tdl(v, id) ? `<a href="#/tdls/${id}">${id}</a>` : "Task order");
  const customer = (v, id) => v.s.customers.find((c) => c.id === id);
  const link = (href, text) => `<a href="${href}">${esc(text)}</a>`;
  const opts = (list, on) => list.map(([val, text]) => `<option value="${esc(val)}"${String(on || "") === String(val) ? " selected" : ""}>${esc(text)}</option>`).join("");
  const page = (title, sub, html, extra = {}) => ({
    title, fill: !!extra.fill,
    html: `<header class="head"><div><h1 tabindex="-1">${esc(title)}</h1>${sub ? `<p class="sub">${sub}</p>` : ""}</div>${extra.side || ""}</header>${html}`,
  });
  const tabs = (items, on, label) => `<nav class="tabs" aria-label="${esc(label)}">${items.map((t) => `<a href="${t.href}"${t.id === on ? ' aria-current="page"' : ""}>${esc(t.name)}${t.n === undefined ? "" : ` <span class="n">${t.n}</span>`}</a>`).join("")}</nav>`;
  const facts = (rows) => `<dl class="facts">${rows.filter(Boolean).map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${val}</dd></div>`).join("")}</dl>`;
  const note = (tone, html) => `<div class="note note-${tone}">${html}</div>`;
  const empty = (text) => `<div class="empty"><p>${esc(text)}</p></div>`;
  const burn = (n) => (n === null || n === undefined ? "n/a" : `<span class="burn" aria-hidden="true"><i style="width:${Math.min(100, n).toFixed(1)}%"></i></span>${pct(n)}`);

  /* Work rows: the age is the loudest thing, because age is what tells you what to do first */
  function workRow(v, w, small) {
    let big = ["", ""];
    if (w.overdue) big = [w.overdue, w.overdue === 1 ? "day late" : "days late"];
    else if (typeof w.dueIn === "number") big = [w.dueIn, w.dueIn === 1 ? "day left" : "days left"];
    else if (w.age === 0) big = ["Today", ""];
    else if (typeof w.age === "number") big = [w.age, w.age === 1 ? "day" : "days"];
    let side = '<span class="muted">You</span>';
    if (w.action) side = `<button type="button" class="btn" data-act="done-action" data-id="${w.action}">Mark done</button>`;
    else if (w.owner !== v.person.id) side = w.owner ? who(v, w.owner) : status("Unassigned", "No owner");
    else if (w.act && !small) side = `<a class="btn" href="${w.href}">${esc(w.act)}</a>`;
    return `<li class="wk${w.overdue ? " wk-late" : ""}" data-key="${esc(w.key)}">
      <span class="wk-age"><b>${big[0]}</b>${big[1]}</span>
      <span class="wk-main"><span class="wk-kind">${esc(w.kind)}${w.tdl ? ` <span class="muted">${esc(w.tdl)}</span>` : ""}</span><a href="${w.href}">${esc(w.title)}</a>
      <span class="wk-detail">${esc(w.detail || w.role || "")}${w.amount ? `, <b>${money(w.amount)}</b>` : ""}</span></span>
      <span class="wk-side">${side}</span></li>`;
  }

  /* Metrics */
  function metricCard(m) {
    return `<div class="metric" data-metric="${m.id}">
      <div class="metric-top"><h3>${esc(m.name)}</h3><button type="button" class="linkish" data-act="metric" data-id="${m.id}">How it is counted</button></div>
      <p class="metric-n${m.value === null ? " none" : ""}">${m.drill && m.value !== null ? `<a href="${m.drill}">${esc(m.display)}</a>` : esc(m.display)}</p>
      <p class="metric-s">${m.ok === null ? esc(m.status) : status(m.ok ? "Pass" : "Watch", m.status)}</p>
      ${m.missing && m.missing.length ? `<ul class="metric-l">${m.missing.map((x) => `<li><a href="#/admin?tab=workflows">${esc(x)}</a></li>`).join("")}</ul>` : ""}</div>`;
  }
  function metricDialog(m) {
    const rows = [["Numerator", m.numerator], ["Denominator", m.denominator], ["Period", m.period], ["Scope", m.scope], ["Source", m.source], ["Refresh", m.refresh], ["Owner", m.owner], ["Threshold", m.threshold], ["Right now", m.status]];
    return `<h2>${esc(m.name)}: ${esc(m.display)}</h2><p>${esc(m.definition)}</p>
      <dl class="facts one">${rows.map(([k, x]) => `<div><dt>${k}</dt><dd>${esc(x)}</dd></div>`).join("")}</dl>
      <div class="dlg-foot">${m.drill ? `<a class="btn primary" href="${m.drill}" data-act="close">${esc(m.drillText)}</a>` : ""}<button type="button" class="btn" data-act="close">Close</button></div>`;
  }

  /* Money at a glance. If the sources disagree it shows both, never just a warning. */
  function moneyPanel(v) {
    if (!v.money) return "";
    const g = v.money, p = v.program, split = v.internal && g.delta !== 0;
    const b = v.recon.find((x) => x.kind === "funding" && x.status !== "Resolved");
    const contract = `<b>${money(g.contract)}</b><small>Contract file, ${date(p.contractFileAsOf)}</small>`;
    const funded = split
      ? `${contract}<b>${money(g.ledger)}</b><small>Cost ledger, ${date(p.ledgerAsOf)}</small><div class="gap">${status("Differs", `Off by ${money(Math.abs(g.delta))}`)}<small>${b ? `Open ${plural(M.days(b.firstSeen, v.asOf), "day")}, owned by ${who(v, b.owner)}. ` : ""}<a href="#/financial?tab=recon">See the reconciliation queue</a></small></div>`
      : `${contract}${v.internal ? `<small>The cost ledger agrees, ${date(p.ledgerAsOf)}</small>` : ""}`;
    return `<section class="panel" id="money"><h2>Money</h2><dl class="glance">
      <div><dt>Negotiated ceiling</dt><dd><b>${money(g.negotiated)}</b><small>All three contract years. ${money(g.exercised)} is exercised so far.</small><small>Contract file, ${date(p.contractFileAsOf)}</small></dd></div>
      <div><dt>Funded</dt><dd>${funded}</dd></div>
      <div><dt>Invoiced to date</dt><dd><b>${money(g.invoiced)}</b><small>Approved invoices, ${date(p.invoicesAsOf)}</small>${v.internal && g.pending ? `<div class="gap">${status("Differs", `${money(g.pending)} above the ledger`)}<small>The cost ledger shows ${money(g.billed)} billed. The rest was approved after its last refresh.</small></div>` : ""}</dd></div></dl></section>`;
  }

  function modules(v) {
    const open = (l) => l.filter((r) => !M.isTerminal(r)).length;
    return {
      tdls: ["TDLs", plural(v.tdls.length, "TDL") + (v.internal ? `, ${v.tdls.filter((t) => M.health(v, t).label === "At risk").length} at risk` : "")],
      deliverables: ["Deliverables", `${v.deliverables.length} total, ${v.deliverables.filter((d) => M.isLate(v, d)).length} late`],
      travel: ["Travel", `${plural(v.tars.length, "request")}, ${open(v.tars)} open`],
      procurement: ["Procurement", `${plural(v.chains.length, "chain")}, ${v.chains.filter((c) => M.isStuck(v, c)).length} stuck`],
      financial: ["Financial", v.internal ? `${plural(v.recon.filter((b) => b.status !== "Resolved").length, "break")} open` : "Funding and invoices"],
      documents: ["Documents", plural(v.documents.length, "document")],
      admin: ["Admin", plural(M.openRoles(v.s).length, "empty role")],
    };
  }

  /* Home */
  function home({ v }) {
    const all = M.workItems(v), att = all.filter((w) => w.attention), watch = M.watching(v), ch = M.changes(v), LIMIT = 8;
    const late = att.filter((w) => w.overdue).length, mods = modules(v);
    const year = v.s.periods.find((p) => p.id === v.program.period).name;
    const scope = v.persona.id === "external"
      ? `You follow ${v.tdls.map((t) => `<a href="#/tdls/${t.id}">${t.id} ${esc(t.name)}</a>`).join(", ")}.`
      : `${year}, ${v.tdls.length} TDLs for ${v.customers.length} customers.`;
    const change = (c) => `<li><span class="muted">${shortDate(c.at)}</span><span><a href="${c.href}">${esc(c.title)}</a> <span class="muted">${esc(c.tdl || "Task order")}</span><br>${esc(c.action)}${known(v, c.actor) ? ` by ${esc(nameOf(v, c.actor))}` : ""}</span></li>`;
    const html = `<div class="orient"><h1 tabindex="-1">${esc(v.program.name)}</h1><p>${scope} <a href="#attention" data-act="jump" data-to="attention">${plural(att.length, "thing")} ${att.length === 1 ? "needs" : "need"} you</a>${late ? `, ${late} already late` : ""}. <a href="#changed" data-act="jump" data-to="changed">${plural(ch.length, "record")} moved</a> in the last ${v.rules.changeFeedDays} days.</p></div>
    <div class="home"><div>
      <section class="panel" id="attention" tabindex="-1"><h2>Needs you <span class="n">${att.length}</span></h2>
        ${att.length ? `<ol class="work">${att.slice(0, LIMIT).map((w) => workRow(v, w)).join("")}</ol>` : empty("Nothing needs you right now. Approvals, late items, and problems you own would show here.")}
        <p class="more"><a href="#/work">${att.length > LIMIT ? `See ${att.length - LIMIT} more in My Work` : `Open My Work, ${plural(all.length, "item")}`}</a></p></section>
      ${v.internal ? `<section class="panel" id="watching"><h2>Owned by others <span class="n">${watch.length}</span></h2>${watch.length ? `<ol class="work small">${watch.slice(0, 5).map((w) => workRow(v, w, true)).join("")}</ol>${watch.length > 5 ? `<p class="more"><a href="#/work?tab=watching">See all ${watch.length}</a></p>` : ""}` : empty("No late, stuck, or unowned items with other people.")}</section>` : ""}
    </div><div>
      ${moneyPanel(v)}
      <section class="panel" id="announcements"><h2>Announcements</h2>${v.announcements.length ? v.announcements.map((a) => `<article class="ann"><h3>${esc(a.title)}</h3><p>${esc(a.body)}</p><p class="muted">${esc(nameOf(v, a.by))}, ${date(a.at)}</p></article>`).join("") : empty("No announcements. The program admin posts them here when something changes for your group.")}</section>
      <section class="panel" id="actions"><h2>Action items</h2>${v.actionItems.length ? `<ul class="plain">${v.actionItems.map((a) => `<li><span>${esc(a.title)}<br><span class="muted">Asked by ${esc(nameOf(v, a.by))}, ${date(a.since)}</span></span><button type="button" class="btn" data-act="done-action" data-id="${a.id}">Mark done</button></li>`).join("")}</ul>` : empty("No action items. When a teammate asks you for something that is not a record, it lands here.")}</section>
    </div></div>
    <section class="metrics" aria-label="Metrics">${M.metrics(v).map(metricCard).join("")}</section>
    <div class="home"><section class="panel" id="changed" tabindex="-1"><h2>What changed <span class="n">${ch.length}</span></h2>
      ${ch.length ? `<ul class="feed">${ch.slice(0, 8).map(change).join("")}</ul>${ch.length > 8 ? `<details class="rest"><summary>Show ${ch.length - 8} more</summary><ul class="feed">${ch.slice(8).map(change).join("")}</ul></details>` : ""}` : empty(`Nothing moved in the last ${v.rules.changeFeedDays} days.`)}</section>
      <section class="panel"><h2>Go to</h2><ul class="mods">${v.nav.filter((n) => mods[n]).map((n) => `<li><a href="#/${n}"><b>${mods[n][0]}</b><span>${mods[n][1]}</span></a></li>`).join("")}</ul></section></div>`;
    return { title: "Home", html };
  }

  /* My Work */
  function work({ v, q }) {
    const all = M.workItems(v), watch = M.watching(v), tab = v.internal && q.tab === "watching" ? "watching" : "mine";
    const head = v.internal ? tabs([{ id: "mine", name: "Yours", n: all.length, href: "#/work" }, { id: "watching", name: "Owned by others", n: watch.length, href: "#/work?tab=watching" }], tab, "My Work") : "";
    if (tab === "watching") return page("My Work", "Late, stuck, or unowned items that someone else has to move.", head + (watch.length ? `<section class="panel"><ol class="work">${watch.map((w) => workRow(v, w)).join("")}</ol></section>` : empty("Nothing late, stuck, or unowned.")));
    const words = { gov: ["Blocks the program team", "They cannot finish until you decide."], external: ["Waiting on your answer", "The program team asked you."] }[v.persona.id];
    const groups = M.GROUPS.map(([id, name, why]) => ({ id, name: words && id === "team" ? words[0] : name, why: words && id === "team" ? words[1] : why, items: all.filter((w) => w.group === id) })).filter((g) => g.items.length);
    return page("My Work", `${plural(all.length, "open item")} for ${esc(v.person.name)}, grouped by who is stuck until you act.`, head + (groups.length ? groups.map((g) => `<section class="panel" data-group="${g.id}"><h2>${esc(g.name)} <span class="n">${g.items.length}</span></h2><p class="why">${esc(g.why)}</p><ol class="work">${g.items.map((w) => workRow(v, w)).join("")}</ol></section>`).join("") : empty("Nothing is assigned to you. Approvals, drafts, and problems you own show here as they arrive.")));
  }

  /* People, search, not found */
  function personPage({ v }, id) {
    const p = v.people.find((x) => x.id === id);
    if (!p) return missing({ v });
    const leads = v.tdls.filter((t) => t.lead === id), cust = v.customers.find((c) => c.approver === id), holds = [];
    if (v.internal) Object.entries(M.TYPES).forEach(([type, key]) => v[key].forEach((r) => { if (!M.isTerminal(r) && M.holder(v.s, type, r).person === id) holds.push({ id: r.id, kind: M.LABEL[type], title: r.title, state: r.state, age: r.state === "Scheduled" ? null : M.age(v, r), href: M.HREF[type] + r.id }); }));
    const cols = [{ k: "id", label: "ID", freeze: true, v: (r) => r.id, h: (r) => link(r.href, r.id) }, { k: "title", label: "Record", v: (r) => r.title }, { k: "kind", label: "Kind", v: (r) => r.kind }, { k: "state", label: "State", v: (r) => r.state, h: (r) => status(r.state) }, { k: "age", label: "Days in state", num: true, v: (r) => r.age }];
    return page(p.name, `${p.id}, ${esc(p.title)}`, `<section class="panel">${facts([["Role", esc(v.s.personas.find((x) => x.id === p.persona).label)], leads.length && ["Leads", leads.map((t) => link(`#/tdls/${t.id}`, `${t.id} ${t.name}`)).join("<br>")], cust && ["Approves for", esc(cust.name)]])}</section>${v.internal ? `<h2>Has right now</h2>${table({ id: "person-holds", name: "Records held", rows: holds, q: {}, sort: "age", dir: "desc", rowId: (r) => r.id, empty: "Nothing is waiting on this person.", cols })}` : ""}`);
  }
  const hitRow = (h, i, id) => `<a href="${h.href}" class="hit" ${id ? `id="${id}-${i}" role="option"` : `data-hit="${i}"`}><b>${esc(h.id)}</b><span>${esc(h.title)}<small>${esc(h.sub || "")}</small></span><em>${esc(h.module)}</em></a>`;
  function searchPage({ q, index }) {
    const hits = M.search(index, q.q), groups = M.groupHits(hits);
    let n = 0;
    const body = q.q && !hits.length ? empty(`Nothing in this view matches "${q.q}". Try an ID, part of a name, or an amount.`) : `<div class="hits">${groups.map((g) => `<section class="panel"><h2>${esc(g.group)} <span class="n">${g.items.length}</span></h2>${g.items.map((h) => hitRow(h, n++)).join("")}</section>`).join("")}</div>`;
    return page("Search", q.q ? `${plural(hits.length, "result")} for "${esc(q.q)}". The arrow keys move through them.` : "Search a name, an ID, a document, or a dollar figure.", body);
  }
  function missing({ v }) {
    return page("Not in this view", "", `${empty(`There is no record or screen here for the ${v.persona.label.toLowerCase()} view. The ID may be wrong, or it may belong to another view.`)}<p class="more"><a href="#/home">Go to Home</a></p>`);
  }

  root.GroundParts = { nameOf, known, who, tdl, tdlLink, customer, link, opts, page, tabs, facts, note, empty, burn, moneyPanel };
  root.GroundScreens = { home, work, personPage, searchPage, missing, metricDialog, hitRow };
})(window);
