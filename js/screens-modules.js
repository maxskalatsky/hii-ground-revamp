// The work queue, the TDL story, and the records behind both. Lane 3. See docs/CONTRACTS-V2.md.
// One set of helpers says who holds a record and what state it is in, so the queue, the story, and the drawer cannot disagree.
(function (root) {
  "use strict";
  const M = root.GroundModel, U = root.GroundUI, G = root.Ground;
  const { esc, date, shortDate, stampText, money, plural, status, trail, who, nameOf, known, tdlLink, facts, teach, opts, dayText } = U;

  const DOT = '<span class="dot" aria-hidden="true">&middot;</span>';
  const dots = (list) => list.filter(Boolean).join(DOT);
  const atStep = (r) => r.step !== null && r.step !== undefined && !M.isTerminal(r);
  const tdlOf = (v, id) => v.tdls.find((t) => t.id === id);
  const say = (n, one, many) => `${M.word(n)} ${n === 1 ? one : many}`;
  const jump = (ctx, id) => (ctx.mode === "drawer" ? ctx.peek(id) : M.hrefOf(id));

  /* Who has a record, in words that fit the viewer. Outside views never learn who is reviewing inside the team. */
  function held(v, type, r) {
    if (M.isTerminal(r)) return { text: "", html: "" };
    if (!v.internal) {
      if (!M.isGovStep(v.s, type, r)) return { text: "Program team", html: "Program team" };
      const p = M.stepPerson(v.s, M.workflowFor(v.s, type).steps[r.step], r.tdl);
      return { id: known(v, p) ? p : null, text: known(v, p) ? nameOf(v, p) : "Program team", html: who(v, p) };
    }
    const h = M.holder(v.s, type, r);
    if (!h.person) return { text: "No one assigned", html: status("Unassigned", "No one assigned"), empty: true, h };
    return { id: h.person, text: nameOf(v, h.person), html: who(v, h.person), h };
  }
  function stepText(v, type, r) {
    if (!atStep(r)) return "";
    const st = M.workflowFor(v.s, type).steps;
    return v.internal ? `Step ${r.step + 1} of ${st.length}, ${st[r.step].name}` : st[r.step].name;
  }
  function flag(v, type, r) {
    if (type === "deliverable" && M.isLate(v, r)) return status("Late", `Late ${dayText(M.days(r.due, v.asOf))}`);
    if (type === "deliverable" && M.isSoon(v, r)) return status("Due soon", r.due === v.asOf ? "Due today" : `Due in ${dayText(M.days(v.asOf, r.due))}`);
    if (type === "chain" && M.isStuck(v, r)) return status("Stuck", `Stuck ${dayText(M.age(v, r))}`);
    return "";
  }

  /* ---------- The work queue ---------- */

  const SCOPES = [["mine", "Needs you"], ["others", "With others"], ["all", "Everything"]];
  const FEW = 60, FIRST = 12, STEP = 50;
  const ORDER = ["Scheduled", "Draft", "Rejected", "Submitted", "In Review", "ROM submitted", "RIP submitted", "RIP rejected", "RIP approved", "PO issued", "Unassigned", "Open", "In progress", "Approved", "Invoiced"];
  const PHASES = [["Not submitted", ["Scheduled", "Draft", "ROM submitted"]], ["Sent back", ["Rejected", "RIP rejected"]], ["In review", ["Submitted", "In Review", "RIP submitted"]], ["Approved, still moving", ["RIP approved", "PO issued"]], ["Open", ["Unassigned", "Open", "In progress"]], ["Finished", ["Approved", "Invoiced"]]];
  const FILTERS = ["module", "state", "tdl", "age", "flag", "find"];
  // One address per view: defaults are left out, so the same screen never has two links.
  const url = (q) => { const p = new URLSearchParams(); Object.entries(q).forEach(([k, x]) => { if (x && !(k === "scope" && x === "mine") && !(k === "by" && q.view !== "board")) p.set(k, x); }); const t = p.toString(); return `#/work${t ? `?${t}` : ""}`; };
  const pickQ = (q, keys) => Object.fromEntries(keys.filter((k) => q[k]).map((k) => [k, q[k]]));

  // Fill in what the queue leaves blank: a state for things with no workflow, and who holds outside records.
  function dress(v, w) {
    const own = w.rec ? null : M.get(v, w.id);
    const state = w.state || (w.kind === "Unassigned role" ? "Unassigned" : own && w.module === "money" ? own.status : "Open");
    const h = w.rec ? held(v, w.type, w.rec) : w.owner ? { id: w.owner, text: nameOf(v, w.owner), html: who(v, w.owner) } : { text: "", html: "" };
    const due = w.rec && w.rec.due, done = w.rec ? M.isTerminal(w.rec) : false;
    const x = { ...w, state, h, done, due, open: "" };
    if (x.dueIn === undefined && due && !done && !w.overdue && w.state === "Scheduled") x.dueIn = M.days(v.asOf, due);
    const m = /^#\/record\/(.+)$/.exec(w.href);
    x.open = m ? m[1] : M.kindOf(w.id) === "subcontractor" ? w.id : "";
    return x;
  }

  // The state filter runs after dressing, so "Open" and "Unassigned" can be picked like any other state.
  const pull = (v, f) => M.queue(v, { ...f, state: "" }).map((w) => dress(v, w)).filter((w) => !f.state || w.state === f.state);

  // One true sentence for the scope on screen. The first two come from the same code that writes Today.
  function lead(v, scope) {
    const h = M.sentence(v), total = M.queue(v, { scope }).length;
    if (scope === "mine") {
      const later = total - h.all.reduce((a, p) => a + p.n, 0);
      return { verdict: h.parts.length ? "Needs you" : "On track", parts: h.parts, lead: "Nothing needs you right now.", rest: later ? `${M.cap(say(later, "more is", "more are"))} yours with time left.` : "", restHref: "#/work?scope=mine&kind=later" };
    }
    const spare = scope === "others" ? M.queue(v, { scope }).filter((w) => w.canApprove).length : 0;
    if (scope === "others") return { verdict: h.others.length ? "Watch" : "On track", parts: h.others, tail: total === 1 ? " needs someone else." : " need someone else.", lead: "Nothing is off track with anyone else.", rest: spare ? `You are the backup on ${M.word(spare)} of these, so you can approve ${spare === 1 ? "it" : "them"}.` : h.others.length ? "None of these wait on you." : "" };
    const all = M.queue(v, { scope }), n = (f) => M.queue(v, { scope, ...f }).length, late = n({ module: "deliverable", flag: "late" }), soon = n({ module: "deliverable", flag: "soon" }), done = all.filter((w) => w.done).length;
    const parts = [late && { text: `${say(late, "deliverable is", "deliverables are")} late`, tone: "bad", href: "#/work?scope=all&module=deliverable&flag=late" }, soon && { text: `${say(soon, "is", "are")} due within two weeks`, tone: "warn", href: "#/work?scope=all&module=deliverable&flag=soon" }].filter(Boolean);
    if (!late && soon) parts[0].text = `${say(soon, "deliverable is", "deliverables are")} due within two weeks`;
    return { verdict: late ? "Watch" : "On track", parts, lead: "Nothing is late or due soon.", rest: `${plural(all.length, "record")} in all. ${all.length - done} open, ${done} finished.` };
  }

  // The list answers a different question in each scope: who is blocked, who to ask, or what is off track.
  function groups(v, q, scope, items) {
    if (q.lens === "closed") return [{ key: "closed", title: "Approved in the period", why: "The big number is days from first submission to approval.", items: items.slice().sort((a, b) => took(b.rec) - took(a.rec)) }];
    if (q.lens === "due") return [["missed", "Not on time", "Approved late, or not approved yet.", false], ["ontime", "On time", "Approved on or before the due date.", true]].map(([key, title, why, want]) => ({ key, title, why, items: items.filter((w) => onTime(w.rec) === want).sort((a, b) => slip(v, b.rec) - slip(v, a.rec)) }));
    if (scope === "mine") return M.GROUPS.map(([key, title, why]) => ({ key, title, why, items: items.filter((w) => w.group === key) }));
    if (scope === "others") {
      const map = new Map();
      items.forEach((w) => { const k = w.h.id || (w.h.empty ? "" : "team"); if (!map.has(k)) map.set(k, []); map.get(k).push(w); });
      return [...map].map(([k, list]) => ({ key: k || "nobody", person: k, items: list.slice().sort((a, b) => (b.overdue || 0) - (a.overdue || 0) || (b.age || 0) - (a.age || 0)) }))
        .sort((a, b) => (a.key === "nobody" ? -1 : b.key === "nobody" ? 1 : b.items.length - a.items.length))
        .map((g) => ({ ...g, title: g.key === "nobody" ? "No one holds these" : g.key === "team" ? "Program team" : nameOf(v, g.person), href: g.person && g.key !== "team" ? `#/person/${g.person}` : "", why: g.key === "nobody" ? "The step they sit at has no one in it, so they cannot move." : g.items[0].overdue ? `The latest is ${plural(g.items[0].overdue, "day")} past due.` : `The oldest has waited ${dayText(g.items[0].age || 0)}.` }));
    }
    const R = v.rules, old = (a, b) => (b.age || 0) - (a.age || 0);
    const rules = [
      ["late", "Late", "Past the due date and not approved.", (w) => w.overdue > 0, (a, b) => b.overdue - a.overdue],
      ["nobody", "No one holds these", "The step they sit at has no one in it, so they cannot move.", (w) => w.unowned, old],
      ["stuck", "Stuck", `More than ${R.stuckDays} days in one state.`, (w) => w.type === "chain" && M.isStuck(v, w.rec), old],
      ["soon", "Due soon", `Due within ${R.dueSoonDays} days.`, (w) => w.type === "deliverable" && M.isSoon(v, w.rec), (a, b) => (a.due < b.due ? -1 : 1)],
      ["moving", "Moving", "Someone has it and it is on track.", (w) => !w.done && w.state !== "Scheduled" && w.state !== "Draft", old],
      ["ahead", "Not submitted yet", "Scheduled or in draft.", (w) => !w.done, (a, b) => (a.due || "") < (b.due || "") ? -1 : 1],
      ["done", "Finished", "Approved or invoiced.", () => true, (a, b) => (a.rec.since < b.rec.since ? 1 : -1)],
    ];
    const out = rules.map(([key, title, why]) => ({ key, title, why, items: [] }));
    items.forEach((w) => out[rules.findIndex((r) => r[3](w))].items.push(w));
    out.forEach((g, i) => g.items.sort(rules[i][4]));
    return out;
  }
  const slip = (v, r) => M.days(r.due, r.approvedOn || v.asOf); // days past due, or before it when negative
  const took = (r) => (r.approvedOn ? M.days(r.submittedOn, r.approvedOn) : null);
  const onTime = (r) => r.state === "Approved" && r.approvedOn <= r.due;
  const lensState = (r) => (onTime(r) ? status("Pass", "On time") : status("Late", r.state === "Approved" ? "Approved late" : "Not approved yet"));

  function number(v, q, w) {
    if (q.lens === "due") { const n = slip(v, w.rec), k = Math.abs(n); return n ? { num: k, unit: `${k === 1 ? "day" : "days"} ${n > 0 ? "late" : "early"}`, tone: n > 0 ? "bad" : "" } : { num: 0, unit: "days late" }; }
    if (q.lens === "closed") { const n = took(w.rec); return { num: n, unit: n === 1 ? "day to approve" : "days to approve" }; }
    if (w.done) return { num: "", unit: shortDate(w.rec.since) };
    return U.count(w);
  }
  const box = (ctx, w) => (w.canApprove ? `<input type="checkbox" data-act="pick" data-id="${w.id}" id="pick-${w.id}" aria-label="Pick ${w.id}"${ctx.sel.has(w.id) ? " checked" : ""}>` : "");
  const askBtn = (w) => (w.canApprove ? `<button type="button" class="btn q-go" data-act="approve-ask" data-type="${w.type}" data-id="${w.id}" id="go-${w.id}">Approve</button>` : w.action ? `<button type="button" class="btn q-go" data-act="done-action" data-id="${w.id}" id="go-${w.id}">Mark done</button>` : "");
  function detail(v, q, w, scope) {
    const t = w.tdl ? tdlLink(v, w.tdl) : "", id = M.kindOf(w.id) === "workflow" || w.module === "ask" ? "" : w.id;
    if (scope === "mine") {
      const more = w.module === "money" && typeof w.amount === "number" ? `, ${money(w.amount)}` : "";
      return dots([esc(id), t, `${esc(w.detail)}${more}${w.blocks && !w.detail.includes(w.blocks) ? `, then ${esc(w.blocks.charAt(0).toLowerCase() + w.blocks.slice(1))}` : ""}`]);
    }
    const r = w.rec, tail = !r ? esc(w.kind) : q.lens === "due" ? `Due ${date(r.due)}${r.approvedOn ? `, approved ${date(r.approvedOn)}` : ""}` : w.done ? `${esc(r.state)} ${date(r.since)}` : atStep(r) ? esc(stepText(v, w.type, r)) : r.due ? `Due ${date(r.due)}` : "";
    return dots([esc(id), t, tail]);
  }
  function rowOf(ctx, w, scope) {
    const { v, q } = ctx, c = number(v, q, w), can = w.canApprove;
    const side = `<span class="q-mod">${esc(M.MODULES[w.module])}</span>${scope === "all" && !q.lens ? `<span class="q-who">${w.h.html}</span>` : ""}<span class="q-st">${q.lens === "due" ? lensState(w.rec) : status(w.state)}</span><span class="q-act">${scope === "mine" || can ? askBtn(w) : ""}</span>`;
    const o = { ...c, tone: w.unowned && scope !== "mine" ? "bad" : c.tone, key: w.key, href: w.open ? ctx.peek(w.open) : w.href, title: w.title, detail: detail(v, q, w, scope), side, pick: `<span class="q-pick">${box(ctx, w)}</span>`, attrs: ` data-module="${w.module}"` };
    const li = U.row(o);
    // A teammate request has no page of its own. It is read and closed right here.
    return w.action ? li.replace(/<a href="[^"]*">([^<]*)<\/a>/, (all, text) => `<a role="link" tabindex="0" class="plain">${text}</a>`) : li;
  }

  function moreOf(q) { return Object.fromEntries(String(q.more || "").split(".").filter(Boolean).map((x) => { const m = /^(.*)-(\d+)$/.exec(x); return m ? [m[1], +m[2]] : [x, 1]; })); }
  function listView(ctx, scope, items) {
    const { v, q } = ctx, more = moreOf(q), few = items.length <= FEW;
    return groups(v, q, scope, items).filter((g) => g.items.length).map((g) => {
      const cap = few ? g.items.length : (g.key === "done" ? 0 : FIRST) + STEP * (more[g.key] || 0), show = g.items.slice(0, cap), left = g.items.length - show.length;
      return `<section class="qg qg-${esc(g.key)}" data-group="${esc(g.key)}"><header class="qg-h"><h2>${g.href ? U.link(g.href, g.title) : esc(g.title)} <span class="n">${g.items.length}</span></h2><p>${esc(g.why)}</p></header>
        ${show.length ? `<ul>${show.map((w) => rowOf(ctx, w, scope)).join("")}</ul>` : ""}
        ${left > 0 ? `<button type="button" class="linkish q-more" data-act="work-more" data-g="${esc(g.key)}" id="more-${esc(g.key)}">Show ${left > STEP ? `${STEP} more of ${left}` : show.length ? `the last ${left}` : `all ${left}`}</button>` : ""}</section>`;
    }).join("");
  }

  /* Board: columns of plain type. By state, or by who holds it. */
  function boardView(ctx, scope, items) {
    const { v, q } = ctx, more = moreOf(q), by = q.by === "holder" ? "holder" : "state", map = new Map();
    let note = "", set = items;
    if (by === "holder") {
      set = items.filter((w) => !w.done);
      if (set.length < items.length) note = `${plural(items.length - set.length, "finished record")} left off, because nobody holds a finished record.`;
      set.forEach((w) => { const k = w.h.id || w.h.text || "No one assigned"; if (!map.has(k)) map.set(k, []); map.get(k).push(w); });
    } else {
      const states = [...new Set(items.map((w) => w.state))], wide = states.length > 6;
      if (wide) note = "Several kinds of record are on this board, so close states share a column. Pick one module to see its exact states.";
      const cols = wide ? PHASES : ORDER.filter((x) => states.includes(x)).map((x) => [x, [x]]);
      cols.forEach(([name, inIt]) => { const l = items.filter((w) => inIt.includes(w.state)); if (l.length) map.set(name, l); });
    }
    let cols = [...map];
    if (by === "holder") cols.sort((a, b) => (b[0] === "No one assigned") - (a[0] === "No one assigned") || b[1].length - a[1].length);
    const worst = (a, b) => (b.overdue || 0) - (a.overdue || 0) || (a.dueIn ?? 9999) - (b.dueIn ?? 9999) || (b.age || 0) - (a.age || 0);
    const card = (w) => { const c = number(v, q, w); return `<li class="bd${c.tone || w.unowned ? " bd-bad" : ""}" data-key="${esc(w.key)}">${w.canApprove ? box(ctx, w) : ""}<div><a href="${w.open ? ctx.peek(w.open) : w.href}">${esc(w.title)}</a><span class="bd-n">${c.num === "" ? esc(c.unit) : `<b>${esc(c.num)}</b> ${esc(c.unit)}`}</span><span class="bd-d">${dots([esc(M.MODULES[w.module]), M.kindOf(w.id) === "workflow" || w.module === "ask" ? "" : esc(w.id), w.tdl ? tdlLink(v, w.tdl) : ""])}</span>${by === "holder" || note ? `<span class="bd-d">${status(w.state)}</span>` : w.h.html ? `<span class="bd-d">${w.h.html}</span>` : ""}</div></li>`; };
    return `<div class="q-line"><span class="quiet">${esc(note)}</span></div><div class="board" tabindex="0" role="region" aria-label="Board by ${by === "holder" ? "who holds it" : "state"}">${cols.map(([name, l], i) => {
      const list = name === "Approved" || name === "Invoiced" || name === "Finished" ? l.slice().sort((a, b) => (a.rec.since < b.rec.since ? 1 : -1)) : l.slice().sort(worst), cap = 8 + STEP * (more[`c${i}`] || 0), left = list.length - cap;
      const title = by === "holder" ? (M.kindOf(name) === "person" ? who(v, name) : name === "No one assigned" ? status("Unassigned", name) : esc(name)) : esc(name);
      return `<section class="bd-c" data-col="${esc(name)}"><h2>${title} <span class="n">${l.length}</span></h2><ul>${list.slice(0, cap).map(card).join("")}</ul>${left > 0 ? `<button type="button" class="linkish" data-act="work-more" data-g="c${i}" id="more-c${i}">Show ${left > STEP ? `${STEP} more of ${left}` : `${left} more`}</button>` : ""}</section>`;
    }).join("")}</div>`;
  }

  /* Table: the same filtered items with columns. It is also what Export writes in every view. */
  function columns(ctx, scope) {
    const { v, q } = ctx, rec = (f) => (w) => (w.rec ? f(w.rec) : ""), at = (w) => (w.open ? ctx.peek(w.open) : w.href);
    const cash = (w) => (!w.rec ? w.amount : w.type === "tar" ? w.rec.estimate : w.type === "tr" ? w.rec.actual : w.rec.amount);
    const dateCol = (k, label, off) => ({ k, label, off, v: rec((r) => r[k] || ""), h: rec((r) => date(r[k])) });
    return [
      { k: "id", label: "ID", freeze: true, v: (w) => w.id, h: (w) => (w.action ? esc(w.id) : U.link(at(w), w.id)) },
      { k: "title", label: "Name", wrap: true, v: (w) => w.title }, { k: "module", label: "Module", v: (w) => M.MODULES[w.module] },
      { k: "tdl", label: "TDL", v: (w) => w.tdl || "Task order", h: (w) => tdlLink(v, w.tdl) },
      { k: "state", label: "State", v: (w) => w.state, s: (w) => ORDER.indexOf(w.state), h: (w) => status(w.state) },
      { k: "with", label: "With", off: scope === "mine", v: (w) => w.h.text, h: (w) => w.h.html },
      scope === "mine" && { k: "why", label: "Why it is here", wrap: true, v: (w) => w.detail },
      { k: "flag", label: "Flag", v: (w) => (w.overdue ? "Late" : w.type === "chain" && M.isStuck(v, w.rec) ? "Stuck" : w.type === "deliverable" && M.isSoon(v, w.rec) ? "Due soon" : ""), h: (w) => (w.rec ? flag(v, w.type, w.rec) : "") },
      { k: "age", label: "Days waiting", num: true, v: (w) => (w.done || w.state === "Scheduled" || typeof w.age !== "number" ? null : w.rec ? M.age(v, w.rec) : w.age) },
      dateCol("due", "Due"), { k: "step", label: "Step", off: true, v: rec((r) => r) && ((w) => (w.rec ? stepText(v, w.type, w.rec) : "")) },
      { k: "cdrl", label: "CDRL", off: true, v: rec((r) => r.cdrl || "") }, v.persona.id !== "external" && { k: "amount", label: "Amount", num: true, off: true, v: cash, h: (w) => money(cash(w)) },
      dateCol("submittedOn", v.internal ? "Submitted" : "Received", true), dateCol("approvedOn", "Approved", true),
      q.lens && { k: "took", label: "Days to approve", num: true, off: true, v: (w) => took(w.rec) }, q.lens && { k: "ontime", label: "On time", off: true, v: (w) => (onTime(w.rec) ? "Yes" : "No"), h: (w) => lensState(w.rec) },
      v.internal && { k: "gov", label: "Government sees it", off: true, v: rec((r) => (r.govSince ? "Yes" : "No")) },
    ].filter(Boolean);
  }
  const tableView = (ctx, scope, items, can) => U.table({ id: "work", name: `Work ${SCOPES.find((x) => x[0] === scope)[1].toLowerCase()}`, noun: "record", rows: items, cols: columns(ctx, scope), q: ctx.q, rowId: (w) => w.id, select: can.length ? { can: (w) => w.canApprove, set: ctx.sel } : null, show: { closed: ["took", "approvedOn"], due: ["ontime", "due", "approvedOn"] }[ctx.q.lens], empty: "Nothing matches these filters." });

  function savedViews(ctx) {
    const all = U.store.get("views", {})[ctx.v.persona.id], list = goodViews(all);
    return `<details class="menu" id="views"><summary class="btn">Saved views${list.length ? ` <span class="n">${list.length}</span>` : ""}</summary><div class="pop">${list.length ? `<ul class="views">${list.map((x, i) => `<li><a href="${esc(url(Object.fromEntries(new URLSearchParams(x.query))))}" data-act="work-view-open" data-i="${i}">${esc(x.name)}</a><button type="button" class="linkish" data-act="work-view-drop" data-i="${i}" id="drop-view-${i}" aria-label="Delete the view ${esc(x.name)}">Delete</button></li>`).join("")}</ul>` : "<p>A view keeps the scope, filters, sort, and columns you have now. Name it and it stays here.</p>"}
      <form data-act="work-view-save"><label>Name this view <input name="name" required maxlength="40" id="view-name" autocomplete="off"></label><button class="btn primary">Save view</button></form><p class="muted">Saved in this browser only.</p></div></details>`;
  }

  const LENS = { closed: ["cycle", (v) => `Approved in the last ${v.rules.trailingDays} days, which is what cycle time counts.`], due: ["ontime", (v) => `Due in the last ${v.rules.trailingDays} days, which is what the on time rate counts.`] };
  function showing(ctx, scope, n) {
    const { v, q } = ctx, bits = [];
    if (q.kind) { const p = M.sentence(v); const hit = (scope === "mine" ? p.all : p.others).find((x) => x.key === q.kind); bits.push(hit ? `${M.cap(hit.text)}.` : q.kind === "later" && n ? `${M.cap(say(n, "record is", "records are"))} yours with time left.` : "Nothing of this kind is left."); }
    if (LENS[q.lens]) { const m = M.metrics(v).find((x) => x.id === LENS[q.lens][0]); bits.push(`${LENS[q.lens][1](v)} <button type="button" class="linkish" data-act="metric" data-id="${m.id}">${esc(m.name.replace(/-/g, " "))}, ${esc(m.display)}</button>`); }
    const on = FILTERS.filter((k) => q[k]).length;
    if (!bits.length && !on) return "";
    return `<p class="q-only" id="q-only">${bits.length ? `<b>${bits.join(" ")}</b> ` : ""}<a href="${url({ scope: q.scope, view: q.view, by: q.by })}" id="q-clear">${bits.length ? "Show everything here" : `Clear ${on === 1 ? "the filter" : `${on} filters`}`}</a></p>`;
  }

  function bulkBar(ctx, items) {
    const picks = items.filter((w) => w.canApprove && ctx.sel.has(w.id));
    if (!picks.length) return "";
    const sets = new Map();
    picks.forEach((w) => { const k = `${w.type}|${w.rec.state}|${w.rec.step}`; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(w); });
    const name = (l) => `${plural(l.length, M.LABEL[l[0].type].toLowerCase(), M.MODULES[l[0].type].toLowerCase())} at ${M.workflowFor(ctx.v.s, l[0].type).steps[l[0].rec.step].name}`;
    const one = sets.size === 1, ids = picks.map((w) => w.id).join(",");
    return `<div class="q-bulk" role="region" aria-label="Picked records"><p>${one ? `<b>${esc(name(picks))}</b>` : `<b>Pick records of one kind at one step.</b> Keep only ${[...sets.values()].map((l) => `<button type="button" class="linkish" data-act="work-keep" data-ids="${l.map((w) => w.id).join(",")}">${esc(name(l))}</button>`).join(" or ")}.`}</p><button type="button" class="btn primary" id="bulk" data-act="approve-ask" data-type="${picks[0].type}" data-ids="${ids}"${one ? "" : " disabled"}>Approve ${picks.length}</button><button type="button" class="btn" data-act="work-keep" data-ids="" id="unpick">Clear picks</button></div>`;
  }

  const EMPTY = {
    mine: ["Nothing is waiting on you.", "Records land here when someone sends you one to review, sends one back, or gives you one to submit.", "Good looks like this: an empty list, and nothing older than two weeks when it fills up."],
    others: ["Nothing is off track with other people.", "Late, stuck, and unowned records held by someone else show up here so you know who to ask.", "Good looks like this."],
    all: ["No records here yet.", "TDL leads add deliverables, travel, and purchases. Finance adds invoices.", "Each one shows who holds it and for how long."],
  };
  G.screens.work = (ctx) => {
    const { v, q } = ctx, scope = SCOPES.some((x) => x[0] === q.scope) ? q.scope : "mine", view = ["board", "table"].includes(q.view) ? q.view : "list";
    const f = { ...pickQ(q, [...FILTERS, "kind", "lens"]), scope }, items = pull(v, f), base = pull(v, { scope });
    const can = items.filter((w) => w.canApprove), ids = new Set(can.map((w) => w.id));
    [...ctx.sel].forEach((id) => { if (!ids.has(id)) ctx.sel.delete(id); });
    const s = lead(v, scope), keep = pickQ(q, [...FILTERS, "view", "by"]);
    const hero = `<section class="hero q-hero"><div><p class="verdict">${status(s.verdict)}${U.fresh("live", v.asOf)}</p><h1 class="say" tabindex="-1">${s.parts.length ? U.clauses(s.parts, s.tail) : esc(s.lead)}</h1>${s.rest ? `<p class="say-2">${s.restHref ? U.link(s.restHref, s.rest) : esc(s.rest)}</p>` : ""}</div></section>`;
    const tab = U.seg(SCOPES.map(([id, name]) => ({ id, name, n: pull(v, { ...pickQ(q, FILTERS), scope: id }).length, href: url({ scope: id, ...keep }) })), scope, "Whose work");
    const views = U.seg([["list", "List"], ["board", "Board"], ["table", "Table"]].map(([id, name]) => ({ id, name, href: url({ ...q, scope, view: id === "list" ? "" : id, open: "", more: "", page: "", sort: "", dir: "" }) })), view, "Show as");
    const have = (key) => { const m = new Map(); base.forEach((w) => m.set(w[key], (m.get(w[key]) || 0) + 1)); return m; };
    const mods = have("module"), states = have("state"), sel = (k, any, list, label) => `<select data-q="${k}" id="f-${k}" aria-label="${label}"${q[k] ? ' class="is-on"' : ""}>${opts([["", any], ...(q[k] && !list.some((x) => String(x[0]) === q[k]) ? [[q[k], q[k]]] : []), ...list], q[k])}</select>`;
    const filters = `<div class="filters q-f" role="search" aria-label="Filter the queue"><input type="search" data-q="find" id="f-find" value="${esc(q.find || "")}" placeholder="CDRL, ID, or name" aria-label="Find by CDRL, ID, or name" autocomplete="off">
      ${sel("module", "Any module", Object.keys(M.MODULES).filter((k) => mods.has(k)).map((k) => [k, `${M.MODULES[k]} (${mods.get(k)})`]), "Module")}${sel("state", "Any state", ORDER.filter((k) => states.has(k)).map((k) => [k, `${k} (${states.get(k)})`]), "State")}
      ${sel("tdl", v.tdls.length > 1 ? "Any TDL" : "Your TDL", v.tdls.map((t) => [t.id, `${t.id} ${t.name}`]), "TDL")}${sel("age", "Any age", [["7", "7 days or more"], ["14", "14 days or more"], ["30", "30 days or more"]], "Age")}${sel("flag", "Any due date", [["late", "Late"], ["soon", `Due within ${v.rules.dueSoonDays} days`]], "Late or due soon")}</div>`;
    const table = tableView(ctx, scope, items, can); // drawn or not, this is what Export writes
    const all = can.length ? `<label class="q-all"><input type="checkbox" data-act="pick-all" id="pick-all"${can.every((w) => ctx.sel.has(w.id)) ? " checked" : ""}> Pick all ${can.length} you can approve</label>` : "";
    const by = view === "board" ? U.seg([["state", "By state"], ["holder", "By who holds it"]].map(([id, name]) => ({ id, name, href: url({ ...q, scope, by: id === "state" ? "" : id, open: "", more: "" }) })), q.by === "holder" ? "holder" : "state", "Board columns") : "";
    const filtered = !!(q.kind || LENS[q.lens] || FILTERS.some((k) => q[k]));
    const body = view === "table" ? table : !items.length ? (filtered ? `<div class="q-none"><p><b>Nothing matches.</b> ${base.length ? `There ${base.length === 1 ? "is one record" : `are ${base.length} records`} here without the filters.` : ""}</p></div>` : teach({ what: EMPTY[scope][0], who: EMPTY[scope][1], good: EMPTY[scope][2] })) : view === "board" ? boardView(ctx, scope, items) : listView(ctx, scope, items);
    const html = `<div class="q">${hero}
      <div class="q-bar">${tab}<span class="q-gap"></span>${views}${savedViews(ctx)}</div>${filters}${showing(ctx, scope, items.length)}
      ${view === "table" ? "" : `<div class="q-line">${all}<span class="count" role="status">${plural(items.length, "record")}</span>${by}<span class="q-keys" aria-hidden="true"><kbd>J</kbd> <kbd>K</kbd> move <kbd>Enter</kbd> open${can.length ? " <kbd>X</kbd> pick <kbd>A</kbd> approve" : ""} <kbd>Esc</kbd> close</span>${items.length ? '<button type="button" class="linkish" data-act="export" data-table="work" id="q-export">Export this view</button>' : ""}</div>`}
      <div id="queue" data-view="${view}">${body}</div>${bulkBar(ctx, items)}</div>`;
    return { title: `Work, ${SCOPES.find((x) => x[0] === scope)[1].toLowerCase()}`, html };
  };

  G.on("work-more", (el, e, api) => { const m = moreOf(api.ctx().q); m[el.dataset.g] = (m[el.dataset.g] || 0) + 1; api.setQ({ more: Object.entries(m).map(([k, n]) => `${k}-${n}`).join(".") }, true); });
  G.on("work-keep", (el, e, api) => { api.sel.clear(); el.dataset.ids.split(",").filter(Boolean).forEach((id) => api.sel.add(id)); api.draw(); });
  // Saved views come from browser storage, so anything malformed is dropped.
  function goodViews(l) { return Array.isArray(l) ? l.filter((x) => x && typeof x.name === "string" && typeof x.query === "string") : []; }
  const viewsOf = (api) => { const all = api.store.get("views", {}), p = api.ctx().v.persona.id; return { all, p, list: goodViews(all[p]) }; };
  G.on("work-view-open", (el, e, api) => { const x = viewsOf(api).list[+el.dataset.i], cols = api.store.get("columns", {}); if (x && Array.isArray(x.columns)) cols.work = x.columns; else delete cols.work; api.store.set("columns", cols); });
  G.on("work-view-drop", (el, e, api) => { const { all, p, list } = viewsOf(api); const [gone] = list.splice(+el.dataset.i, 1); all[p] = list; api.store.set("views", all); api.draw(); api.toast(`Deleted the view ${gone.name}.`); });
  G.submit("work-view-save", (f, d, api) => {
    const { all, p, list } = viewsOf(api), name = d.name.trim(); if (!name) return;
    const { open, page, more, ...q } = api.ctx().q, cols = api.store.get("columns", {}).work;
    const x = { name, query: new URLSearchParams(q).toString(), columns: cols }, i = list.findIndex((y) => y.name === name);
    if (i < 0) list.push(x); else list[i] = x;
    all[p] = list; api.store.set("views", all); f.closest("details").open = false; api.draw(); api.toast(`Saved the view ${name}.`);
  });

  /* Keyboard. Real focus moves, so a screen reader follows along. */
  let cur = null;
  const items = () => [...document.querySelectorAll("#queue [data-key], #t-work tbody tr[data-id]")];
  const keyOf = (el) => el.dataset.key || el.dataset.id, linkOf = (el) => el.querySelector(".row-m > a, .bd a, td a") || el.querySelector("a");
  const itemOf = (el) => el && el.closest && el.closest("#queue [data-key], #t-work tbody tr[data-id]");
  const openOf = (el) => { const a = linkOf(el), m = a && /[?&]open=([^&]+)/.exec(a.getAttribute("href") || ""); return m ? m[1] : ""; };
  document.addEventListener("focusin", (e) => { if (e.target.closest("#dlg, #drawer, #palette")) return; const el = itemOf(e.target); cur = el ? { key: keyOf(el), i: items().indexOf(el) } : e.target.closest(".q-bulk") ? { key: "", i: 0 } : null; });
  G.keys((e, ctx, api) => {
    if (ctx.path[0] !== "work" || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return false;
    const t = e.target, k = e.key.length === 1 ? e.key.toLowerCase() : e.key, arrow = k === "ArrowDown" || k === "ArrowUp";
    if (t.matches && t.matches("input:not([type=checkbox]), select, textarea, [contenteditable]")) return false;
    if (!["j", "k", "x", "a", "Enter"].includes(k) && !arrow) return false;
    const inDrawer = t.closest && t.closest("#drawer"), all = items(); if (!all.length) return false;
    if (arrow && (inDrawer || (t.closest && t.closest("nav, .scroll:not(:has(#t-work)), .menu")))) return false;
    const now = ctx.q.open ? all.findIndex((el) => openOf(el) === ctx.q.open) : itemOf(t) ? all.indexOf(itemOf(t)) : cur ? all.findIndex((el) => keyOf(el) === cur.key) : -1, el = all[now];
    if (k === "Enter") { if (!el || inDrawer || !t.matches("input[type=checkbox]")) return false; e.preventDefault(); linkOf(el).click(); return true; }
    if (k === "x") { const b = el && el.querySelector('[data-act="pick"]'); if (!b) return false; e.preventDefault(); b.click(); return true; }
    if (k === "a") {
      const bulk = document.getElementById("bulk"), go = el && el.querySelector('[data-act="pick"]');
      if (bulk) { if (bulk.disabled) api.toast("Pick records of one kind at one step."); else bulk.click(); } else if (go) api.askApprove(M.kindOf(go.dataset.id), [go.dataset.id]); else if (el) api.toast("This one is not waiting on your approval."); else return false;
      e.preventDefault(); return true;
    }
    const by = k === "j" || k === "ArrowDown" ? 1 : -1;
    let i = now < 0 ? 0 : now + by;
    if (ctx.q.open) while (all[i] && !openOf(all[i])) i += by; // skip rows that have no drawer
    e.preventDefault();
    if (!all[i]) return true;
    if (ctx.q.open) { api.setQ({ open: openOf(all[i]) }, true); const x = items()[i]; if (x) x.scrollIntoView({ block: "nearest" }); } else { linkOf(all[i]).focus({ preventScroll: true }); all[i].scrollIntoView({ block: "nearest" }); }
    return true;
  });
  G.after((main, ctx) => {
    if (ctx.path[0] !== "work") { cur = null; return; }
    if (ctx.q.open) main.querySelectorAll("#t-work tr[data-id]").forEach((tr) => tr.classList.toggle("on", openOf(tr) === ctx.q.open));
    // A redraw drops focus. Put it back on the same row, or the one that took its place.
    if (cur && !ctx.q.open && (!document.activeElement || document.activeElement === document.body)) { const all = items(), el = all.find((x) => keyOf(x) === cur.key) || all[Math.min(cur.i, all.length - 1)]; if (el) linkOf(el).focus({ preventScroll: true }); }
  });

  // What the command palette can do with work.
  G.command((ctx) => {
    const { v } = ctx, go = (id, label, hint, href) => ({ id: `work-${id}`, label, hint, run: (api) => api.go(href) });
    return [go("mine", "Show what needs you", "Work", "#/work"), go("others", "Show what is with others", "Work", "#/work?scope=others"), go("late", "Show late deliverables", "Work", "#/work?scope=all&module=deliverable&flag=late"), go("board", "Show open work by who holds it", "Work, board", "#/work?scope=all&view=board&by=holder"), go("table", "Show everything as a table", "Work, table", "#/work?scope=all&view=table")]
      .concat(M.queue(v, { scope: "mine" }).filter((w) => w.canApprove).map((w) => ({ id: `approve-${w.id}`, label: `Approve ${w.id}`, hint: w.title, run: (api) => api.askApprove(w.type, [w.id]) })));
  });

  /* ---------- Records ---------- */

  // The path one record takes. Outside views get two stops: the team, then government.
  function routeSteps(v, type, r) {
    const wf = M.workflowFor(v.s, type), back = r.state === "Rejected", rej = r.rejections[r.rejections.length - 1], has = `Has it, ${dayText(M.age(v, r))}`;
    if (!v.internal) {
      const st = wf.steps[wf.steps.length - 1], p = M.stepPerson(v.s, st, r.tdl), base = { name: st.name, side: "Government", government: true };
      const out = [{ name: "Program team review", side: "Internal", mark: "done", when: `Sent ${date(r.submittedOn)}` }];
      if (r.state === "Approved") out.push({ ...base, mark: "done", who: who(v, p), when: date(r.approvedOn) });
      else if (back) out.push({ ...base, mark: "bad", who: who(v, rej.by), when: `Rejected ${date(rej.at)}` }, { name: "Fix and resubmit", side: "Internal", mark: "now", current: true, who: "Program team" });
      else out.push({ ...base, mark: "now", current: true, who: who(v, p), when: has });
      return out;
    }
    const isSub = r.audit.map((a) => /ubmitted$/.test(a.action)), from = Math.max(0, isSub.lastIndexOf(true)), round = r.audit.slice(from), begin = r.state === "Scheduled" || r.state === "Draft";
    const starter = type === "tr" ? r.traveler : type === "invoice" ? (r.audit[0] || {}).actor : tdlOf(v, r.tdl).lead;
    const out = [{ name: begin ? "Prepare and submit" : back ? "Fix and resubmit" : "Submitted", side: "Internal", mark: begin || back ? "now" : "done", current: begin || back, who: who(v, starter), when: begin ? (r.due ? `Due ${date(r.due)}` : `In draft, ${dayText(M.age(v, r))}`) : back ? has : date((round[0] || { at: r.submittedOn }).at) }];
    wf.steps.forEach((st, i) => {
      const p = M.stepPerson(v.s, st, r.tdl), done = !begin && round.find((a) => a.action === `Approved at ${st.name}`), skip = round.find((a) => a.action.startsWith(`Skipped ${st.name}`));
      const base = { name: st.name, side: st.type === "government" ? "Government" : "Internal", government: st.type === "government" }, whoNow = p ? who(v, p) : status("Unassigned", "No one assigned");
      if (back && rej && rej.step === st.name) out.push({ ...base, mark: "bad", who: who(v, rej.by), when: `Rejected ${date(rej.at)}` });
      else if (done) out.push({ ...base, mark: "done", who: who(v, done.actor), when: date(done.at) });
      else if (skip) out.push({ ...base, mark: "done", who: "Skipped", when: "Not required" });
      else if (r.step === i) out.push({ ...base, mark: p ? "now" : "stop", current: true, who: whoNow, when: p ? has : `Waiting ${dayText(M.age(v, r))}` });
      else out.push({ ...base, mark: "next", who: whoNow });
    });
    return out;
  }
  const chainAt = (r) => (r.state === "RIP rejected" ? 1 : M.CHAIN_STATES.indexOf(r.state));
  function chainSteps(v, r) {
    const now = chainAt(r), x = held(v, "chain", r), over = M.isTerminal(r), OWN = ["TDL lead", "Reviewers", "Government", "Finance", "Finance"];
    return (v.internal ? M.CHAIN_STATES : M.CHAIN_STATES.slice(1)).map((s) => {
      const i = M.CHAIN_STATES.indexOf(s), got = r.stages.find((g) => g.state === s), here = i === now && !over;
      const mark = i < now || over ? "done" : !here ? "next" : r.state === "RIP rejected" ? "bad" : x.empty ? "stop" : "now";
      return { name: here ? r.state : s, side: v.internal ? OWN[i] : i === 2 ? "Government" : "Program team", government: i === 2, mark, current: here, who: here ? (x.empty ? x.html : `Now with ${v.internal || x.id ? x.html : "the program team"}`) : "", when: got && i <= now ? `${date(got.at)}${here ? `, ${dayText(M.age(v, r))}` : ""}` : "" };
    });
  }

  const NEXT = { "ROM submitted": "Submit the RIP", "RIP approved": "Issue the PO", "PO issued": "Record the invoice" };
  // One clear thing to do, or exactly why there is nothing to do and who can.
  function action(v, type, r) {
    const at = `data-type="${type}" data-id="${r.id}"`, box = (t, btns, tone) => `<section class="act${tone ? ` act-${tone}` : ""}" aria-label="What to do">${t}${btns ? `<div class="btns">${btns}</div>` : ""}</section>`;
    const rej = r.rejections[r.rejections.length - 1], back = (r.state === "Rejected" || (rej && r.state === "ROM submitted") || r.state === "RIP rejected") && rej, why = back ? `<blockquote><p>${esc(rej.reason)}</p><footer>${esc(known(v, rej.by) ? nameOf(v, rej.by) : "The program team")} sent it back at ${esc(rej.step)}, ${date(rej.at)}</footer></blockquote>` : "";
    if (M.isTerminal(r)) return box(`<p>${status("Approved", type === "chain" ? "Finished" : `Approved ${date(r.approvedOn)}`)}</p><p>${type === "chain" ? "The invoice is recorded. Nothing is left to do." : "Nothing is left to do."}</p>`, "", "quiet");
    const wf = M.workflowFor(v.s, type), st = atStep(r) ? wf.steps[r.step] : null, me = v.person.id, h = held(v, type, r);
    if (M.canReview(v.s, type, r, me)) {
      const mine = M.stepPerson(v.s, st, r.tdl) === me;
      return box(`<p><b>${mine ? `${esc(st.name)} is with you.` : `${esc(st.name)} is with ${h.text}. You are the backup, so you can act too.`}</b> Approve it, or send it back with a reason.${st.signature ? " Approving asks for your signature." : ""}</p>`, `<button type="button" class="btn primary" data-act="approve-ask" ${at}>Approve</button><button type="button" class="btn danger" data-act="reject-ask" ${at}>Reject</button>`);
    }
    if (v.internal && h.id === me) {
      if (type === "chain") return box(`${why}<p><b>This is with you.</b> ${{ "ROM submitted": "Send the purchase request to reviewers when the estimate holds.", "RIP approved": "Government consented, so the order can go out.", "PO issued": "Record the invoice when it arrives." }[r.state]}</p>`, `<button type="button" class="btn primary" data-act="advance" ${at}>${NEXT[r.state]}</button>`);
      if (type === "invoice") return box(`${why}<p><b>This is with you.</b> This prototype has no step to send an invoice in again.</p>`);
      const first = wf.steps[0], again = r.state === "Rejected";
      return box(`${why}<p><b>This is with you.</b> ${again ? "Fix what the reviewer asked for, then send it in again." : "Submit it when it is ready."}</p>${first.assignee || !first.required ? "" : `<p class="warn-text">${esc(first.name)} has no one in it, so this will wait there.</p>`}`, `<button type="button" class="btn primary" data-act="submit" ${at}>${again ? "Resubmit" : "Submit"}</button>`);
    }
    if (h.empty) {
      const n = v[M.TYPES[type]].filter((x) => x.step === r.step && atStep(x)).length;
      return box(`<p>${status("Unassigned", "No one can move this")}</p><p>${esc(h.h.role)} has no one in it, which holds up ${plural(n, "record")}. ${v.persona.id === "admin" ? "You can fill it." : `${who(v, v.s.personas.find((p) => p.id === "admin").person)} can fill it.`}</p>`, v.persona.id === "admin" && h.h.wf ? `<a class="btn primary" href="${M.hrefOf(h.h.wf.id)}">Fill the role</a>` : "");
    }
    if (!v.internal) return box(`${why}<p><b>${h.id ? `Waiting on ${h.html}.` : "With the program team."}</b> ${h.id ? "You can read it. Only the government approver can act on it." : back ? "It comes back to government when they send it in again." : "Nothing is needed from government right now."}</p>`, "", "quiet");
    const spare = st && st.type === "internal" && !st.pinned && st.backup && st.backup !== h.id ? ` or ${who(v, st.backup)}, the backup,` : "";
    const verb = st ? "approve it or send it back" : type === "chain" ? { "ROM submitted": "submit the RIP", "RIP approved": "issue the PO", "PO issued": "record the invoice" }[r.state] : type === "invoice" ? "correct it" : r.state === "Rejected" ? "fix it and send it in again" : "submit it";
    return box(`${why}<p><b>Waiting on ${h.html}${st ? ` at ${esc(st.name)}` : ""}.</b> You can read this. Only they${spare} can ${verb}.</p>`, "", "quiet");
  }

  const actor = (v, id) => esc(id && known(v, id) ? nameOf(v, id) : "The program team");
  function history(v, r) {
    // The newest reason already sits in the action area while the record is sent back, so only older ones repeat here.
    const old = r.rejections.slice(0, ["Rejected", "RIP rejected", "ROM submitted"].includes(r.state) ? -1 : undefined);
    const rej = old.length ? `<section class="rj"><h2>Sent back before <span class="n">${old.length}</span></h2><ul class="hist">${old.reverse().map((x) => `<li><span class="h-at">${date(x.at)}</span><span class="h-m"><b>${esc(x.reason)}</b><span>${actor(v, x.by)} at ${esc(x.step)}${x.version ? `, version ${esc(x.version)}` : ""}</span></span></li>`).join("")}</ul></section>` : "";
    const ver = r.versions ? `<section class="vs"><h2>Versions <span class="n">${r.versions.length}</span></h2>${r.versions.length ? `<ul class="hist">${r.versions.slice().reverse().map((x) => `<li><span class="h-at">${date(x.at)}</span><span class="h-m"><b>Version ${esc(x.v)}${x.kind === "draft" ? ", draft" : ""}</b><span>${actor(v, x.by)}</span></span>${v.internal ? `<span class="h-s">${x.gov ? "Government sees it" : "Team only"}</span>` : ""}</li>`).join("")}</ul>` : teach({ what: "No version saved yet.", who: "The first one appears when the lead saves a draft or submits." })}</section>` : "";
    const log = `<section id="audit"><h2>History <span class="n">${r.audit.length}</span></h2>${r.audit.length ? `<ul class="hist">${r.audit.slice().reverse().map((a) => `<li><time class="h-at">${date(a.at)}<br>${esc(a.at.slice(11, 16))}</time><span class="h-m"><span><b>${actor(v, a.actor)}</b> ${esc(M.verb(a.action))}</span>${a.note ? `<span class="h-note">${esc(a.note)}</span>` : ""}<span>${a.before === a.after ? `Stayed ${esc(a.after)}` : `${esc(a.before)} <span aria-hidden="true">&rarr;</span><span class="sr">became</span> ${esc(a.after)}`}</span></span>${v.internal ? `<span class="h-s">${a.gov ? "Government sees this" : ""}</span>` : ""}</li>`).join("")}</ul>` : teach({ what: "Nothing has happened to this record yet.", who: "Every save, submission, approval, and rejection lands here with a name and a time." })}</section>`;
    return `${rej}${log}${ver}`;
  }
  function govSees(v, type, r) {
    if (!r.govSince) return `${status("Draft", "Not visible")}<small>It has not reached a government step.</small>`;
    const inside = !M.isGovStep(v.s, type, r) && !M.isTerminal(r) && !["RIP approved", "PO issued"].includes(r.state);
    return `${status("Visible")}<small>Sent ${date(r.govSince)}.${inside ? " They see the last version sent, not the rework." : ""}</small>`;
  }
  function record(ctx, type, r, o) {
    const { v } = ctx, t = r.tdl && tdlOf(v, r.tdl), h = held(v, type, r);
    const top = `<header class="rec-h"><h1>${esc(r.title)}</h1><p class="rec-id">${dots([`<b>${r.id}</b>`, esc(M.LABEL[type]), t ? `<a href="${M.hrefOf(t.id)}">${t.id} ${esc(t.name)}</a>` : "Task order"])}</p><p class="rec-st">${status(r.state)}${flag(v, type, r)}<span class="muted">${esc(stepText(v, type, r))}</span>${U.fresh("live", v.asOf)}</p></header>`;
    const side = `<section class="r-facts" aria-label="Facts">${facts([...o.facts, !M.isTerminal(r) && ["With", h.html], v.internal && ["Government view", govSees(v, type, r)]])}</section>`;
    return { title: `${r.id} ${r.title}`, html: `<div class="wr wr-${ctx.mode}">${top}<div class="r-path">${trail(o.steps || routeSteps(v, type, r))}${o.path || ""}</div>${action(v, type, r)}<div class="r-body"><div class="r-main">${o.extra || ""}${ctx.mode === "drawer" ? side : ""}${history(v, r)}</div>${ctx.mode === "drawer" ? "" : side}</div></div>` };
  }

  G.records.deliverable = (ctx, id) => {
    const { v } = ctx, r = M.get(v, id), asks = v.requests.filter((x) => x.record === id);
    const answer = (a) => (a.state === "Answered" ? `<p>${status("Answered")} ${esc(a.answer)}</p>` : a.person === v.person.id ? `<form data-act="respond" data-id="${a.id}"><label>Your answer <textarea name="text" rows="3" required maxlength="500" id="resp-${a.id}"></textarea></label><button class="btn primary">Send answer</button></form>` : `<p>${status("Open", `Waiting on ${nameOf(v, a.person)}, ${dayText(M.days(a.since, v.asOf))}`)}</p>`);
    const qa = asks.length ? `<section class="r-qa"><h2>Stakeholder questions <span class="n">${asks.length}</span></h2>${asks.map((a) => `<div class="qa"><p class="qa-q">${esc(a.question)}</p><p class="quiet">${actor(v, a.askedBy)} asked on ${date(a.since)}</p>${answer(a)}</div>`).join("")}</section>` : "";
    return record(ctx, "deliverable", r, { extra: qa, facts: [["Due", date(r.due)], ["CDRL", esc(r.cdrl)], ["TDL lead", who(v, tdlOf(v, r.tdl).lead)], r.submittedOn && [v.internal ? "First submitted" : "Received", date(r.submittedOn)], r.approvedOn && ["Approved", date(r.approvedOn)]] });
  };
  G.records.tar = (ctx, id) => {
    const { v } = ctx, r = M.get(v, id), reps = v.trs.filter((x) => x.tar === id), back = r.back < v.asOf, gone = r.depart <= v.asOf;
    const extra = `<section class="r-link"><h2>Trip reports from this trip <span class="n">${reps.length}</span></h2>${reps.length ? `<ul class="lns">${reps.map((x) => `<li class="ln"><span class="ln-m"><a href="${jump(ctx, x.id)}">${esc(x.title)}</a><span>${dots([x.id, esc(nameOf(v, x.traveler))])}</span></span><span class="ln-s">${status(x.state)}</span></li>`).join("")}</ul>` : teach({ what: back ? "No trip report to show." : gone ? "The trip is not over yet." : "The trip has not started yet.", who: "Each traveler files a trip report after getting back.", good: "Good is one report per traveler, tied to this request." })}</section>`;
    return record(ctx, "tar", r, { extra, facts: [["Travelers", r.travelers.map((p) => who(v, p)).join(", ")], ["Going to", esc(r.place)], ["Dates", `${shortDate(r.depart)} to ${date(r.back)}`], ["Estimate", money(r.estimate)]] });
  };
  G.records.tr = (ctx, id) => {
    const { v } = ctx, r = M.get(v, id), t = v.tars.find((x) => x.id === r.tar);
    const extra = t ? `<section class="r-link"><h2>The request behind it</h2><ul class="lns"><li class="ln"><span class="ln-m"><a href="${jump(ctx, t.id)}">${esc(t.title)}</a><span>${dots([t.id, `${shortDate(t.depart)} to ${date(t.back)}`, `Estimated at ${money(t.estimate)}`])}</span></span><span class="ln-s">${status(t.state)}</span></li></ul></section>` : "";
    return record(ctx, "tr", r, { extra, facts: [["Traveler", who(v, r.traveler)], ["Actual cost", money(r.actual)], ["Travel request", t ? U.link(jump(ctx, t.id), t.id) : esc(r.tar)]] });
  };
  G.records.chain = (ctx, id) => {
    const { v } = ctx, r = M.get(v, id), sub = v.subs.find((x) => x.id === r.sub), code = v.internal ? v.codes.find((c) => c.id === r.code) : null, m = code && M.addUp(v.s, [code], "OY1");
    const path = r.state === "RIP submitted" && v.internal ? `<h2 class="r-sub">RIP review</h2>${trail(routeSteps(v, "chain", r), "RIP review steps")}` : "";
    const stages = `<section class="r-link"><h2>Price at each step</h2><ul class="lns">${r.stages.map((g) => `<li class="ln"><span class="ln-m"><b>${esc(g.state)}</b><span>${dots([g.at.length > 10 ? stampText(g.at) : date(g.at), g.by ? who(v, g.by) : "Program team"])}</span></span><span class="ln-s">${money(g.amount)}</span></li>`).join("")}</ul></section>`;
    const fund = code ? `<section class="r-link"><h2>Funding line</h2><p class="r-code"><a href="${jump(ctx, code.id)}">${code.id} ${esc(code.name)}</a> <span class="muted">Option year 1</span> ${U.fresh("snapshot", v.program.ledgerAsOf)}</p>${facts([["Funded", money(m.funded)], ["Billed", money(m.billed)], ["Open commitments", money(m.commitments)]])}</section>` : "";
    return record(ctx, "chain", r, { steps: chainSteps(v, r), path, extra: stages + fund, facts: [["Amount", money(r.amount)], ["Subcontractor", `${U.link(jump(ctx, sub.id), sub.name)}${v.internal ? (sub.vendor ? `<small>${sub.vendor}</small>` : `<small>${status("Unmatched", "No Vendor ID")}</small>`) : ""}`], ["Time in this state", M.isTerminal(r) ? "Finished" : M.age(v, r) ? dayText(M.age(v, r)) : "Since today"]] });
  };
  G.records.invoice = (ctx, id) => {
    const { v } = ctx, r = M.get(v, id);
    return record(ctx, "invoice", r, { facts: [["Amount", money(r.amount)], ["Contract year", esc(v.s.periods.find((p) => p.id === r.period).name)], r.submittedOn && [v.internal ? "Submitted" : "Received", date(r.submittedOn)], r.approvedOn && ["Approved", date(r.approvedOn)]] });
  };

  /* ---------- The TDL story, one scroll ---------- */

  // A compact line: name, what matters about it, state. Used where a row with a big number would shout.
  const line = (ctx, id, title, bits, side) => `<li class="ln" data-key="${id}"><span class="ln-m"><a href="${ctx.peek(id)}">${esc(title)}</a><span>${dots([id, ...bits])}</span></span><span class="ln-s">${side}</span></li>`;
  const lines = (l) => (l.length ? `<ul class="lns">${l.join("")}</ul>` : "");
  const fold = (id, n, what, body) => (n ? `<details class="fold" data-keep="${id}"><summary>${what}</summary>${body}</details>` : "");
  const pin = (list) => (list.length ? `<ul class="pin">${list.join("")}</ul>` : "");
  const inWork = (id, module, text) => `<p class="tl-go"><a href="#/work?scope=all&module=${module}&tdl=${id}">${esc(text)}</a></p>`;
  const withText = (v, type, r) => { const h = held(v, type, r); return h.empty ? "" : h.html; };

  function moneyPart(ctx, t) {
    const { v } = ctx, m = M.tdlMoney(v, t.id), snap = U.fresh("snapshot", v.internal ? v.program.ledgerAsOf : v.program.contractFileAsOf);
    if (!v.internal) return U.sec({ id: "money", title: "Money", summary: "Exercised years to date", fresh: snap, body: `<div class="bigs">${U.big({ value: money(m.ceiling), label: "Ceiling" })}${U.big({ value: money(m.funded), label: "Funded, contract file" })}</div>` });
    const open = v.recon.filter((b) => b.tdl === t.id && b.status !== "Resolved"), fb = open.find((b) => b.kind === "funding"), x = fb && M.breakValues(v.s, fb);
    const rows = open.map((b) => { const y = M.breakValues(v.s, b), n = M.days(b.firstSeen, v.asOf); return U.row({ num: n, unit: n === 1 ? "day open" : "days open", tone: "bad", key: b.id, href: ctx.peek(b.id), title: b.title, detail: `${esc(b.scope)}. ${esc(b.sourceA)} ${money(y.a)}. ${esc(b.sourceB)} ${money(y.b)}. Off by <b>${money(Math.abs(y.delta))}</b>.`, side: `<span>${who(v, b.owner)}</span>${status(b.status)}` }); });
    const tab = M.moneyTable(v.s, "exercised", (c) => c.tdl === t.id), codes = v.codes.filter((c) => c.tdl === t.id).length;
    const cat = tab.cats.filter((c) => c.rows.length).map((c) => `<tr data-key="${c.rows[0].code.id}"><th scope="row"><a href="${ctx.peek(c.rows[0].code.id)}">${esc(c.cat.name)}</a></th><td class="num">${money(c.m.ceiling)}</td><td class="num">${money(c.m.funded)}</td><td class="num">${money(c.m.billed)}</td><td class="num">${U.meter(c.m.burn, `${c.cat.name} burn`)}</td></tr>`).join("");
    const note = fb ? `The two funded sources differ by ${money(Math.abs(x.delta))}` : "";
    return U.sec({ id: "money", title: "Money", summary: `<span class="n">${codes}</span> project codes, ${open.length ? `<b class="warn-text">${plural(open.length, "open money break")}</b>` : "every source agrees"}`, fresh: snap, body: `${pin(rows)}
      <div class="bigs">${U.big({ value: money(m.billed), label: "Billed", href: `#/money?tdl=${t.id}` })}${U.big({ value: money(m.funded), label: "Funded, cost ledger", note })}${U.big({ value: money(m.ceiling), label: "Ceiling" })}<div class="big"><b>${U.pct(m.burn)}</b><span>Burn, billed over funded</span><small>${U.meter(m.burn, "Burn").split(" ").slice(0, -1).join(" ")}</small></div></div>
      <div class="tl-scroll"><table class="simple tl-cat"><thead><tr><th scope="col">Category</th><th scope="col" class="num">Ceiling</th><th scope="col" class="num">Funded</th><th scope="col" class="num">Billed</th><th scope="col" class="num">Burn</th></tr></thead><tbody>${cat}</tbody></table></div>
      <p class="tl-go"><a href="#/money?tdl=${t.id}">See ${t.id} in Money</a><span class="muted">Exercised years to date.</span> <button type="button" class="linkish" data-act="defs" data-ids="ceiling,funded,billed,burn">What these mean</button></p>` });
  }

  function deliverablesPart(ctx, t) {
    const { v } = ctx, own = v.deliverables.filter((d) => d.tdl === t.id), n = own.length;
    const late = own.filter((d) => M.isLate(v, d)).sort((a, b) => (a.due < b.due ? -1 : 1)), soon = own.filter((d) => M.isSoon(v, d)).sort((a, b) => (a.due < b.due ? -1 : 1));
    const rest = own.filter((d) => !late.includes(d) && !soon.includes(d)), review = rest.filter(atStep), back = rest.filter((d) => d.state === "Rejected"), ahead = rest.filter((d) => d.state === "Scheduled").sort((a, b) => (a.due < b.due ? -1 : 1)), done = own.filter((d) => d.state === "Approved").sort((a, b) => (a.approvedOn < b.approvedOn ? 1 : -1));
    const at = (d) => line(ctx, d.id, d.title, [d.state === "Approved" ? `Approved ${date(d.approvedOn)}` : `Due ${date(d.due)}`, withText(v, "deliverable", d)], `${status(d.state)}`);
    const soonLine = (d) => line(ctx, d.id, d.title, [`Due ${date(d.due)}`, withText(v, "deliverable", d)], `${flag(v, "deliverable", d)}${status(d.state)}`);
    const now = [...soon.map(soonLine), ...back.concat(review).map(at)], next = ahead.slice(0, now.length ? 2 : 3);
    const summary = [late.length && `<b class="warn-text">${late.length} late</b>`, soon.length && `${soon.length} due soon`, `${done.length} approved`].filter(Boolean).join(", ");
    return U.sec({ id: "deliverables", title: "Deliverables", n, summary, fresh: U.fresh("live", v.asOf), body: n ? `${pin(late.map((d) => U.row({ ...U.count({ overdue: M.days(d.due, v.asOf) }), key: d.id, href: ctx.peek(d.id), title: d.title, detail: dots([d.id, `Due ${date(d.due)}`, esc(stepText(v, "deliverable", d))]), side: `<span>${withText(v, "deliverable", d)}</span>${status(d.state)}` })))}
      ${lines([...now, ...next.map(at)])}<div class="tl-more">${fold("tl-ahead", ahead.length - next.length > 0, `Show ${ahead.length - next.length} more scheduled`, lines(ahead.slice(next.length).map(at)))}${fold("tl-done", done.length, `Show ${done.length} approved`, lines(done.map(at)))}${inWork(t.id, "deliverable", `All ${n} in the work queue`)}</div>` : teach({ what: "No deliverables to show for this TDL yet.", who: v.internal ? "The program office loads them from the CDRL list." : "They appear here once the program team sends one to government.", good: "Good is every CDRL line with a due date and an owner." }) });
  }

  function travelPart(ctx, t) {
    const { v } = ctx, tars = v.tars.filter((r) => r.tdl === t.id), trs = v.trs.filter((r) => r.tdl === t.id), open = (l) => l.filter((r) => !M.isTerminal(r)), none = tars.filter((r) => v.internal && !M.isTerminal(r) && held(v, "tar", r).empty);
    const order = (l) => l.slice().sort((a, b) => M.isTerminal(a) - M.isTerminal(b) || (a.id < b.id ? 1 : -1));
    const tar = (r) => line(ctx, r.id, r.title, [`Leaves ${date(r.depart)}`, esc(r.travelers.map((p) => nameOf(v, p)).join(", ")), money(r.estimate)], status(r.state)), tr = (r) => line(ctx, r.id, r.title, [esc(nameOf(v, r.traveler)), money(r.actual)], status(r.state));
    const col = (title, list, make, empty) => `<div><h3>${title}</h3>${list.length ? lines(order(list).slice(0, 5).map(make)) + fold(`tl-${title}`, list.length > 5, `Show ${list.length - 5} more`, lines(order(list).slice(5).map(make))) : empty}</div>`;
    return U.sec({ id: "travel", title: "Travel", summary: `<span class="n" data-count="tars" data-open="${open(tars).length}">${tars.length}</span> ${tars.length === 1 ? "travel request" : "travel requests"}, ${open(tars).length} open. <span class="n" data-count="trs" data-open="${open(trs).length}">${trs.length}</span> ${trs.length === 1 ? "trip report" : "trip reports"}, ${open(trs).length} open.`, fresh: U.fresh("live", v.asOf), body: `${pin(none.map((r) => U.row({ num: M.age(v, r), unit: M.age(v, r) === 1 ? "day" : "days", tone: "bad", key: r.id, href: ctx.peek(r.id), title: r.title, detail: dots([r.id, `Leaves ${date(r.depart)}`, `${esc(held(v, "tar", r).h.role)} has no one in it`]), side: `${status("Unassigned", "No one assigned")}` })))}
      <div class="cols-2">${col("Travel requests", tars.filter((r) => !none.includes(r)), tar, none.length ? '<p class="quiet">The only open request is above.</p>' : teach({ what: "No travel requests yet.", who: "The TDL lead adds one before a trip.", good: "Good is approved well before the travel date." }))}${col("Trip reports", trs, tr, teach({ what: "No trip reports yet.", who: "The traveler files one after getting back.", good: "Good is one per traveler, tied to the request." }))}</div><p class="tl-go"><a href="#/work?scope=all&module=tar&tdl=${t.id}">Travel requests in the work queue</a> <a href="#/work?scope=all&module=tr&tdl=${t.id}">Trip reports in the work queue</a></p>` });
  }

  const mini = (r) => `<span class="mini" aria-hidden="true">${M.CHAIN_STATES.map((s, i) => `<i${i <= chainAt(r) ? ' class="d"' : ""}></i>`).join("")}</span>`;
  function procurementPart(ctx, t) {
    const { v } = ctx, own = v.chains.filter((c) => c.tdl === t.id), stuck = own.filter((c) => M.isStuck(v, c)), rest = own.filter((c) => !stuck.includes(c)).sort((a, b) => M.isTerminal(a) - M.isTerminal(b) || chainAt(b) - chainAt(a)), done = own.filter(M.isTerminal).length;
    const sub = (c) => esc(v.subs.find((x) => x.id === c.sub).name);
    return U.sec({ id: "procurement", title: "Procurement", n: own.length, summary: [stuck.length && `<b class="warn-text">${stuck.length} stuck</b>`, own.length && `${own.length - done} open`, done && `${done} finished`].filter(Boolean).join(", "), fresh: U.fresh("live", v.asOf), body: own.length ? `${pin(stuck.map((c) => U.row({ num: M.age(v, c), unit: M.age(v, c) === 1 ? "day" : "days", tone: "bad", key: c.id, href: ctx.peek(c.id), title: c.title, detail: dots([c.id, sub(c), money(c.amount)]), side: `<span>${withText(v, "chain", c)}</span>${mini(c)}${status(c.state)}` })))}
      ${lines(rest.map((c) => line(ctx, c.id, c.title, [sub(c), money(c.amount), withText(v, "chain", c)], `${mini(c)}${status(c.state)}`)))}${inWork(t.id, "chain", `All ${own.length} in the work queue`)}` : teach({ what: v.internal ? "No purchases on this TDL yet." : "No purchase has been sent to government for this TDL.", who: "The TDL lead starts one with a ROM, the first price estimate.", good: "Good is each purchase moving every few weeks." }) });
  }

  // Each leg has its own scale. A dot is one purchase, so the spread shows and not only the middle.
  function cyclesPart(ctx, t) {
    const { v } = ctx, here = M.cycles(v, t.id), all = M.cycles(v); if (!here.length) return "";
    const n = here[0].n, span = `${all[0].months[0].label} to ${all[0].months[all[0].months.length - 1].label}`, days = (x) => `${x} ${x === 1 ? "day" : "days"}`;
    const strip = (l, i) => { const seen = {}, at = (d) => (d / l.max) * 100; return `<div class="cy"><p class="cy-n"><b>${l.median}</b> ${l.median === 1 ? "day" : "days"}</p><p class="cy-t">${esc(l.name)}<span>Program median ${days(all[i].median)}</span></p><div class="cy-s" role="img" aria-label="${esc(l.name)}: ${l.months.flatMap((m) => m.days.map((d) => `${days(d)} in ${m.label}`)).join(", ")}. Scale runs to ${days(l.max)}."><i class="cy-m" style="left:${at(all[i].median)}%"></i>${l.months.flatMap((m) => m.days.map((d) => { seen[d] = (seen[d] || 0) + 1; return `<i class="cy-d" title="${esc(m.label)}: ${days(d)}" style="left:${at(d)}%;margin-top:${(seen[d] - 1) * -9}px"></i>`; })).join("")}<span class="cy-0">0</span><span class="cy-x">${days(l.max)}</span></div></div>`; };
    return U.sec({ id: "cycles", title: "Procurement timing", summary: n ? `<span class="n">${n}</span> finished ${n === 1 ? "purchase" : "purchases"}, ${esc(span)}` : "No timing history yet", fresh: U.fresh("snapshot", v.program.ledgerAsOf), body: n ? `<div class="cys">${here.map(strip).join("")}</div><p class="quiet">The big number is the median, or the middle purchase. Each dot is one purchase, and the tall mark is the median for the whole program. Every line has its own scale.</p>` : `${teach({ what: `No ${t.id} purchase is in the timing history yet.`, who: `The history covers purchases closed from ${span}.`, good: `For scale, the program median is ${all.map((l) => `${days(l.median)} for ${l.name}`).join(", ")}.` })}` });
  }

  function peoplePart(ctx, t) {
    const { v } = ctx, map = new Map(), add = (id, role) => { if (!known(v, id)) return; if (!map.has(id)) map.set(id, []); if (!map.get(id).includes(role)) map.get(id).push(role); };
    add(t.lead, "TDL lead"); add(v.customers.find((c) => c.id === t.customer).approver, "Government approver");
    v.s.invites.filter((i) => i.tdl === t.id && (v.internal || i.person === v.person.id)).forEach((i) => add(i.person, i.state === "Active" ? "Stakeholder" : "Stakeholder, invited and not joined yet"));
    v.tars.filter((r) => r.tdl === t.id).flatMap((r) => r.travelers).concat(v.trs.filter((r) => r.tdl === t.id).map((r) => r.traveler)).forEach((p) => add(p, "Traveler"));
    const holds = (id) => (v.internal ? M.heldBy(v, id).filter((w) => w.tdl === t.id && w.state !== "Scheduled").length : 0);
    return U.sec({ id: "people", title: "People", n: map.size, summary: "Lead, approver, stakeholders, and travelers", body: `<ul class="ppl">${[...map].map(([id, roles]) => { const n = holds(id); return `<li><a href="${M.hrefOf(id)}">${esc(nameOf(v, id))}</a><span>${esc(roles.join(", "))}</span>${n ? `<span class="muted">Holds ${n} open here</span>` : ""}</li>`; }).join("")}</ul>` });
  }

  function documentsPart(ctx, t) {
    const { v } = ctx, docs = v.documents.filter((d) => d.tdl === t.id).sort((a, b) => (a.updated < b.updated ? 1 : -1)), ok = M.accepted(v, t.id), show = 5;
    const doc = (d) => line(ctx, d.id, d.name, [esc(d.type), `Updated ${date(d.updated)}`], status(d.state)), got = (d) => line(ctx, d.id, d.title, [`Approved ${date(d.approvedOn)}`], "");
    return U.sec({ id: "documents", title: "Documents", n: docs.length, summary: `Plus ${plural(ok.length, "accepted deliverable")}`, fresh: U.fresh("live", v.asOf), body: `<div class="cols-2"><div><h3>Working documents</h3>${docs.length ? lines(docs.map(doc)) : teach({ what: "No documents here yet.", who: v.internal ? `Work plans, minutes, and notes belong here. ${nameOf(v, t.lead)}, the TDL lead, adds them.` : "The TDL lead shares final versions here.", good: "Good is a current work plan and minutes from the last review." })}</div><div><h3>Accepted deliverables</h3>${ok.length ? lines(ok.slice(0, show).map(got)) + fold("tl-ok", ok.length > show, `Show ${ok.length - show} more`, lines(ok.slice(show).map(got))) : teach({ what: "Nothing accepted yet.", who: "A deliverable lands here once government approves it." })}</div></div>` });
  }

  G.screens.tdl = (ctx, id) => {
    const { v } = ctx, t = tdlOf(v, id), s = M.tdlSentence(v, id), h = M.health(v, t), ext = v.persona.id === "external", mine = M.queue(v, { scope: "mine", tdl: id }).filter((w) => w.attention).length;
    const parts = [["money", !ext && moneyPart], ["deliverables", deliverablesPart], ["travel", !ext && travelPart], ["procurement", !ext && procurementPart], ["cycles", v.internal && cyclesPart], ["people", peoplePart], ["documents", documentsPart]].filter((p) => p[1]).map(([k, f]) => [k, f(ctx, t)]).filter((p) => p[1]);
    const names = { money: "Money", deliverables: "Deliverables", travel: "Travel", procurement: "Procurement", cycles: "Timing", people: "People", documents: "Documents" }, bad = Object.fromEntries(s.parts.filter((p) => p.tone === "bad").map((p) => [p.section, true]));
    const hero = `<section class="hero tl-hero"><div><p class="verdict">${status(s.verdict)}${h ? `<span>${esc(h.why)}</span><button type="button" class="linkish" data-act="defs" data-ids="health">How health is set</button>` : ""}</p><h1 tabindex="-1"><span>${t.id}</span> ${esc(t.name)}</h1><p class="say">${s.parts.length ? U.clauses(s.parts) : esc(s.lead)}</p><p class="say-2">${esc(s.rest)}${mine ? ` <a href="#/work?scope=mine&tdl=${id}">${M.cap(say(mine, "thing here needs you", "things here need you"))}</a>.` : ""}</p></div></section>`;
    const rail = `<aside class="tl-rail">${facts([["Lead", who(v, t.lead)], ["Customer", esc(v.customers.find((c) => c.id === t.customer).name)], ["Period", `${date(t.start)} to ${date(t.end)}`]])}<nav aria-label="On this page"><ul>${parts.map(([k]) => `<li><a href="#/tdl/${id}?at=${k}">${names[k]}${bad[k] ? ' <span class="muted">off track</span>' : ""}</a></li>`).join("")}</ul></nav></aside>`;
    return { title: `${id} ${t.name}`, html: `<div class="tl">${hero}<div class="tl-b"><div class="tl-main">${parts.map((p) => p[1]).join("")}</div>${rail}</div></div>` };
  };
  // Asking for the section you already asked for changes no address, so scroll by hand.
  document.addEventListener("click", (e) => { const a = e.target.closest('.tl a[href*="?at="]'); if (!a || a.getAttribute("href") !== root.location.hash) return; const el = document.getElementById(a.getAttribute("href").split("at=")[1]); if (el) { el.open = true; el.scrollIntoView({ block: "start" }); } });
})(window);
