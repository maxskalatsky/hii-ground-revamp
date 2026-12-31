// TDLs, Deliverables, Travel, Procurement, Documents, and the shared record page.
// Module lists and TDL tabs use the same column sets, so the two can never disagree.
(function (root) {
  "use strict";
  const M = root.GroundModel, U = root.GroundUI, S = root.GroundScreens, P = root.GroundParts;
  const { esc, date, shortDate, stampText, money, plural, status, trail, table } = U;
  const { nameOf, known, who, tdl, tdlLink, customer, link, opts, page, tabs, facts, note, burn } = P;

  const days = (n) => (n === 0 ? "today" : plural(n, "day"));
  const isOpenStep = (r) => r.step !== null && r.step !== undefined && !M.isTerminal(r);

  /* Who holds a record, in words that fit the viewer */
  function held(v, type, r) {
    if (M.isTerminal(r)) return { text: "Complete", html: "Complete" };
    if (!v.internal) {
      if (!M.isGovStep(v.s, type, r)) return { text: "Program team", html: "Program team" };
      const p = M.stepPerson(v.s, M.workflowFor(v.s, type).steps[r.step], r.tdl);
      return { text: nameOf(v, p), html: who(v, p) };
    }
    const h = M.holder(v.s, type, r);
    if (!h.person) return { text: "No one assigned", html: status("Unassigned", "No one assigned"), empty: true, h };
    return { text: nameOf(v, h.person), html: who(v, h.person), h };
  }
  const stepText = (v, type, r) => {
    if (!isOpenStep(r)) return "";
    const st = M.workflowFor(v.s, type).steps;
    return v.internal ? `${r.step + 1} of ${st.length}, ${st[r.step].name}` : st[r.step].name;
  };
  const flag = (v, d) => (M.isLate(v, d) ? "Late" : M.isSoon(v, d) ? "Due soon" : "");
  const flagHtml = (v, d) => { const f = flag(v, d); return !f ? "" : status(f, f === "Late" ? `Late ${days(M.days(d.due, v.asOf))}` : d.due === v.asOf ? "Due today" : `Due in ${days(M.days(v.asOf, d.due))}`); };

  /* Column sets */
  const idCol = (type) => ({ k: "id", label: "ID", freeze: true, v: (r) => r.id, h: (r) => link(M.HREF[type] + r.id, r.id) });
  const titleCol = (type, label) => ({ k: "title", label, wrap: true, v: (r) => r.title, h: (r) => link(M.HREF[type] + r.id, r.title) });
  const tdlCol = (v) => ({ k: "tdl", label: "TDL", v: (r) => r.tdl || "Task order", h: (r) => tdlLink(v, r.tdl) });
  const stateCol = { k: "state", label: "State", v: (r) => r.state, h: (r) => status(r.state) };
  const withCol = (v, type) => ({ k: "with", label: "With", v: (r) => held(v, type, r).text, h: (r) => held(v, type, r).html });
  const ageCol = (v) => ({ k: "age", label: "Days in state", num: true, v: (r) => (M.isTerminal(r) || r.state === "Scheduled" ? null : M.age(v, r)) });
  const dateCol = (k, label, field, off) => ({ k, label, off, v: (r) => r[field] || "", h: (r) => date(r[field]) });
  const onTime = (r) => r.state === "Approved" && r.approvedOn <= r.due;

  const deliverableCols = (v, lens) => [
    idCol("deliverable"), titleCol("deliverable", "Deliverable"), tdlCol(v), { k: "cdrl", label: "CDRL", v: (r) => r.cdrl }, stateCol,
    { k: "flag", label: "Flag", v: (r) => flag(v, r), s: (r) => (flag(v, r) ? r.due : ""), h: (r) => flagHtml(v, r) }, dateCol("due", "Due", "due"),
    withCol(v, "deliverable"), { k: "step", label: "Step", v: (r) => stepText(v, "deliverable", r) }, ageCol(v),
    dateCol("submitted", v.internal ? "Submitted" : "Received", "submittedOn", true), dateCol("approved", "Approved", "approvedOn", true),
    lens && { k: "took", label: "Days to approve", num: true, off: true, v: (r) => (r.approvedOn ? M.days(r.submittedOn, r.approvedOn) : null) },
    lens && { k: "ontime", label: "On time", off: true, v: (r) => (onTime(r) ? "Yes" : "No"), h: (r) => (onTime(r) ? status("Pass", "On time") : status("Late", r.state === "Approved" ? "Approved late" : "Not approved")) },
    v.internal && { k: "lead", label: "TDL lead", off: true, v: (r) => nameOf(v, tdl(v, r.tdl).lead) },
    v.internal && { k: "gov", label: "Government sees it", off: true, v: (r) => (r.govSince ? "Yes" : "No") },
  ].filter(Boolean);
  const tarCols = (v) => [
    idCol("tar"), titleCol("tar", "Trip"), tdlCol(v), { k: "who", label: "Travelers", wrap: true, v: (r) => r.travelers.map((p) => nameOf(v, p)).join(", ") }, dateCol("depart", "Leaves", "depart"),
    { k: "estimate", label: "Estimate", num: true, v: (r) => r.estimate, h: (r) => money(r.estimate) }, stateCol, withCol(v, "tar"), { k: "step", label: "Step", v: (r) => stepText(v, "tar", r) }, ageCol(v),
  ];
  const trCols = (v) => [
    idCol("tr"), titleCol("tr", "Report"), tdlCol(v), { k: "traveler", label: "Traveler", v: (r) => nameOf(v, r.traveler) },
    { k: "tar", label: "Travel request", v: (r) => r.tar, h: (r) => (v.tars.some((t) => t.id === r.tar) ? link(`#/travel/${r.tar}`, r.tar) : esc(r.tar)) },
    { k: "actual", label: "Actual cost", num: true, v: (r) => r.actual, h: (r) => money(r.actual) }, stateCol, withCol(v, "tr"), { k: "step", label: "Step", v: (r) => stepText(v, "tr", r) }, ageCol(v),
  ];
  const chainAt = (r) => (r.state === "RIP rejected" ? 1 : M.CHAIN_STATES.indexOf(r.state));
  const miniChain = (r) => `<span class="mini" aria-hidden="true">${M.CHAIN_STATES.map((s, i) => `<i class="${i < chainAt(r) ? "d" : i === chainAt(r) ? "c" : ""}"></i>`).join("")}</span>${status(r.state)}`;
  const chainCols = (v) => [
    idCol("chain"), titleCol("chain", "Item"), tdlCol(v), { k: "sub", label: "Subcontractor", v: (r) => v.s.subs.find((x) => x.id === r.sub).name },
    { k: "state", label: "Where it is", v: (r) => r.state, s: chainAt, h: miniChain }, withCol(v, "chain"), ageCol(v),
    { k: "flag", label: "Flag", v: (r) => (M.isStuck(v, r) ? "Stuck" : ""), h: (r) => (M.isStuck(v, r) ? status("Stuck", `Stuck, over ${v.rules.stuckDays} days`) : "") },
    { k: "amount", label: "Amount", num: true, v: (r) => r.amount, h: (r) => money(r.amount) },
    v.internal && { k: "code", label: "Funding line", v: (r) => r.code, h: (r) => link(`#/financial/codes/${r.code}`, r.code) },
  ].filter(Boolean);
  const AUDIENCE = { internal: "Program team only", government: "Program team and government", external: "Program team, government, stakeholders" };
  const docCols = (v) => [
    { k: "id", label: "ID", freeze: true, v: (r) => r.id, h: (r) => link(`#/documents/${r.id}`, r.id) }, { k: "name", label: "Document", wrap: true, v: (r) => r.name, h: (r) => link(`#/documents/${r.id}`, r.name) },
    { k: "type", label: "Type", v: (r) => r.type }, tdlCol(v), stateCol, v.internal && { k: "audience", label: "Who can see it", v: (r) => AUDIENCE[r.audience] },
    dateCol("updated", "Updated", "updated"), { k: "owner", label: "Owner", v: (r) => (known(v, r.owner) ? nameOf(v, r.owner) : "Program team") },
  ].filter(Boolean);
  const list = (id, name, noun, rows, cols, q, sort, more = {}) => table({ id, name, noun, rows, cols, q, sort, rowId: (r) => r.id, ...more });

  /* TDL list */
  const fundingBreak = (v, id) => v.recon.find((b) => b.kind === "funding" && b.tdl === id && b.status !== "Resolved");
  function tdlCols(v) {
    const count = (t, f) => v.deliverables.filter((d) => d.tdl === t.id && f(v, d)).length;
    const m = (t) => M.tdlMoney(v, t.id);
    return [
      { k: "id", label: "ID", freeze: true, v: (t) => t.id, h: (t) => link(`#/tdls/${t.id}`, t.id) }, { k: "name", label: "Name", wrap: true, v: (t) => t.name, h: (t) => link(`#/tdls/${t.id}`, t.name) },
      { k: "customer", label: "Customer", v: (t) => customer(v, t.customer).name }, { k: "lead", label: "Lead", v: (t) => nameOf(v, t.lead), h: (t) => who(v, t.lead) },
      v.internal && { k: "health", label: "Health", v: (t) => M.health(v, t).label, s: (t) => ["At risk", "Watch", "On track"].indexOf(M.health(v, t).label), h: (t) => status(M.health(v, t).label) },
      v.internal && { k: "why", label: "Why", wrap: true, v: (t) => M.health(v, t).why },
      { k: "late", label: "Late", num: true, v: (t) => count(t, M.isLate) }, { k: "soon", label: "Due soon", num: true, v: (t) => count(t, M.isSoon) },
      v.money && { k: "ceiling", label: "Ceiling, exercised", num: true, off: true, v: (t) => m(t).ceiling, h: (t) => money(m(t).ceiling) },
      v.money && { k: "funded", label: "Funded", num: true, v: (t) => m(t).funded, h: (t) => { const b = fundingBreak(v, t.id); return `${money(m(t).funded)}${b ? `<br><a href="#/financial/recon/${b.id}" class="flagged">does not reconcile</a>` : ""}`; } },
      v.internal && { k: "burn", label: "Percent burn", num: true, v: (t) => m(t).burn, h: (t) => burn(m(t).burn) },
      { k: "count", label: "Deliverables", num: true, off: true, v: (t) => count(t, () => true) }, dateCol("end", "Ends", "end", true),
    ].filter(Boolean);
  }
  function tdls({ v, q }) {
    const rows = v.tdls.filter((t) => (!q.customer || t.customer === q.customer) && (!q.lead || t.lead === q.lead) && (!q.health || !v.internal || M.health(v, t).label === q.health));
    const leads = [...new Set(v.tdls.map((t) => t.lead))].map((id) => [id, nameOf(v, id)]);
    const filters = `<div class="filters"><label>Customer <select data-q="customer" id="f-customer">${opts([["", "All customers"], ...v.customers.map((c) => [c.id, c.name])], q.customer)}</select></label>
      <label>Lead <select data-q="lead" id="f-lead">${opts([["", "All leads"], ...leads], q.lead)}</select></label>
      ${v.internal ? `<label>Health <select data-q="health" id="f-health">${opts([["", "Any health"], ["At risk", "At risk"], ["Watch", "Watch"], ["On track", "On track"]], q.health)}</select></label><button type="button" class="linkish" data-act="health-def">How health is set</button>` : ""}</div>`;
    return page("TDLs", v.persona.id === "external" ? "The TDL you were invited to." : `Showing ${rows.length} of ${v.tdls.length} TDLs. Every record on the program hangs from one of these.`, filters + list("tdls", "TDLs", "TDL", rows, tdlCols(v), q, "id", { empty: "No TDL matches these filters." }), { fill: true });
  }

  /* TDL detail. Invented layout: the real screen has not been captured. */
  function peopleOn(v, t) {
    const out = [{ id: t.lead, role: "TDL lead" }, { id: customer(v, t.customer).approver, role: "Government approver" }];
    v.s.invites.filter((i) => i.tdl === t.id && (v.internal || i.person === v.person.id)).forEach((i) => out.push({ id: i.person, role: i.state === "Active" ? "External stakeholder" : "External stakeholder, invited" }));
    new Set(v.tars.filter((r) => r.tdl === t.id).flatMap((r) => r.travelers)).forEach((p) => { if (!out.some((x) => x.id === p)) out.push({ id: p, role: "Traveler" }); });
    return out.map((x) => ({ ...x, name: nameOf(v, x.id) }));
  }
  function tdlDetail({ v, q }, id) {
    const t = tdl(v, id);
    if (!t) return S.missing({ v });
    const own = (l) => l.filter((r) => r.tdl === id), ppl = peopleOn(v, t);
    const items = [["deliverables", "Deliverables", own(v.deliverables).length]];
    if (v.nav.includes("travel")) items.push(["travel", "Travel", own(v.tars).length + own(v.trs).length], ["procurement", "Procurement", own(v.chains).length]);
    if (v.internal) items.push(["financial", "Financial", own(v.codes).length]);
    items.push(["documents", "Documents", own(v.documents).length], ["people", "People", ppl.length]);
    const tab = items.some((x) => x[0] === q.tab) ? q.tab : "deliverables";
    const m = v.money ? M.tdlMoney(v, id) : null, h = M.health(v, t), fb = fundingBreak(v, id), cb = v.recon.find((b) => b.kind === "carry" && b.tdl === id && b.status !== "Resolved");
    const off = (b) => money(Math.abs(M.breakValues(v.s, b).delta));
    const top = facts([["Lead", who(v, t.lead)], ["Customer", esc(customer(v, t.customer).name)], ["Period", `${date(t.start)} to ${date(t.end)}`],
      m && ["Ceiling, exercised to date", money(m.ceiling)], m && ["Funded", `${money(m.funded)}${fb ? `<br><a class="flagged" href="#/financial/recon/${fb.id}">Does not reconcile, off by ${off(fb)}</a>` : ""}`],
      v.internal && ["Percent burn", burn(m.burn)], h && ["Health", `${status(h.label)}<br><span class="muted">${esc(h.why)}</span>`]]);
    const body = {
      deliverables: () => list("tdl-deliverables", `${id} deliverables`, "deliverable", own(v.deliverables), deliverableCols(v), q, "due", { empty: "No deliverables to show for this TDL." }),
      travel: () => `<h2>Travel requests</h2>${list("tdl-tars", `${id} travel requests`, "travel request", own(v.tars), tarCols(v), q, "id", { empty: "No travel requests on this TDL yet. The TDL lead creates them." })}<h2>Trip reports</h2>${list("tdl-trs", `${id} trip reports`, "trip report", own(v.trs), trCols(v), q, "id", { empty: "No trip reports on this TDL yet. Travelers file them after a trip." })}`,
      procurement: () => list("tdl-chains", `${id} procurement`, "chain", own(v.chains), chainCols(v), q, "id", { empty: "No procurement on this TDL yet. The TDL lead starts one with a ROM." }),
      financial: () => (cb ? note("bad", `Carry into option year 1 does not match the base year closeout. Off by <b>${off(cb)}</b>. <a href="#/financial/recon/${cb.id}">Open the break</a>`) : "") + P.moneyGrid(v, { ...q, tdl: id, pm: "", cat: "", open: q.open || "all" }, "tdl-codes"),
      documents: () => list("tdl-documents", `${id} documents`, "document", own(v.documents), docCols(v), q, "name", { empty: docEmpty(v, t) }),
      people: () => table({ id: "tdl-people", name: `${id} people`, countText: `${ppl.length} people`, rows: ppl, q, sort: "role", rowId: (r) => r.id, cols: [{ k: "name", label: "Name", freeze: true, v: (r) => r.name, h: (r) => who(v, r.id) }, { k: "role", label: "Role on this TDL", v: (r) => r.role }] }),
    }[tab]();
    return page(`${t.id} ${t.name}`, "", `${top}${tabs(items.map(([k, name, n]) => ({ id: k, name, n, href: `#/tdls/${id}?tab=${k}` })), tab, `${id} sections`)}<div class="tabbody">${body}</div>`);
  }

  /* Deliverables queue */
  const defaultFilter = (v) => ({ gov: "yours", external: "all" }[v.persona.id] || "lateOrSoon");
  function filterDeliverables(v, q) {
    const f = M.FILTERS.find((x) => x.id === q.f) || M.FILTERS.find((x) => x.id === defaultFilter(v));
    const words = (q.find || "").toLowerCase().split(/\s+/).filter(Boolean);
    const lens = q.lens === "closed" ? M.closedInPeriod(v) : q.lens === "due" ? M.dueInPeriod(v) : v.deliverables;
    const pre = lens.filter((d) => (!q.tdl || d.tdl === q.tdl) && (!q.from || d.due >= q.from) && (!q.to || d.due <= q.to) && words.every((w) => `${d.id} ${d.title} ${d.cdrl} ${d.tdl}`.toLowerCase().includes(w)));
    return { f, pre, rows: pre.filter((d) => f.test(v, d)) };
  }
  function loadLine(v) {
    const map = new Map();
    v.deliverables.filter(isOpenStep).forEach((d) => { const p = M.holder(v.s, "deliverable", d).person || ""; const x = map.get(p) || { p, n: 0, old: 0 }; x.n += 1; x.old = Math.max(x.old, M.age(v, d)); map.set(p, x); });
    const rows = [...map.values()].sort((a, b) => b.n - a.n || b.old - a.old);
    return `<p class="load"><b>Reviewer load</b> ${rows.map((x) => `<span>${x.p ? who(v, x.p) : status("Unassigned", "No one assigned")} has ${x.n}, oldest ${days(x.old)}</span>`).join("") || "<span>No open reviews</span>"}</p>`;
  }
  function deliverables({ v, q, sel }) {
    const { f, pre, rows } = filterDeliverables(v, q), can = (r) => M.canReview(v.s, "deliverable", r, v.person.id);
    const here = new Set(rows.filter(can).map((r) => r.id));
    [...sel].forEach((id) => { if (!here.has(id)) sel.delete(id); });
    const n = (test) => v.deliverables.filter(test).length;
    const states = v.internal ? ["Scheduled", "Submitted", "In Review", "Approved", "Rejected"] : ["In Review", "Approved", "Rejected"];
    const sub = `${v.deliverables.length} total: ${states.map((s) => `${n((d) => d.state === s)} ${s.toLowerCase()}`).join(", ")}. ${n((d) => M.isLate(v, d))} late, ${n((d) => M.isSoon(v, d))} due soon.`;
    const chips = `<div class="chips" role="group" aria-label="Filter by state">${M.FILTERS.map((x) => `<button type="button" data-act="filter" data-f="${x.id}" id="chip-${x.id}" aria-pressed="${x.id === f.id}">${x.label} <span class="n">${pre.filter((d) => x.test(v, d)).length}</span></button>`).join("")}</div>`;
    const kept = U.store.get("views", {})[v.persona.id], views = Array.isArray(kept) ? kept : [];
    const saved = `<details class="menu"><summary>Saved views${views.length ? ` (${views.length})` : ""}</summary><div class="pop">${views.length ? `<ul class="views">${views.map((x, i) => `<li><a href="#/deliverables?${esc(x.query)}" data-act="open-view" data-i="${i}">${esc(x.name)}</a><button type="button" class="linkish" data-act="drop-view" data-i="${i}" aria-label="Delete view ${esc(x.name)}">Delete</button></li>`).join("")}</ul>` : "<p>No saved views yet. A view keeps the filters, sort, and columns you have now.</p>"}
      <form data-act="save-view"><label>Name this view <input name="name" required maxlength="40" id="view-name" autocomplete="off"></label><button class="btn primary">Save view</button></form><p>Saved in this browser only.</p></div></details>`;
    const filters = `<div class="filters"><label class="grow">CDRL, ID, or name <input type="search" data-q="find" id="f-find" value="${esc(q.find || "")}" autocomplete="off"></label>
      <label>TDL <select data-q="tdl" id="f-tdl">${opts([["", "All TDLs"], ...v.tdls.map((t) => [t.id, `${t.id} ${t.name}`])], q.tdl)}</select></label>
      <label>Due from <input type="date" data-q="from" id="f-from" value="${esc(q.from || "")}"></label><label>to <input type="date" data-q="to" id="f-to" value="${esc(q.to || "")}"></label>${saved}
      ${["find", "tdl", "from", "to", "lens"].some((k) => q[k]) ? '<button type="button" class="linkish" data-act="clear">Clear filters</button>' : ""}</div>`;
    const lens = q.lens === "closed" ? note("info", `Approved in the last ${v.rules.trailingDays} days. This is what Avg Cycle Time counts.`) : q.lens === "due" ? note("info", `Due in the last ${v.rules.trailingDays} days. This is what On-Time Rate counts.`) : "";
    const picks = rows.filter((r) => sel.has(r.id)), mixed = new Set(picks.map((r) => `${r.state}|${r.step}`)).size > 1;
    const bulk = here.size ? `<span class="bulk">${mixed ? '<span class="warn-text">Pick items at the same step.</span>' : `<span class="muted">You can approve ${here.size} of these</span>`}<button type="button" class="btn primary" data-act="bulk" id="bulk"${picks.length && !mixed ? "" : " disabled"}>Approve ${picks.length ? `${picks.length} ` : ""}selected</button></span>` : "";
    return page("Deliverables", sub, chips + filters + lens + (v.persona.id === "admin" ? loadLine(v) : "") + list("deliverables", "Deliverables", "deliverable", rows, deliverableCols(v, q.lens), q, "due", {
      show: { closed: ["approved", "took"], due: ["ontime", "approved"] }[q.lens], extraTools: bulk, select: here.size ? { can, set: sel } : null, empty: f.id === "yours" ? "Nothing is waiting on your review." : "No deliverable matches these filters.",
    }), { fill: true });
  }

  /* The record page: one layout for everything that moves through steps */
  function routeSteps(v, type, r) {
    const wf = M.workflowFor(v.s, type), back = r.state === "Rejected", rej = r.rejections[r.rejections.length - 1], has = `Has it, ${days(M.age(v, r))}`;
    if (!v.internal) {
      const st = wf.steps[wf.steps.length - 1], p = M.stepPerson(v.s, st, r.tdl), base = { name: st.name, side: "Government", government: true };
      const out = [{ name: "Program team review", side: "Internal", mark: "done", when: `Sent ${date(r.submittedOn)}` }];
      if (r.state === "Approved") out.push({ ...base, mark: "done", who: who(v, p), when: date(r.approvedOn) });
      else if (back) out.push({ ...base, mark: "bad", who: who(v, rej.by), when: `Rejected ${date(rej.at)}` }, { name: "Fix and resubmit", side: "Internal", mark: "now", current: true, who: "Program team" });
      else out.push({ ...base, mark: "now", current: true, who: who(v, p), when: has });
      return out;
    }
    const isSub = r.audit.map((a) => /ubmitted$/.test(a.action)), from = Math.max(0, isSub.lastIndexOf(true)), round = r.audit.slice(from);
    const starter = type === "tr" ? r.traveler : type === "invoice" ? r.audit[0].actor : tdl(v, r.tdl).lead, begin = r.state === "Scheduled" || r.state === "Draft";
    const out = [{ name: begin ? "Prepare and submit" : back ? "Fix and resubmit" : "Submitted", side: "Internal", mark: begin || back ? "now" : "done", current: begin || back, who: who(v, starter), when: begin ? (r.due ? `Due ${date(r.due)}` : `In draft, ${days(M.age(v, r))}`) : back ? has : date(round[0].at) }];
    wf.steps.forEach((st, i) => {
      const p = M.stepPerson(v.s, st, r.tdl), done = !begin && round.find((a) => a.action === `Approved at ${st.name}`), skip = round.find((a) => a.action.startsWith(`Skipped ${st.name}`));
      const base = { name: st.name, side: st.type === "government" ? "Government" : "Internal", government: st.type === "government" }, whoNow = p ? who(v, p) : status("Unassigned", "No one assigned");
      if (back && rej && rej.step === st.name) out.push({ ...base, mark: "bad", who: who(v, rej.by), when: `Rejected ${date(rej.at)}` });
      else if (done) out.push({ ...base, mark: "done", who: who(v, done.actor), when: date(done.at) });
      else if (skip) out.push({ ...base, mark: "done", who: "Skipped", when: "Not required" });
      else if (r.step === i) out.push({ ...base, mark: p ? "now" : "stop", current: true, who: whoNow, when: p ? has : `Waiting ${days(M.age(v, r))}` });
      else out.push({ ...base, mark: "next", who: whoNow });
    });
    return out;
  }
  const NEXT = { "ROM submitted": "Submit the RIP", "RIP approved": "Issue the PO", "PO issued": "Record the invoice" };
  function actionBox(v, type, r) {
    if (M.isTerminal(r)) return `<p>${status("Approved", type === "chain" ? "This chain is complete" : `Approved ${date(r.approvedOn)}`)}</p>`;
    const at = `data-type="${type}" data-id="${r.id}"`;
    if (M.canReview(v.s, type, r, v.person.id)) return `<p><b>${esc(M.workflowFor(v.s, type).steps[r.step].name)} is with you.</b> Approve it, or send it back with a reason.</p><div class="btns"><button type="button" class="btn primary" data-act="approve-ask" ${at}>Approve</button><button type="button" class="btn danger" data-act="reject-ask" ${at}>Reject</button></div>`;
    if (v.internal && M.holder(v.s, type, r).person === v.person.id) {
      if (type === "chain") return `<p><b>This is with you.</b></p><div class="btns"><button type="button" class="btn primary" data-act="advance" ${at}>${NEXT[r.state]}</button></div>`;
      if (type !== "invoice") {
        const first = M.workflowFor(v.s, type).steps[0];
        return `<p><b>This is with you.</b> ${r.state === "Rejected" ? "Fix what the reviewer asked for, then resubmit." : "Submit it when it is ready."}</p>${first.assignee || !first.required ? "" : `<p class="warn-text">${esc(first.name)} has no one in it, so this will wait there.</p>`}<div class="btns"><button type="button" class="btn primary" data-act="submit" ${at}>${r.state === "Rejected" ? "Resubmit" : "Submit"}</button></div>`;
      }
    }
    const x = held(v, type, r);
    if (x.empty) return `<p>${status("Unassigned", "No one can move this")}</p><p>${esc(x.h.role)} has no one in it. ${v.persona.id === "admin" && x.h.wf ? `<a href="#/admin/workflows/${x.h.wf.id}">Fill the role</a>` : "A program admin has to fill it."}</p>`;
    return `<p>Waiting on ${x.html}. You can read this. You cannot act on it.</p>`;
  }
  function history(v, r) {
    const actor = (id) => esc(id && known(v, id) ? nameOf(v, id) : "Program team");
    const rej = r.rejections.length ? `<section class="panel"><h2>Rejections <span class="n">${r.rejections.length}</span></h2><ul class="feed">${r.rejections.slice().reverse().map((x) => `<li><span class="muted">${shortDate(x.at)}</span><span><b>${esc(x.reason)}</b><br>${actor(x.by)} at ${esc(x.step)}${x.version ? `, version ${esc(x.version)}` : ""}</span></li>`).join("")}</ul></section>` : "";
    const ver = r.versions ? `<section class="panel"><h2>Versions <span class="n">${r.versions.length}</span></h2>${r.versions.length ? `<table class="simple"><thead><tr><th>Version</th><th>Saved</th><th>By</th><th>Kind</th>${v.internal ? "<th>Government sees it</th>" : ""}</tr></thead><tbody>${r.versions.slice().reverse().map((x) => `<tr><td>${esc(x.v)}</td><td>${stampText(x.at)}</td><td>${actor(x.by)}</td><td>${x.kind === "draft" ? status("Draft") : "Submitted"}</td>${v.internal ? `<td>${x.gov ? "Yes" : "No"}</td>` : ""}</tr>`).join("")}</tbody></table>` : P.empty("No version saved yet. The first one appears when the lead saves a draft or submits.")}</section>` : "";
    return `${rej}${ver}<section class="panel" id="audit"><h2>Audit trail <span class="n">${r.audit.length}</span></h2>${r.audit.length ? `<div class="scroll"><table class="simple"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Before</th><th>After</th></tr></thead><tbody>${r.audit.slice().reverse().map((a) => `<tr><td class="nw">${stampText(a.at)}</td><td class="nw">${actor(a.actor)}</td><td>${esc(a.action)}${a.note ? `<br><span class="muted">${esc(a.note)}</span>` : ""}</td><td class="nw">${esc(a.before)}</td><td class="nw">${esc(a.after)}</td></tr>`).join("")}</tbody></table></div>` : P.empty("Nothing has happened to this record yet.")}</section>`;
  }
  function govLine(v, type, r) {
    if (!r.govSince) return `${status("Draft", "Not visible")}<br><span class="muted">It has not reached a government step.</span>`;
    const inside = !M.isGovStep(v.s, type, r) && !M.isTerminal(r) && !["RIP approved", "PO issued"].includes(r.state);
    return `${status("Pass", "Visible")}<br><span class="muted">Sent ${date(r.govSince)}.${inside ? " They see the last version sent, not the rework." : ""}</span>`;
  }
  function recordPage(v, type, r, rows, extra, steps) {
    const all = [...rows, ["With", held(v, type, r).html], v.internal && ["Government view", govLine(v, type, r)]];
    return page(r.title, `${r.id}${r.tdl ? `, ${tdlLink(v, r.tdl)} ${esc(tdl(v, r.tdl).name)}` : ""}`, `<section class="panel trailbox">${trail(steps || routeSteps(v, type, r))}</section>
      <div class="rec"><div>${extra || ""}${history(v, r)}</div><aside class="rec-side"><section class="panel act">${actionBox(v, type, r)}</section><section class="panel">${facts(all)}</section></aside></div>`,
    { side: `<div class="head-st">${status(r.state)}${type === "deliverable" ? flagHtml(v, r) : ""}</div>` });
  }
  function deliverableDetail({ v }, id) {
    const r = v.deliverables.find((x) => x.id === id);
    if (!r) return S.missing({ v });
    const asks = v.requests.filter((x) => x.record === id);
    const answer = (a) => (a.state === "Answered" ? `<p>${status("Answered")} ${esc(a.answer)}</p>` : a.person === v.person.id ? `<form data-act="respond" data-id="${a.id}"><label>Your response <textarea name="text" rows="3" required maxlength="500" id="resp-${a.id}"></textarea></label><button class="btn primary">Send response</button></form>` : `<p>${status("Open", `Waiting ${days(M.days(a.since, v.asOf))}`)}</p>`);
    const qa = asks.length ? `<section class="panel"><h2>Stakeholder questions</h2>${asks.map((a) => `<div class="qa"><p><b>${esc(a.question)}</b><br><span class="muted">${esc(nameOf(v, a.askedBy))} asked ${esc(nameOf(v, a.person))}, ${date(a.since)}</span></p>${answer(a)}</div>`).join("")}</section>` : "";
    return recordPage(v, "deliverable", r, [["CDRL", esc(r.cdrl)], ["Due", date(r.due)], ["TDL lead", who(v, tdl(v, r.tdl).lead)], r.submittedOn && [v.internal ? "First submitted" : "Received", date(r.submittedOn)], r.approvedOn && ["Approved", date(r.approvedOn)]], qa);
  }

  /* Travel. Fields are the invented minimum the workflow needs. */
  function travelNote(v) {
    if (!v.internal) return "";
    const wf = M.workflowFor(v.s, "tar"), gone = M.openRoles(v.s).filter((r) => r.wf.id === wf.id), boss = v.s.personas.find((p) => p.id === "admin").person;
    if (!gone.length) return "";
    const n = v.tars.filter((r) => isOpenStep(r) && gone.some((o) => o.index === r.step)).length;
    return note("bad", `${status("Not ready", "TARs workflow is not ready")}${gone.map((o) => esc(o.step.name)).join(" and ")} ${gone.length === 1 ? "has" : "have"} no one assigned. ${plural(n, "request")} cannot move. ${v.persona.id === "admin" ? `<a href="#/admin/workflows/${wf.id}">Fill the ${gone.length === 1 ? "role" : "roles"}</a>` : `${who(v, boss)} can fix this.`}`);
  }
  function travel({ v, q }) {
    const tab = q.tab === "reports" ? "reports" : "tars", src = tab === "tars" ? v.tars : v.trs;
    const states = (v.internal ? ["Draft", "Submitted"] : []).concat("In Review", "Approved", "Rejected");
    const rows = src.filter((r) => (!q.state || r.state === q.state) && (!q.tdl || r.tdl === q.tdl));
    const nav = tabs([{ id: "tars", name: "Travel requests", n: v.tars.length, href: "#/travel" }, { id: "reports", name: "Trip reports", n: v.trs.length, href: "#/travel?tab=reports" }], tab, "Travel");
    const filters = `<div class="filters"><label>State <select data-q="state" id="f-state">${opts([["", "Any state"], ...states.map((s) => [s, `${s} (${src.filter((r) => r.state === s).length})`])], q.state)}</select></label><label>TDL <select data-q="tdl" id="f-tdl">${opts([["", "All TDLs"], ...v.tdls.map((t) => [t.id, `${t.id} ${t.name}`])], q.tdl)}</select></label></div>`;
    const body = tab === "tars" ? list("tars", "Travel requests", "travel request", rows, tarCols(v), q, "id", { dir: "desc", empty: "No travel request matches these filters." }) : list("trs", "Trip reports", "trip report", rows, trCols(v), q, "id", { dir: "desc", empty: "No trip report matches these filters." });
    return page("Travel", v.internal ? "Requests go through the Travel step, the Project Lead step, then government." : "Travel sent to government for approval.", (tab === "tars" ? travelNote(v) : "") + nav + filters + body, { fill: true });
  }
  function travelDetail({ v }, id) {
    const a = v.tars.find((x) => x.id === id), b = v.trs.find((x) => x.id === id);
    if (a) {
      const reps = v.trs.filter((x) => x.tar === id);
      return recordPage(v, "tar", a, [["Travelers", a.travelers.map((p) => who(v, p)).join(", ")], ["Leaves", date(a.depart)], ["Returns", date(a.back)], ["Estimate", money(a.estimate)]], reps.length ? `<section class="panel"><h2>Trip reports <span class="n">${reps.length}</span></h2><ul class="feed">${reps.map((r) => `<li><span>${status(r.state)}</span><span><a href="#/travel/${r.id}">${r.id} ${esc(r.title)}</a><br><span class="muted">${esc(nameOf(v, r.traveler))}, ${money(r.actual)}</span></span></li>`).join("")}</ul></section>` : "");
    }
    if (b) return recordPage(v, "tr", b, [["Traveler", who(v, b.traveler)], ["Travel request", v.tars.some((t) => t.id === b.tar) ? link(`#/travel/${b.tar}`, b.tar) : esc(b.tar)], ["Actual cost", money(b.actual)]]);
    return S.missing({ v });
  }

  /* Procurement */
  function vendorsTab(v, q, nav) {
    const loose = v.subs.filter((s) => !s.vendor).length, can = ["admin", "finance"].includes(v.persona.id);
    const match = (r) => (r.vendor ? status("Matched") : `${status("Unmatched", `Unmatched ${days(M.days(r.unmatchedSince, v.asOf))}`)}${can ? ` <button type="button" class="btn" data-act="match-ask" data-id="${r.id}">Match vendor</button>` : ""}`);
    return page("Procurement", `${v.subs.length} subcontractors: ${v.subs.length - loose} matched to a Vendor ID, ${loose} unmatched.`, nav + list("subs", "Subcontractors", "subcontractor", v.subs, [
      { k: "id", label: "ID", freeze: true, v: (r) => r.id }, { k: "name", label: "Subcontractor", v: (r) => r.name }, { k: "vendor", label: "Vendor ID", v: (r) => r.vendor || "None" },
      { k: "vname", label: "Vendor record", v: (r) => (v.vendors.find((x) => x.id === r.vendor) || {}).name || "None" }, { k: "match", label: "Match", v: (r) => (r.vendor ? "Matched" : "Unmatched"), s: (r) => (r.vendor ? 1 : 0), h: match },
      { k: "chains", label: "Chains", num: true, v: (r) => v.chains.filter((c) => c.sub === r.id).length },
    ], q, "match"), { fill: true });
  }
  function procurement({ v, q }) {
    const tab = v.internal && q.tab === "vendors" ? "vendors" : "chains";
    const nav = v.internal ? tabs([{ id: "chains", name: "ROM to RIP to PO", n: v.chains.length, href: "#/procurement" }, { id: "vendors", name: "Subcontractors", n: v.subs.length, href: "#/procurement?tab=vendors" }], tab, "Procurement") : "";
    if (tab === "vendors") return vendorsTab(v, q, nav);
    const states = v.internal ? M.CHAIN_STATES : ["RIP submitted", "RIP rejected", "RIP approved", "PO issued", "Invoiced"], stuck = v.chains.filter((c) => M.isStuck(v, c)).length;
    const rows = v.chains.filter((c) => (!q.state || c.state === q.state) && (!q.tdl || c.tdl === q.tdl) && (!q.age || (q.age === "stuck" ? M.isStuck(v, c) : !M.isTerminal(c) && M.age(v, c) >= +q.age)));
    const chip = (val, label, n, i) => `<button type="button" data-act="setq" data-k="state" data-val="${val}" id="cs-${i}" aria-pressed="${(q.state || "") === val}">${label} <span class="n">${n}</span></button>`;
    const pipe = `<div class="chips" role="group" aria-label="Filter by state">${chip("", "All", v.chains.length, "all")}${states.map((s, i) => chip(s, s, v.chains.filter((c) => c.state === s).length, i)).join("")}</div>`;
    const filters = `<div class="filters"><label>TDL <select data-q="tdl" id="f-tdl">${opts([["", "All TDLs"], ...v.tdls.map((t) => [t.id, `${t.id} ${t.name}`])], q.tdl)}</select></label><label>Time in state <select data-q="age" id="f-age">${opts([["", "Any age"], ["7", "7 days or more"], ["14", "14 days or more"], ["stuck", `Stuck, over ${v.rules.stuckDays} days`]], q.age)}</select></label></div>`;
    return page("Procurement", v.internal ? `${plural(v.chains.length, "chain")}, ${stuck} stuck past ${v.rules.stuckDays} days in one state.` : "Purchases sent to government for consent.", nav + pipe + filters + list("chains", "Procurement chains", "chain", rows, chainCols(v), q, "age", { dir: "desc", empty: "No chain matches these filters." }), { fill: true });
  }
  function chainDetail({ v }, id) {
    const r = v.chains.find((x) => x.id === id);
    if (!r) return S.missing({ v });
    const now = chainAt(r), x = held(v, "chain", r), over = M.isTerminal(r), OWN = ["TDL lead", "Reviewers", "Government consent", "Finance", "Finance"];
    const steps = (v.internal ? M.CHAIN_STATES : M.CHAIN_STATES.slice(1)).map((s) => {
      const i = M.CHAIN_STATES.indexOf(s), got = r.stages.find((g) => g.state === s), cur = i === now && !over;
      const mark = i < now || over ? "done" : !cur ? "next" : r.state === "RIP rejected" ? "bad" : x.empty ? "stop" : "now";
      return { name: cur ? r.state : s, side: OWN[i], government: i === 2, mark, current: cur, who: cur ? x.html : "", when: got && i <= now ? `${date(got.at)}${cur ? `, ${days(M.age(v, r))}` : ""}` : "" };
    });
    const review = v.internal && r.state === "RIP submitted" ? `<section class="panel trailbox"><h2>RIP review</h2>${trail(routeSteps(v, "chain", r), "RIP review steps")}</section>` : "";
    const code = v.internal ? v.codes.find((c) => c.id === r.code) : null, m = code && M.addUp(v.s, [code], "OY1"), sub = v.s.subs.find((s) => s.id === r.sub);
    const fund = code ? `<section class="panel"><h2>Funding line</h2><p>${link(`#/financial/codes/${code.id}`, `${code.id} ${code.name}`)}, option year 1</p>${facts([["Funded", money(m.funded)], ["Billed", money(m.billed)], ["Open commitments", money(m.commitments)]])}</section>` : "";
    const stages = `<section class="panel"><h2>Chain</h2><table class="simple"><thead><tr><th>State</th><th>When</th><th>By</th><th class="num">Amount</th></tr></thead><tbody>${r.stages.map((g) => `<tr><td>${esc(g.state)}</td><td>${stampText(g.at)}</td><td>${g.by ? who(v, g.by) : "Program team"}</td><td class="num">${money(g.amount)}</td></tr>`).join("")}</tbody></table></section>`;
    return recordPage(v, "chain", r, [["Amount", money(r.amount)], ["Subcontractor", `${esc(sub.name)}${v.internal ? `<br>${sub.vendor ? `<span class="muted">${sub.vendor}</span>` : status("Unmatched", "No Vendor ID")}` : ""}`], ["Time in state", over ? "Complete" : `${days(M.age(v, r))}${M.isStuck(v, r) ? `<br>${status("Stuck", `Over the ${v.rules.stuckDays} day limit`)}` : ""}`]], review + stages + fund, steps);
  }

  /* Documents */
  const docEmpty = (v, t) => (v.internal ? `No documents for ${t ? `${t.id} ${t.name}` : "this filter"} yet. Work plans, minutes, and notes belong here. ${t ? `The TDL lead, ${nameOf(v, t.lead)}, adds them.` : "The TDL lead adds them."}` : "No documents shared with you here yet. The TDL lead shares final versions with your group.");
  function documents({ v, q }) {
    const types = [...new Set(v.documents.map((d) => d.type))].sort();
    const rows = v.documents.filter((d) => (!q.type || d.type === q.type) && (!q.tdl || (q.tdl === "none" ? !d.tdl : d.tdl === q.tdl)));
    const filters = `<div class="filters"><label>Type <select data-q="type" id="f-type">${opts([["", "All types"], ...types.map((t) => [t, t])], q.type)}</select></label><label>TDL <select data-q="tdl" id="f-tdl">${opts([["", "All TDLs"], ["none", "Task order level"], ...v.tdls.map((t) => [t.id, `${t.id} ${t.name}`])], q.tdl)}</select></label></div>`;
    return page("Documents", v.internal ? "Plans, templates, minutes, and notes. Each one says who can see it." : "Final documents shared with you.", filters + list("documents", "Documents", "document", rows, docCols(v), q, "id", { empty: docEmpty(v, q.type ? null : tdl(v, q.tdl)) }), { fill: true });
  }
  function documentDetail({ v }, id) {
    const d = v.documents.find((x) => x.id === id);
    if (!d) return S.missing({ v });
    return page(d.name, d.id, `<section class="panel">${facts([["Type", esc(d.type)], ["TDL", tdlLink(v, d.tdl)], ["State", status(d.state)], ["Updated", date(d.updated)], ["Owner", who(v, d.owner)], v.internal && ["Who can see it", AUDIENCE[d.audience]]])}</section>${P.empty("There is no file behind this record. The prototype shows how documents are listed, found, and shared.")}`);
  }

  Object.assign(P, { held, recordPage, chainCols, idCol, titleCol, stateCol, withCol, dateCol, list, days });
  Object.assign(S, { tdls, tdlDetail, deliverables, deliverableDetail, filterDeliverables, travel, travelDetail, procurement, chainDetail, documents, documentDetail });
})(window);
