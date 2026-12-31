// Financial with the reconciliation queue, and Admin with workflows, readiness, roles, and rules.
(function (root) {
  "use strict";
  const M = root.GroundModel, U = root.GroundUI, S = root.GroundScreens, P = root.GroundParts;
  const { esc, date, money, plural, status, trail, table } = U;
  const { nameOf, who, tdl, tdlLink, customer, link, opts, page, tabs, facts, note, burn, list, days } = P;
  const CAN_SETTLE = ["admin", "finance"];

  /* Projects and funding */
  const COLUMN_DEFS = [
    ["Ceiling", "The most the contract allows for the years shown."], ["Funded", "Money obligated so far, from the cost ledger."], ["Billed", "Cost billed to government in the years shown."],
    ["ETC", "Estimate to complete. What is still expected to be spent, open commitments included."], ["EAC", "Estimate at completion. Billed plus ETC."], ["Open commitments", "Purchase orders issued and not yet invoiced."],
    ["Delta", "Ceiling minus EAC. A minus sign means the work is heading over the ceiling."], ["Percent burn", "Billed divided by funded."],
  ];
  function moneyRows(v, t, open, q, filtered) {
    const rows = [], kidsOpen = open.has("kids");
    t.cats.filter((c) => !q.cat || c.cat.id === q.cat).forEach((c) => {
      rows.push({ kind: "cat", key: c.cat.id, name: c.cat.name, m: c.m, can: c.rows.length, open: open.has(c.cat.id) });
      if (!open.has(c.cat.id)) return;
      c.rows.forEach((r) => {
        const on = r.kids.length > 0 && (kidsOpen || open.has(r.code.id));
        rows.push({ kind: "code", key: r.code.id, code: r.code, m: r.m, can: r.kids.length, open: on });
        if (on) r.kids.forEach((k) => rows.push({ kind: "kid", code: k.code, m: k.m }));
      });
    });
    if (!filtered) {
      const lines = t.unmapped.lines;
      rows.push({ kind: "cat", key: "U", name: "Unmapped", m: t.unmapped.m, can: lines.length, open: open.has("U"), needs: lines.length > 0 });
      if (open.has("U")) lines.forEach((l) => rows.push({ kind: "line", line: l, m: { billed: l.billed, eac: l.billed } }));
    }
    rows.push({ kind: "total", name: filtered ? "Total shown" : "Task Order Total", m: t.total });
    return rows;
  }
  function moneyGrid(v, q, id) {
    const sel = Object.prototype.hasOwnProperty.call(M.SELECTIONS, q.sel || "") ? q.sel : "exercised", filtered = !!(q.tdl || q.pm || q.cat);
    const keep = filtered ? (c) => (!q.tdl || c.tdl === q.tdl) && (!q.pm || c.pm === q.pm) && (!q.cat || c.category === q.cat) : null;
    const open = new Set(q.open === "all" ? v.s.categories.map((c) => c.id).concat("U", "kids") : String(q.open || "").split("."));
    const rows = moneyRows(v, M.moneyTable(v.s, sel, keep), open, q, filtered);
    const label = (r) => (r.code ? `${r.code.id} ${r.code.name}` : r.line ? `${r.line.id} ${r.line.desc}` : r.name);
    const un = v.recon.find((b) => b.kind === "unmapped"), fb = v.recon.find((b) => b.kind === "funding" && b.status !== "Resolved");
    const showFb = fb && ["exercised", "OY1"].includes(sel) && (!filtered || (q.tdl === fb.tdl && !q.pm && !q.cat));
    const nameCell = (r) => {
      const btn = r.can ? `<button type="button" class="exp" data-act="expand" data-k="${r.key}" id="x-${r.key}" aria-expanded="${r.open}" aria-label="${r.open ? "Collapse" : "Expand"} ${esc(label(r))}">${r.open ? "&#8722;" : "+"}</button>` : '<span class="exp-gap"></span>';
      const text = r.code ? `${link(`#/financial/codes/${r.code.id}`, r.code.id)} ${esc(r.code.name)}` : r.line ? `${link(`#/financial/recon/${un.id}`, r.line.id)} ${esc(r.line.desc)}` : esc(r.name);
      return `<span class="lv lv-${r.kind}">${btn}<span>${text}${r.needs ? ` <a class="flagged" href="#/financial/recon/${un.id}">needs a code</a>` : ""}</span></span>`;
    };
    const m = (k, lbl, more) => ({ k, label: lbl, num: true, v: (r) => r.m[k], h: (r) => `${money(r.m[k])}${more ? more(r) : ""}` });
    const cols = [
      { k: "name", label: "Category or project code", freeze: true, v: label, h: nameCell },
      { k: "level", label: "Level", num: true, v: (r) => (r.code ? r.code.level : r.kind === "cat" ? 1 : null) },
      { k: "pm", label: "PM", v: (r) => (r.code ? nameOf(v, r.code.pm) : "") }, { k: "type", label: "Type", v: (r) => (r.code ? r.code.type : "") },
      m("ceiling", "Ceiling"), m("funded", "Funded", (r) => (r.kind === "total" && showFb ? `<br><a class="flagged" href="#/financial/recon/${fb.id}">off by ${money(Math.abs(M.breakValues(v.s, fb).delta))}</a>` : "")),
      m("billed", "Billed"), m("etc", "ETC"), m("eac", "EAC"), m("commitments", "Open commitments"),
      { k: "delta", label: "Delta", num: true, v: (r) => r.m.delta, h: (r) => (r.m.delta < 0 && r.key !== "U" ? `<span class="neg">${money(r.m.delta)}<br>over ceiling</span>` : money(r.m.delta)) },
      { k: "burn", label: "Percent burn", num: true, v: (r) => r.m.burn, h: (r) => burn(r.m.burn) },
    ];
    const all = q.open === "all", shut = id === "tdl-codes" ? "none" : "";
    const seg = `<div class="seg" role="group" aria-label="Contract years">${Object.entries(M.SELECTIONS).map(([k, x]) => `<button type="button" data-act="setq" data-k="sel" data-val="${k === "exercised" ? "" : k}" id="sel-${k}" aria-pressed="${k === sel}">${x.label}</button>`).join("")}</div>`;
    const tools = `<button type="button" class="linkish" data-act="col-defs">What the columns mean</button><button type="button" class="btn" data-act="setq" data-k="open" data-val="${all ? shut : "all"}" id="expand-all">${all ? "Collapse all" : "Expand all"}</button>`;
    const n = v.codes.filter((c) => !keep || keep(c)).length;
    return `${seg}${sel === "OY2" ? note("info", "Option year 2 has not been exercised. It has a ceiling and no funding or cost.") : ""}${table({ id, name: "Projects and funding", rows, cols, q, fixed: true, extraTools: tools, countText: plural(n, "project code"), rowClass: (r) => `r-${r.kind}` })}`;
  }

  const openBreaks = (v) => v.recon.filter((b) => b.status !== "Resolved");
  const finTabs = (v, on) => tabs([{ id: "table", name: "Projects and Funding", href: "#/financial" }, { id: "recon", name: "Reconciliation queue", n: openBreaks(v).length, href: "#/financial?tab=recon" }, { id: "invoices", name: "Invoices", n: v.invoices.length, href: "#/financial?tab=invoices" }, { id: "carry", name: "Option year carry", href: "#/financial?tab=carry" }], on, "Financial");
  const invoiceCols = (v) => [P.idCol("invoice"), P.titleCol("invoice", "Invoice"), { k: "amount", label: "Amount", num: true, v: (r) => r.amount, h: (r) => money(r.amount) }, P.stateCol, P.withCol(v, "invoice"), P.dateCol("approved", "Approved", "approvedOn")];

  function govFinancial(v, q) {
    const m = (t) => M.tdlMoney(v, t.id);
    const cols = [{ k: "id", label: "ID", freeze: true, v: (t) => t.id, h: (t) => tdlLink(v, t.id) }, { k: "name", label: "Name", v: (t) => t.name }, { k: "ceiling", label: "Ceiling, exercised", num: true, v: (t) => m(t).ceiling, h: (t) => money(m(t).ceiling) }, { k: "funded", label: "Funded", num: true, v: (t) => m(t).funded, h: (t) => money(m(t).funded) }];
    return page("Financial", "Funding and invoices. The program team's internal cost detail is not part of this view.", `<div class="two">${P.moneyPanel(v)}<div><section class="panel"><h2>Funding by TDL</h2>${list("gov-funding", "Funding by TDL", "TDL", v.tdls, cols, q, "id")}</section><section class="panel"><h2>Invoices</h2>${list("gov-invoices", "Invoices", "invoice", v.invoices, invoiceCols(v), {}, "id", { dir: "desc", empty: "No invoice has been sent to government." })}</section></div></div>`);
  }
  function financial({ v, q }) {
    if (!v.internal) return govFinancial(v, q);
    const tab = ["recon", "invoices", "carry"].includes(q.tab) ? q.tab : "table", nav = finTabs(v, tab);
    if (tab === "recon") return reconQueue(v, q, nav);
    if (tab === "invoices") return page("Financial", `${plural(v.invoices.filter((i) => i.state === "Approved").length, "approved invoice")} add up to ${money(v.money.invoiced)} invoiced to date.`, nav + list("invoices", "Invoices", "invoice", v.invoices, invoiceCols(v), q, "id", { dir: "desc" }), { fill: true });
    if (tab === "carry") {
      const rows = v.s.carry.map((c) => { const left = M.closeout(v.s, c.tdl); return { id: c.tdl, left, opening: c.opening, delta: c.opening - left, b: v.recon.find((x) => x.kind === "carry" && x.tdl === c.tdl) }; });
      const m = (k, l) => ({ k, label: l, num: true, v: (r) => r[k], h: (r) => money(r[k]) });
      return page("Financial", "Money left in the base year should equal the balance that opened option year 1.", nav + list("carry", "Option year carry", "TDL", rows, [{ k: "id", label: "TDL", freeze: true, v: (r) => r.id, h: (r) => tdlLink(v, r.id) }, m("left", "Base year closeout balance"), m("opening", "Option year 1 opening balance"), m("delta", "Difference"), { k: "ok", label: "Match", v: (r) => (r.delta ? "Differs" : "Agrees"), h: (r) => (r.delta ? `${status("Differs")} ${link(`#/financial/recon/${r.b.id}`, `Open ${r.b.id}`)}` : status("Agrees")) }], q, "id"), { fill: true });
    }
    const g = v.money, pms = [...new Set(v.codes.map((c) => c.pm))].map((id) => [id, nameOf(v, id)]);
    const filters = `<div class="filters"><label>Category <select data-q="cat" id="f-cat">${opts([["", "All categories"], ...v.s.categories.map((c) => [c.id, c.name])], q.cat)}</select></label><label>TDL <select data-q="tdl" id="f-tdl">${opts([["", "All TDLs"], ...v.tdls.map((t) => [t.id, `${t.id} ${t.name}`])], q.tdl)}</select></label><label>PM <select data-q="pm" id="f-pm">${opts([["", "All PMs"], ...pms], q.pm)}</select></label>${q.tdl || q.pm || q.cat ? '<button type="button" class="linkish" data-act="clear">Clear filters</button><span class="muted">Unmapped money has no TDL or PM, so filters leave it out.</span>' : ""}</div>`;
    return page("Financial", `Ceiling means two things. <b>${money(g.negotiated)}</b> is negotiated for all three years. <b>${money(g.exercised)}</b> is exercised so far, base year plus option year 1.`, nav + filters + moneyGrid(v, q, "codes"), { fill: true });
  }

  /* Reconciliation */
  function reconQueue(v, q, nav) {
    const n = openBreaks(v).length, val = (b) => M.breakValues(v.s, b);
    const src = (k, l, name) => ({ k, label: l, num: true, v: (b) => val(b)[k], h: (b) => `${money(val(b)[k])}<br><span class="muted">${esc(b[name])}</span>` });
    return page("Financial", n ? `${plural(n, "break")} open. Each one is two sources that should agree and do not.` : "No breaks open. Every source agrees.", nav + list("recon", "Reconciliation queue", "break", v.recon, [
      { k: "id", label: "ID", freeze: true, v: (b) => b.id, h: (b) => link(`#/financial/recon/${b.id}`, b.id) }, { k: "title", label: "Break", wrap: true, v: (b) => b.title, h: (b) => link(`#/financial/recon/${b.id}`, b.title) },
      src("a", "Source A", "sourceA"), src("b", "Source B", "sourceB"), { k: "delta", label: "Delta", num: true, v: (b) => val(b).delta, h: (b) => `<b>${money(val(b).delta)}</b>` },
      { k: "seen", label: "First seen", v: (b) => b.firstSeen, h: (b) => `${date(b.firstSeen)}<br><span class="muted">${b.status === "Resolved" ? "closed" : `open ${days(M.days(b.firstSeen, v.asOf))}`}</span>` }, P.dateCol("refresh", "Last refresh", "lastRefresh"),
      { k: "owner", label: "Owner", v: (b) => nameOf(v, b.owner), h: (b) => who(v, b.owner) }, { k: "status", label: "Status", v: (b) => b.status, h: (b) => status(b.status) },
      { k: "scope", label: "Affects", wrap: true, v: (b) => b.scope }, { k: "note", label: "Resolution note", wrap: true, v: (b) => b.note || "None yet" },
    ], q, "seen"), { fill: true });
  }
  function settleForms(v, b, x) {
    const line = v.s.unmapped.find((u) => u.id === b.ref);
    const progress = `<form data-act="note-break" data-id="${b.id}" class="second"><label>Or add a progress note <input name="note" maxlength="300" required id="prog-note" autocomplete="off"></label><button class="btn">Save note</button></form>`;
    if (b.kind === "unmapped") return `<form data-act="map-money" data-id="${b.id}"><h2>Give it a project code</h2><p>${esc(line.desc)}. ${money(line.billed)}.</p><label>Project code <select name="code" required id="map-code">${opts([["", "Pick a code"], ...v.codes.filter((c) => c.money).map((c) => [c.id, `${c.id} ${c.name}, ${tdl(v, c.tdl).name}`])])}</select></label><label>Note, if it helps <input name="note" maxlength="300" id="map-note" autocomplete="off"></label><button class="btn primary">Map this money</button></form>${progress}`;
    const pick = (k, name) => `<label class="radio"><input type="radio" name="keep" value="${k.toUpperCase()}" required> <span>${esc(name)}, ${money(x[k])}</span></label>`;
    return `<form data-act="resolve-break" data-id="${b.id}"><h2>Settle it</h2><fieldset><legend>Which source is right?</legend>${b.kind === "funding" ? pick("a", b.sourceA) : ""}${pick("b", b.sourceB)}</fieldset>${b.kind === "carry" ? '<p class="muted">The base year is closed, so the opening balance is the one that moves.</p>' : ""}<label>How you know <textarea name="note" rows="3" required maxlength="300" id="res-note"></textarea></label><button class="btn primary">Correct the other source</button></form>${progress}`;
  }
  function reconDetail({ v }, id) {
    const b = v.recon.find((x) => x.id === id);
    if (!b) return S.missing({ v });
    const x = M.breakValues(v.s, b), done = b.status === "Resolved";
    const act = done ? `<p>${status("Resolved")} ${date(b.resolvedOn)}</p>` : CAN_SETTLE.includes(v.persona.id) ? settleForms(v, b, x) : `<p>Finance or a program admin settles this. ${who(v, b.owner)} owns it.</p>`;
    return page(b.title, `${b.id}, affects ${b.tdl ? `${tdlLink(v, b.tdl)} ${esc(tdl(v, b.tdl).name)}` : "the whole task order"}`, `<div class="rec"><div>
      <section class="panel versus"><div><h2>${esc(b.sourceA)}</h2><p>${money(x.a)}</p></div><div><h2>${esc(b.sourceB)}</h2><p>${money(x.b)}</p></div><div class="vs-d"><h2>Delta</h2><p>${money(x.delta)}</p>${status(x.delta ? "Differs" : "Agrees")}</div></section>
      <section class="panel"><h2>Resolution note</h2>${b.note ? `<p>${esc(b.note)}</p>` : P.empty("No note yet. The owner writes here what they found and how it was settled.")}</section>
      <section class="panel">${facts([["Affects", esc(b.scope)], ["First seen", `${date(b.firstSeen)}, ${days(M.days(b.firstSeen, v.asOf))} ago`], ["Last refresh", date(b.lastRefresh)], ["Owner", who(v, b.owner)]])}</section></div>
      <aside class="rec-side"><section class="panel act">${act}</section></aside></div>`, { side: `<div class="head-st">${status(b.status)}</div>` });
  }
  function codeDetail({ v, q }, id) {
    const c = v.codes.find((x) => x.id === id);
    if (!c) return S.missing({ v });
    const rows = Object.entries(M.SELECTIONS).map(([k, x]) => ({ id: k, name: x.label, m: M.addUp(v.s, M.leavesUnder(v.s, c), k) })), kids = v.codes.filter((x) => x.parent === id);
    const m = (k, l) => ({ k, label: l, num: true, v: (r) => r.m[k], h: (r) => money(r.m[k]) });
    return page(`${c.id} ${c.name}`, `${tdlLink(v, c.tdl)} ${esc(tdl(v, c.tdl).name)}`, `${facts([["PM", who(v, c.pm)], ["Category", esc(v.s.categories.find((x) => x.id === c.category).name)], ["Type", esc(c.type)], ["Level", c.level], c.parent && ["Part of", link(`#/financial/codes/${c.parent}`, c.parent)], kids.length && ["Made up of", kids.map((k) => link(`#/financial/codes/${k.id}`, `${k.id} ${k.name}`)).join(", ")]])}
      <h2>By contract year</h2>${table({ id: "code-years", name: "Money by contract year", countText: "Money by contract year", fixed: true, rows, q, extraTools: '<button type="button" class="linkish" data-act="col-defs">What the columns mean</button>', cols: [{ k: "name", label: "Years", freeze: true, v: (r) => r.name }, m("ceiling", "Ceiling"), m("funded", "Funded"), m("billed", "Billed"), m("etc", "ETC"), m("eac", "EAC"), m("commitments", "Open commitments"), m("delta", "Delta"), { k: "burn", label: "Percent burn", num: true, v: (r) => r.m.burn, h: (r) => burn(r.m.burn) }] })}
      <h2>Procurement drawing on this line</h2>${list("code-chains", "Procurement on this line", "chain", v.chains.filter((x) => x.code === id), P.chainCols(v), {}, "id", { empty: "No procurement draws on this code." })}`);
  }
  function invoiceDetail({ v }, id) {
    const r = v.invoices.find((x) => x.id === id);
    if (!r) return S.missing({ v });
    return P.recordPage(v, "invoice", r, [["Amount", money(r.amount)], ["Contract year", esc(v.s.periods.find((p) => p.id === r.period).name)]]);
  }

  /* Admin */
  const adminTabs = (on) => tabs([{ id: "workflows", name: "Workflows", href: "#/admin" }, { id: "readiness", name: "Readiness", href: "#/admin?tab=readiness" }, { id: "roles", name: "Roles and access", href: "#/admin?tab=roles" }, { id: "rules", name: "Program rules", href: "#/admin?tab=rules" }], on, "Admin");
  const readOnly = (v) => (v.persona.id === "admin" ? "" : note("info", "You can look. Only a program admin can change this."));
  const waitingIn = (v, w) => v[M.TYPES[w.type]].filter((r) => r.step !== null && r.step !== undefined && !M.isTerminal(r));
  function admin({ v, q }) {
    const tab = ["readiness", "roles", "rules"].includes(q.tab) ? q.tab : "workflows", nav = adminTabs(tab);
    if (tab === "readiness") {
      const all = M.readiness(v), ok = all.filter((r) => r.ok).length;
      return page("Admin", `${ok} of ${all.length} readiness checks pass for ${esc(v.program.name)}. What is left is listed under each one.`, `${nav}<ul class="ready">${all.map((r) => `<li class="panel" data-check="${r.id}"><div class="ready-h">${status(r.ok ? "Pass" : "Fail", r.ok ? "Pass" : "Needs work")}<h2>${esc(r.name)}</h2><p>${esc(r.result)}</p></div>${r.list.length ? `<ul>${r.list.map((x) => `<li>${x.href ? link(x.href, x.text) : esc(x.text)}</li>`).join("")}</ul>` : ""}</li>`).join("")}</ul>`);
    }
    if (tab === "roles") return roles(v, nav, q);
    if (tab === "rules") return rules(v, nav);
    const gone = (w) => M.openRoles(v.s).filter((r) => r.wf.id === w.id), rows = v.workflows;
    return page("Admin", `${rows.length} workflows, ${rows.filter((w) => gone(w).length).length} not ready.`, nav + readOnly(v) + list("workflows", "Workflows", "workflow", rows, [
      { k: "id", label: "ID", freeze: true, v: (r) => r.id, h: (r) => link(`#/admin/workflows/${r.id}`, r.id) }, { k: "name", label: "Workflow", v: (r) => r.name, h: (r) => link(`#/admin/workflows/${r.id}`, r.name) }, { k: "serves", label: "Used in", v: (r) => r.serves },
      { k: "ready", label: "Ready", v: (r) => (gone(r).length ? "Not ready" : "Ready"), h: (r) => status(gone(r).length ? "Not ready" : "Ready") }, { k: "steps", label: "Steps", wrap: true, v: (r) => r.steps.map((s) => `${s.name} (${s.type})`).join(", ") },
      { k: "empty", label: "Empty required roles", wrap: true, v: (r) => gone(r).map((e) => `${e.step.name}, ${days(M.days(e.step.unassignedSince || v.asOf, v.asOf))}`).join("; ") || "None" }, { k: "open", label: "In progress", num: true, v: (r) => waitingIn(v, r).length },
    ], q, "id"));
  }
  function rules(v, nav) {
    const R = v.rules, rows = [["Due soon", `${R.dueSoonDays} days or fewer to the due date`, "Deliverables, TDL list"], ["Stuck procurement", `More than ${R.stuckDays} days in one state`, "Procurement, Home"], ["Metric period", `Last ${R.trailingDays} days`, "Avg Cycle Time, On-Time Rate"], ["Cycle time target", `${R.cycleTargetDays} days or fewer`, "Avg Cycle Time"], ["On time target", `${R.onTimeTarget} percent or higher`, "On-Time Rate"], ["At risk", `${R.lateForAtRisk} or more late deliverables`, "TDL health"], ["Watch", `Any late deliverable, open break, or burn above ${R.burnWatch} percent`, "TDL health"], ["What changed", `Last ${R.changeFeedDays} days`, "Home"], ["Old open item", `More than ${R.openItemAgeLimit} days`, "Open Items"]];
    return page("Admin", "The limits behind every flag in the tool.", `${nav}<section class="panel"><table class="simple"><thead><tr><th>Rule</th><th>Setting</th><th>Where it shows</th></tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table><p class="more muted">These are read from the seed file. They cannot be edited here.</p></section>`);
  }
  function roles(v, nav, q) {
    const CAN = { admin: "Set up workflows and roles, settle breaks, review deliverables", lead: "Submit deliverables, travel, and RIPs for their TDLs", finance: "Map money, settle breaks, issue POs, review invoices", gov: "Approve or reject what is sent to government", external: "Read one TDL and answer questions" };
    const outside = (p) => ["gov", "external"].includes(p.persona), label = Object.fromEntries(v.s.personas.map((p) => [p.id, p.label]));
    const scope = (p) => (p.persona === "lead" ? v.tdls.filter((t) => t.lead === p.id).map((t) => t.id).join(", ") : p.persona === "gov" ? v.s.customers.filter((c) => c.approver === p.id).map((c) => c.name).join(", ") : p.persona === "external" ? v.invites.filter((i) => i.person === p.id).map((i) => i.tdl).join(", ") : "Whole task order");
    const seats = (p) => v.workflows.flatMap((w) => w.steps.filter((s) => s.assignee === p.id).map((s) => `${w.name}: ${s.name}`)).concat(p.persona === "gov" ? ["Government steps for their customer"] : []).join("; ") || "None";
    const inn = v.people.filter((p) => !outside(p)).length;
    const invite = (i) => {
      const live = i.state === "Active", steps = [{ name: "Sent", mark: "done", when: date(i.sent) }, { name: "Accepted", mark: live ? "done" : "now", current: !live, when: live ? date(i.accepted) : `Waiting ${days(M.days(i.sent, v.asOf))}` }, { name: "Active", mark: live ? "done" : "next", when: live ? "Now" : "" }];
      return `<section class="panel"><h3>${esc(nameOf(v, i.person))}, ${tdlLink(v, i.tdl)}</h3>${trail(steps, "Invite steps")}</section>`;
    };
    return page("Admin", `${v.people.length} people: ${inn} internal, ${v.people.length - inn} external. Roles are shown here, not enforced.`, `${nav}${table({ id: "people", name: "People and roles", countText: `${v.people.length} people`, rows: v.people, q, sort: "id", rowId: (p) => p.id, cols: [
      { k: "id", label: "ID", freeze: true, v: (p) => p.id }, { k: "name", label: "Name", v: (p) => p.name, h: (p) => who(v, p.id) }, { k: "side", label: "Side", v: (p) => (outside(p) ? "External" : "Internal") }, { k: "role", label: "Role", v: (p) => label[p.persona] },
      { k: "scope", label: "Scope", wrap: true, v: scope }, { k: "can", label: "Can do", wrap: true, v: (p) => CAN[p.persona] }, { k: "seats", label: "Workflow steps held", wrap: true, v: seats },
    ] })}<h2>External stakeholder invites</h2><p class="why">An invite gives one person one TDL. These are example states. Nothing is sent.</p><div class="invites">${v.invites.map(invite).join("")}</div>`);
  }

  const OPTIONS = [["required", "Required", "The record cannot skip this step."], ["signature", "Require signature", "The reviewer types their name to approve."], ["editInPlace", "Can edit in place", "The reviewer can fix small things without sending it back."], ["actEarly", "Act early if urgent", "The next reviewer can start before this one finishes."], ["pinned", "Pin to specific person", "Only the assigned person can act, not the backup."]];
  function workflowDetail({ v }, id) {
    const w = v.workflows.find((x) => x.id === id);
    if (!w) return S.missing({ v });
    const edit = v.persona.id === "admin", team = v.people.filter((p) => !["gov", "external"].includes(p.persona)).map((p) => [p.id, p.name]), waiting = waitingIn(v, w);
    const steps = w.steps.map((s, i) => {
      const gov = s.type === "government", gone = !gov && s.required && !s.assignee, at = `data-wf="${w.id}" data-step="${i}"`;
      const picker = (field, label, none) => `<label>${label} <select data-act="wf-person" ${at} data-field="${field}" id="wf-${i}-${field}"${edit ? "" : " disabled"}>${opts([["", none], ...team], s[field])}</select></label>`;
      const people = gov ? `<p><b>Reviewer</b><br>${s.assignee === "customer" ? v.s.customers.map((c) => `${esc(c.name)}: ${who(v, c.approver)}`).join("<br>") : who(v, s.assignee)}</p>` : `${picker("assignee", "Reviewer", "No one assigned")}${picker("backup", "Backup", "No backup")}${s.lastHolder && !s.assignee ? `<p class="muted">${esc(nameOf(v, s.lastHolder))} held this until ${date(s.unassignedSince)}.</p>` : ""}`;
      const checks = OPTIONS.map(([k, l, d]) => `<label class="check"><input type="checkbox" data-act="wf-opt" ${at} data-field="${k}" id="wf-${i}-${k}"${s[k] ? " checked" : ""}${!edit || (gov && k === "required") ? " disabled" : ""}><span><b>${l}.</b> ${d}</span></label>`).join("");
      return `<li class="panel wfstep${gone ? " wf-empty" : ""}"><div class="wf-h"><h2>${i + 1}. ${esc(s.name)}</h2><span class="tag${gov ? " tag-gov" : ""}">${gov ? "Government" : "Internal"} step</span>${gone ? status("Unassigned", `No one assigned, ${days(M.days(s.unassignedSince || v.asOf, v.asOf))}`) : ""}<span class="muted">${plural(waiting.filter((r) => r.step === i).length, "record")} waiting here</span></div><div class="wf-b"><div>${people}</div><fieldset><legend>Options</legend>${checks}</fieldset></div></li>`;
    }).join("");
    return page(`${w.name} workflow`, `${w.id}, used in ${esc(w.serves)}`, `${readOnly(v)}<ol>${steps}</ol><p class="muted">Changes save in this browser as you make them. Can edit in place and Act early if urgent are saved, but they do not change routing in this prototype.</p>`, { side: `<div class="head-st" id="wf-ready">${status(M.workflowReady(v.s, w) ? "Ready" : "Not ready")}</div>` });
  }

  P.moneyGrid = moneyGrid;
  Object.assign(S, { COLUMN_DEFS, financial, reconDetail, codeDetail, invoiceDetail, admin, workflowDetail });
})(window);
