// V2 rules: the health sentence, the one queue, what changed, the map counts, and the glossary.
// Built on model.js and just as free of screen code, so the checks test what the page uses.
(function (root) {
  "use strict";
  const M = typeof module !== "undefined" && typeof require !== "undefined" ? require("./model.js") : root.GroundModel;
  const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const word = (n) => (n <= 10 ? WORDS[n] : String(n));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const join = (l) => (l.length < 2 ? l.join("") : l.length === 2 ? l.join(" and ") : `${l.slice(0, -1).join(", ")}, and ${l[l.length - 1]}`);
  const some = (n, one, many) => `${word(n)} ${n === 1 ? one : many}`;
  const nameOf = (s, id) => (s.people.find((p) => p.id === id) || {}).name || "";

  /* Which kind of ID is this. Used by links, the drawer, and the helper. */
  const KINDS = [["TAR", "tar"], ["TR", "tr"], ["PC", "chain"], ["INV", "invoice"], ["DOC", "document"], ["DEF", "definition"], ["WF", "workflow"], ["D", "deliverable"], ["R", "recon"], ["P", "code"], ["U", "person"], ["S", "subcontractor"], ["V", "vendor"], ["T", "tdl"]];
  const kindOf = (id) => (KINDS.find(([p]) => String(id).startsWith(`${p}-`)) || [])[1];
  const lists = (v) => ({ tar: v.tars, tr: v.trs, chain: v.chains, invoice: v.invoices, document: v.documents, definition: glossary(v), workflow: v.workflows, deliverable: v.deliverables, recon: v.recon, code: v.codes, person: v.people, subcontractor: v.subs, vendor: v.vendors, tdl: v.tdls });
  const get = (v, id) => { const k = kindOf(id); return k ? lists(v)[k].find((r) => r.id === id) : undefined; };
  const hrefOf = (id) => ({ tdl: `#/tdl/${id}`, person: `#/person/${id}`, workflow: `#/admin/${id}` }[kindOf(id)] || `#/record/${id}`);

  /* Exceptions. Every item in the queue falls in exactly one class, so the sentence can always add up. */
  const MINE = [
    ["approvals", (w) => w.act === "Review", (n) => `${some(n, "approval is", "approvals are")} waiting on you`, "warn"],
    ["questions", (w) => w.kind === "Question for you", (n) => `${some(n, "question is", "questions are")} waiting on your answer`, "warn"],
    ["roles", (w) => w.kind === "Unassigned role", (n) => `${some(n, "reviewer role is", "reviewer roles are")} empty`, "bad"],
    ["late", (w) => w.overdue > 0, (n) => `${some(n, "deliverable you hold is", "deliverables you hold are")} late`, "bad"],
    ["breaks", (w) => w.kind === "Reconciliation break" || w.kind === "Unmapped money", (n) => `${some(n, "money break is", "money breaks are")} open`, "bad"],
    ["stuck", (w) => w.stuck, (n) => `${some(n, "purchase is", "purchases are")} stuck with you`, "bad"],
    ["sentback", (w) => w.act === "Fix and resubmit", (n) => `${some(n, "record was", "records were")} sent back to you`, "warn"],
    ["soon", (w) => typeof w.dueIn === "number", (n) => `${some(n, "deliverable is", "deliverables are")} due from you within two weeks`, "warn"],
    ["setup", (w) => ["Unmatched vendor", "Import exception", "No backup"].includes(w.kind), (n) => `${some(n, "setup gap needs", "setup gaps need")} closing`, "warn"],
    ["asks", (w) => w.kind === "Action item", (n) => `${some(n, "teammate request is", "teammate requests are")} open`, "warn"],
    ["other", () => true, (n) => `${some(n, "other thing needs", "other things need")} you`, "warn"],
  ];
  const OTHERS = [
    ["late", (w) => w.kind === "Late deliverable", (n) => some(n, "late deliverable", "late deliverables")],
    ["unowned", (w) => !w.owner, (n) => some(n, "record nobody holds", "records nobody holds")],
    ["stuck", (w) => w.kind === "Stuck procurement", (n) => some(n, "stuck purchase", "stuck purchases")],
    ["breaks", (w) => w.kind === "Reconciliation break", (n) => some(n, "open money break", "open money breaks")],
  ];
  const pastDue = (key, items) => { const n = items.filter((w) => w.overdue > 0).length; return key === "approvals" && n ? ` (${n === items.length ? (n === 1 ? "past due" : "all past due") : `${word(n)} past due`})` : ""; };
  const classIn = (table, w) => (table.find((c) => c[1](w)) || ["other"])[0];

  // What is off track with somebody else. Outside views get this from the records they can see.
  function elsewhere(v) {
    if (v.internal) return M.watching(v);
    const own = new Set(M.workItems(v).map((w) => w.key));
    const holderOf = (type, r) => (M.isGovStep(v.s, type, r) ? M.stepPerson(v.s, M.workflowFor(v.s, type).steps[r.step], r.tdl) : "team");
    return v.deliverables.filter((d) => M.isLate(v, d) && !own.has(d.id)).map((d) => ({ key: d.id, kind: "Late deliverable", id: d.id, title: d.title, tdl: d.tdl, owner: holderOf("deliverable", d), overdue: M.days(d.due, v.asOf), href: M.HREF.deliverable + d.id }))
      .concat(v.chains.filter((c) => M.isStuck(v, c) && !own.has(c.id)).map((c) => ({ key: c.id, kind: "Stuck procurement", id: c.id, title: c.title, tdl: c.tdl, owner: holderOf("chain", c), age: M.age(v, c), href: M.HREF.chain + c.id })));
  }

  function sentence(v) {
    const att = M.workItems(v).filter((w) => w.attention), watch = elsewhere(v);
    const group = (table, items, scope) => table.map(([key, , say, tone]) => { const keys = items.filter((w) => classIn(table, w) === key).map((w) => w.key); return { key, scope, n: keys.length, keys, tone: tone || "warn", text: keys.length ? say(keys.length) + pastDue(key, items.filter((w) => keys.includes(w.key))) : "", href: `#/work?scope=${scope}&kind=${key}` }; }).filter((p) => p.n);
    const mine = group(MINE, att, "mine"), others = group(OTHERS, watch, "others");
    const top = mine.slice(0, 3), left = mine.slice(3), n = left.reduce((a, p) => a + p.n, 0);
    const parts = top.concat(n ? [{ key: "rest", scope: "mine", n, keys: left.flatMap((p) => p.keys), tone: "warn", text: `${some(n, "smaller thing needs", "smaller things need")} you`, href: "#/work?scope=mine" }] : []);
    const verdict = mine.length ? "Needs you" : others.length ? "Watch" : "On track";
    const lead = parts.length ? `${cap(join(parts.map((p) => p.text)))}.` : "Nothing needs you.";
    // The closing line claims no more than this persona's sentence covers.
    const scope = { lead: " on the TDLs you lead", gov: " sent to government", external: " shared with you" }[v.persona.id] || "";
    const tail = `Everything${mine.length || others.length ? " else" : ""}${scope} is on track.`;
    const rest = `${others.length ? `With other people: ${join(others.map((p) => p.text))}. ` : ""}${tail}`;
    return { verdict, tone: mine.some((p) => p.tone === "bad") ? "bad" : mine.length || others.length ? "warn" : "good", parts, others, all: mine, lead, tail, rest, text: `${lead} ${rest}` };
  }

  // The same idea for one TDL. Counts match the TDL's own records.
  function tdlSentence(v, id) {
    const own = (l) => l.filter((r) => r.tdl === id), n = { late: own(v.deliverables).filter((d) => M.isLate(v, d)), soon: own(v.deliverables).filter((d) => M.isSoon(v, d)), stuck: own(v.chains).filter((c) => M.isStuck(v, c)), breaks: v.recon.filter((b) => b.tdl === id && b.status !== "Resolved"), unowned: v.internal ? own(v.tars).filter((r) => !M.isTerminal(r) && !M.holder(v.s, "tar", r).person) : [] };
    const T = [["late", "bad", (k) => `${some(k, "deliverable is", "deliverables are")} late`, "deliverables"], ["breaks", "bad", (k) => `${some(k, "money break is", "money breaks are")} open`, "money"], ["stuck", "bad", (k) => `${some(k, "purchase is", "purchases are")} stuck`, "procurement"], ["unowned", "bad", (k) => `${some(k, "travel request has", "travel requests have")} no reviewer`, "travel"], ["soon", "warn", (k) => `${some(k, "deliverable is", "deliverables are")} due within two weeks`, "deliverables"]];
    const parts = T.filter(([k]) => n[k].length).map(([key, tone, say, section]) => ({ key, tone, section, n: n[key].length, keys: n[key].map((r) => r.id), text: say(n[key].length), href: `#/tdl/${id}?at=${section}` }));
    const h = M.health(v, v.tdls.find((t) => t.id === id));
    return { verdict: h ? h.label : parts.some((p) => p.tone === "bad") ? "Watch" : "On track", parts, lead: parts.length ? `${cap(join(parts.map((p) => p.text)))}.` : "Nothing late, stuck, or due soon.", rest: parts.length ? "The rest is on track." : "" };
  }

  /* One queue. scope is mine, others, or all. */
  const MODULES = { deliverable: "Deliverables", tar: "Travel requests", tr: "Trip reports", chain: "Procurement", invoice: "Invoices", money: "Money", setup: "Setup", ask: "Requests" };
  const moduleOf = (w) => { const k = kindOf(w.id); return ["deliverable", "tar", "tr", "chain", "invoice"].includes(k) ? k : k === "recon" ? "money" : ["workflow", "subcontractor"].includes(k) || String(w.id).startsWith("IX-") ? "setup" : "ask"; };
  const rank = (w) => { const i = M.GROUPS.findIndex((g) => g[0] === w.group); return i < 0 ? 9 : i; };
  function queue(v, f = {}) {
    const scope = f.scope || "mine";
    let items;
    if (scope === "all") {
      items = Object.entries(M.TYPES).flatMap(([type, key]) => v[key].map((r) => {
        const h = v.internal ? M.holder(v.s, type, r) : { person: M.isGovStep(v.s, type, r) ? M.stepPerson(v.s, M.workflowFor(v.s, type).steps[r.step], r.tdl) : null };
        return { key: r.id, id: r.id, type, kind: M.LABEL[type], title: r.title, tdl: r.tdl, state: r.state, rec: r, owner: h.person || null, unowned: v.internal && !M.isTerminal(r) && !h.person, done: M.isTerminal(r), due: r.due || null, age: M.isTerminal(r) || r.state === "Scheduled" ? null : M.age(v, r), overdue: type === "deliverable" && M.isLate(v, r) ? M.days(r.due, v.asOf) : 0, href: M.HREF[type] + r.id };
      }));
    } else {
      const table = scope === "mine" ? MINE : OTHERS;
      items = (scope === "mine" ? M.workItems(v) : elsewhere(v)).map((w) => { const type = kindOf(w.id), rec = M.TYPES[type] ? get(v, w.id) : null; return { ...w, type: M.TYPES[type] ? type : null, rec, state: rec ? rec.state : null, unowned: !w.owner, cls: w.attention === false ? "later" : classIn(table, w) }; });
      if (scope === "mine") items = items.map((w, i) => [w, i]).sort((a, b) => (a[0].cls === "later") - (b[0].cls === "later") || rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
    }
    const words = String(f.find || "").toLowerCase().split(/\s+/).filter(Boolean);
    const lens = f.lens === "closed" ? new Set(M.closedInPeriod(v).map((d) => d.id)) : f.lens === "due" ? new Set(M.dueInPeriod(v).map((d) => d.id)) : null;
    return items.map((w) => ({ ...w, module: moduleOf(w), canApprove: !!w.rec && M.canReview(v.s, w.type, w.rec, v.person.id) })).filter((w) => (!f.kind || w.cls === f.kind) && (!f.module || w.module === f.module) && (!f.state || w.state === f.state) && (!f.tdl || w.tdl === f.tdl) && (!f.age || (w.age || 0) >= +f.age || w.overdue >= +f.age) && (!lens || lens.has(w.id)) && (!f.flag || (w.type === "deliverable" && (f.flag === "late" ? M.isLate(v, w.rec) : M.isSoon(v, w.rec)))) && words.every((x) => `${w.id} ${w.title} ${w.kind} ${w.tdl || ""} ${(w.rec && w.rec.cdrl) || ""}`.toLowerCase().includes(x)));
  }

  /* What changed since a moment. Each item names one entry in that record's own history. */
  function verb(action) {
    const at = /^(Approved|Rejected) at (.*)$/.exec(action);
    if (at) return at[1] === "Approved" ? `approved it at ${at[2]}` : `sent it back at ${at[2]}`;
    const known = { Submitted: "submitted it", Resubmitted: "sent it in again", "Sent to government": "sent it to government", "RIP approved": "approved the RIP", "Final approval recorded": "gave final approval", "ROM submitted": "submitted the ROM", "RIP submitted": "submitted the RIP", "PO issued": "issued the PO", Invoiced: "recorded the invoice", "Stakeholder responded": "answered a question" };
    return known[action] || action.charAt(0).toLowerCase() + action.slice(1);
  }
  function digest(v, since) {
    const rows = [];
    const L = lists(v);
    ["deliverable", "tar", "tr", "chain", "invoice", "recon", "workflow", "subcontractor", "document"].forEach((type) => L[type].forEach((r) => {
      const fresh = (r.audit || []).filter((a) => a.at > since);
      if (!fresh.length) return;
      const a = fresh[fresh.length - 1], actor = v.people.some((p) => p.id === a.actor) ? nameOf(v.s, a.actor) : "The program team";
      rows.push({ id: r.id, type, title: r.title || (type === "workflow" ? `${r.name} workflow` : r.name), tdl: r.tdl || null, at: a.at, action: a.action, actor: a.actor, text: `${actor} ${verb(a.action)}`, note: a.note || "", more: fresh.length - 1, href: hrefOf(r.id) });
    }));
    rows.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id < b.id ? -1 : 1));
    const keys = [...new Set(rows.map((r) => r.tdl))].sort((a, b) => (a === null) - (b === null) || (a < b ? -1 : 1));
    return { since, total: rows.length, rows, groups: keys.map((k) => ({ tdl: k, name: k ? v.tdls.find((t) => t.id === k).name : "Whole task order", items: rows.filter((r) => r.tdl === k) })) };
  }
  // The newest thing this persona can see. Saved when they say they are caught up.
  const latest = (v) => digest(v, "").rows.reduce((a, r) => (r.at > a ? r.at : a), "");

  /* Map. Live counts beside the snapshot, so a difference is shown and never picked silently. */
  function tile(v, t) {
    const own = (l) => l.filter((r) => r.tdl === t.id), open = (l) => own(l).filter((r) => !M.isTerminal(r)).length, m = v.persona.id === "external" ? null : M.tdlMoney(v, t.id);
    const live = { late: own(v.deliverables).filter((d) => M.isLate(v, d)).length, soon: own(v.deliverables).filter((d) => M.isSoon(v, d)).length, tars: open(v.tars), trs: open(v.trs) };
    const snap = v.internal ? v.s.snapshot.tdls.find((x) => x.tdl === t.id) : null;
    return { tdl: t, health: M.health(v, t), live, snap, moved: snap ? Object.keys(live).filter((k) => live[k] !== snap[k]).map((k) => ({ key: k, live: live[k], snap: snap[k], delta: live[k] - snap[k] })) : [], money: m, purchases: open(v.chains), stuck: own(v.chains).filter((c) => M.isStuck(v, c)).length, breaks: v.recon.filter((b) => b.tdl === t.id && b.status !== "Resolved"), accepted: accepted(v, t.id) };
  }
  const accepted = (v, id) => v.deliverables.filter((d) => d.tdl === id && d.state === "Approved").sort((a, b) => (a.approvedOn < b.approvedOn ? 1 : -1));
  const mapTiles = (v) => v.customers.map((c) => ({ customer: c, tiles: v.tdls.filter((t) => t.customer === c.id).map((t) => tile(v, t)) }));
  function org(v) {
    const teams = ["Program office", "Delivery", "Finance", "Government", "Stakeholders"];
    return teams.map((team) => ({ team, people: v.people.filter((p) => p.team === team).map((p) => ({ ...p, leads: v.tdls.filter((t) => t.lead === p.id).map((t) => t.id), approves: v.customers.filter((c) => c.approver === p.id).map((c) => c.id), follows: v.s.invites.filter((i) => i.person === p.id && (v.internal || i.person === v.person.id)).map((i) => i.tdl), seats: v.workflows.flatMap((w) => w.steps.filter((x) => x.assignee === p.id).map((x) => ({ wf: w.id, name: `${w.name}: ${x.name}` }))), holds: v.internal ? heldBy(v, p.id).length : null })) })).filter((g) => g.people.length);
  }
  function heldBy(v, id) { return queue(v, { scope: "all" }).filter((w) => w.owner === id && !w.done); }
  function subcontractors(v) {
    return v.subs.map((x) => { const shares = v.workshare.filter((w) => w.sub === x.id), chains = v.chains.filter((c) => c.sub === x.id); return { ...x, matched: !!x.vendor, vendorRecord: v.vendors.find((y) => y.id === x.vendor) || null, shares, chains, tdls: [...new Set(shares.map((w) => w.tdl).concat(chains.map((c) => c.tdl)))].sort() }; });
  }

  /* Procurement timing. Each leg has its own scale. */
  const LEGS = [["romToRip", "ROM to RIP"], ["ripToApproval", "RIP to approval"], ["approvalToPo", "Approval to PO"]];
  function cycles(v, id) {
    if (!v.internal) return [];
    const rows = v.s.purchaseHistory.filter((p) => !id || p.tdl === id), mid = (l) => { const a = l.slice().sort((x, y) => x - y), n = a.length; return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : null; };
    const months = [...new Set(v.s.purchaseHistory.map((p) => p.month))].sort();
    return LEGS.map(([key, name]) => ({ key, name, max: Math.max(...v.s.purchaseHistory.map((p) => p[key])), months: months.map((m) => { const days = rows.filter((p) => p.month === m).map((p) => p[key]); return { month: m, label: M.dateText(`${m}-01`).replace(" 1,", ""), days, median: mid(days), n: days.length }; }), median: mid(rows.map((p) => p[key])), n: rows.length }));
  }

  function mappingCoverage(v) {
    if (!v.internal) return null;
    const loose = v.s.unmapped.filter((u) => !u.mappedTo), billed = v.money.billed, mapped = billed - loose.reduce((a, u) => a + u.billed, 0), pct = billed ? (mapped / billed) * 100 : null;
    return { id: "mapping", name: "Mapping Coverage", value: pct, display: loose.length ? `${(Math.floor(pct * 100) / 100).toFixed(2)}%` : "100%", mapped, billed, definition: "Share of billed money that has a project code.", numerator: `$${mapped.toLocaleString("en-US")} with a code`, denominator: `$${billed.toLocaleString("en-US")} billed`, period: "Exercised years to date", scope: "Whole task order", source: `Cost ledger, ${M.dateText(v.program.ledgerAsOf)}`, refresh: "When the ledger refreshes", owner: "Finance", threshold: "100 percent", ok: !loose.length, status: loose.length ? `${M.plural(loose.length, "billed line")} without a code` : "Every billed dollar has a code", drill: "#/money?at=unmapped", drillText: "See unmapped money", list: loose.map((u) => ({ id: u.id, text: u.desc, amount: u.billed, recon: v.recon.find((b) => b.ref === u.id).id })) };
  }

  /* Words the tool uses. The helper cites these, so every answer has somewhere to point. */
  function glossary(v) {
    const R = v.rules, m = M.metrics(v), d = (id, term, text, also) => ({ id: `DEF-${id}`, name: term, term, text, also: also || [] });
    return [
      ...m.map((x) => d(x.id, x.name, `${x.definition} Target: ${x.threshold.charAt(0).toLowerCase()}${x.threshold.slice(1)}.`, [x.name.replace(/-/g, " ")])),
      d("late", "Late", "A deliverable past its due date that is not approved yet.", ["overdue"]), d("soon", "Due soon", `A deliverable due in ${R.dueSoonDays} days or fewer that is not approved yet.`),
      d("health", "TDL health", `At risk means ${R.lateForAtRisk} or more late deliverables. Watch means anything late, an open money break, a stuck purchase, a travel request with no reviewer, or burn above ${R.burnWatch} percent. On track means none of those.`, ["at risk", "watch", "on track"]),
      d("stuck", "Stuck purchase", `A purchase that has sat in one state for more than ${R.stuckDays} days.`, ["stuck procurement"]),
      d("ceiling", "Ceiling", "The most the contract allows. Negotiated covers every contract year. Exercised covers only the years turned on so far.", ["negotiated", "exercised"]), d("funded", "Funded", "Money obligated so far. The contract file and the cost ledger both report it, and they should agree.", ["funding"]),
      d("billed", "Billed", "Cost billed to government so far.", ["invoiced"]), d("etc", "ETC", "Estimate to complete. What is still expected to be spent, open commitments included.", ["estimate to complete"]), d("eac", "EAC", "Estimate at completion. Billed plus ETC.", ["estimate at completion"]),
      d("commitments", "Open commitments", "Purchase orders issued and not yet invoiced."), d("delta", "Delta", "Ceiling minus EAC. A minus sign means the work is heading over the ceiling."), d("burn", "Percent burn", "Billed divided by funded.", ["burn"]),
      d("break", "Money break", "Two sources that should show the same number and do not. Each one has an owner and an age.", ["reconciliation break", "reconciliation"]), d("unmapped", "Unmapped money", "A billed line with no project code, so it belongs to no category yet."),
      d("tar", "TAR", "Travel authorization request. It needs approval before the trip.", ["travel request"]), d("tr", "TR", "Trip report. The traveler files it after the trip. It is counted apart from travel requests.", ["trip report"]),
      d("rom", "ROM", "Rough order of magnitude. The first price estimate for a purchase."), d("rip", "RIP", "The purchase request that follows a ROM. Finance reviews it, then government consents."), d("po", "PO", "Purchase order. Finance issues it once the RIP is approved.", ["purchase order"]),
      d("cdrl", "CDRL", "The contract's list of required deliverables. Each deliverable names its line."), d("tdl", "TDL", "One piece of tasked work under the task order, with its own lead, customer, and money."),
      d("snapshot", "Snapshot and live", "A snapshot number was true on its as of date. A live number is counted from the records right now. When they differ, both are shown.", ["live", "as of"]),
    ];
  }

  Object.assign(M, { elsewhere, sentence, tdlSentence, queue, digest, latest, verb, mapTiles, tile, accepted, org, heldBy, subcontractors, cycles, mappingCoverage, glossary, kindOf, get, hrefOf, MODULES, word, join, cap });
  root.GroundModel = M;
  if (typeof module !== "undefined") module.exports = M;
})(typeof window !== "undefined" ? window : globalThis);
