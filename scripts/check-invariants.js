// Property checks on the model and seed. One line per invariant in SPEC.md, then extra rules.
// Runs them on the fresh seed, then again after a long run of random but legal changes.
"use strict";
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
const M = require(path.join(root, "js/model.js")), SEED = require(path.join(root, "data/seed.js"));
let failed = 0, passed = 0;
const problems = [];
function check(name, fn) {
  let bad;
  try { bad = fn(); } catch (e) { bad = [`threw ${e.stack.split("\n").slice(0, 2).join(" ")}`]; }
  if (bad.length) { failed += 1; problems.push(`FAIL  ${name}\n      ${bad.slice(0, 5).join("\n      ")}${bad.length > 5 ? `\n      and ${bad.length - 5} more` : ""}`); console.log(problems[problems.length - 1]); } else { passed += 1; console.log(`pass  ${name}`); }
}
const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
const dup = (l) => l.filter((x, i) => l.indexOf(x) !== i);
const INSIDE = ["admin", "lead", "finance"], OUTSIDE = ["gov", "external"], ALL = [...INSIDE, ...OUTSIDE];

// Independent of the model: which raw records may never reach an outside view.
const neverSent = (r) => !r.audit.some((a) => a.action === "Sent to government");

function suite(s, tag) {
  const V = Object.fromEntries(ALL.map((p) => [p, M.view(s, p)])), t = (x) => `${x} [${tag}]`;
  const groups = (v) => [["deliverables", v.deliverables], ["tars", v.tars], ["trs", v.trs], ["chains", v.chains], ["documents", v.documents]];

  check(t("1. Every TDL appears once in every list that claims all TDLs"), () => ["admin", "lead", "finance", "gov"].flatMap((p) => { const ids = V[p].tdls.map((x) => x.id); return ids.length === SEED.tdls.length && !dup(ids).length ? [] : [`${p} shows ${ids.length}`]; }).concat(s.contractFunding.length === 12 && !dup(s.contractFunding.map((x) => x.tdl)).length ? [] : ["contract funding list"], s.carry.length === 12 && !dup(s.carry.map((x) => x.tdl)).length ? [] : ["carry list"]));
  check(t("2. Every subcontractor joins one Vendor ID or is listed unmatched"), () => {
    const bad = s.subs.filter((x) => x.vendor && s.vendors.filter((y) => y.id === x.vendor).length !== 1).map((x) => x.id).concat(dup(s.subs.map((x) => x.vendor).filter(Boolean)));
    const listed = M.workItems(V.admin).filter((w) => w.kind === "Unmatched vendor").map((w) => w.id).sort().join();
    if (listed !== s.subs.filter((x) => !x.vendor).map((x) => x.id).sort().join()) bad.push("unmatched list differs from data");
    s.chains.forEach((c) => { if (s.subs.filter((x) => x.id === c.sub).length !== 1) bad.push(c.id); });
    return bad;
  });
  check(t("3. Headcount and money totals reconcile, or the break is on the queue"), () => {
    const bad = [], open = s.recon.filter((b) => b.status !== "Resolved");
    if (V.admin.people.length !== SEED.people.length) bad.push("headcount");
    Object.keys(M.SELECTIONS).forEach((k) => {
      const tb = M.moneyTable(s, k), leaves = s.codes.filter((c) => c.money), ps = M.SELECTIONS[k].periods;
      ["ceiling", "funded", "billed", "etc"].forEach((f) => { const raw = sum(leaves, (c) => sum(ps, (p) => c.money[p][f])) + (f === "billed" ? sum(s.unmapped.filter((u) => !u.mappedTo && ps.includes(u.period)), (u) => u.billed) : 0); if (raw !== tb.total[f]) bad.push(`${k} ${f} ${raw} vs ${tb.total[f]}`); });
      ["ceiling", "funded", "billed", "etc", "eac", "delta", "commitments"].forEach((f) => { const parts = sum(tb.cats, (c) => c.m[f]) + tb.unmapped.m[f]; if (parts !== tb.total[f]) bad.push(`${k} rows do not add up for ${f}`); const byTdl = sum(s.tdls, (x) => M.tdlMoney(V.admin, x.id, k)[f]) + tb.unmapped.m[f]; if (byTdl !== tb.total[f]) bad.push(`${k} TDLs do not add up for ${f}`); });
    });
    const real = M.findBreaks(s).map((b) => `${b.kind} ${b.ref} ${b.delta}`).sort(), queued = open.map((b) => `${b.kind} ${b.ref} ${M.breakValues(s, b).delta}`).sort();
    if (real.join("|") !== queued.join("|")) bad.push(`queue [${queued}] but data has [${real}]`);
    open.forEach((b) => { if (!b.owner || !b.firstSeen) bad.push(`${b.id} has no owner or age`); });
    const g = M.moneyGlance(s), late = sum(s.invoices.filter((i) => i.state === "Approved" && i.approvedOn === s.program.asOf && SEED.invoices.find((x) => x.id === i.id).state !== "Approved"), (i) => i.amount);
    if (g.pending !== late) bad.push(`invoiced is off from billed by ${g.pending}, explained ${late}`);
    return bad;
  });
  check(t("5. Search finds every record a view shows, by ID and by name"), () => ALL.flatMap((p) => {
    const v = V[p], idx = M.searchIndex(v), has = (q, id) => M.search(idx, q).some((h) => h.id === id), bad = [];
    const recs = [...groups(v).flatMap((g) => g[1]), ...v.tdls, ...v.people, ...v.codes, ...v.recon, ...v.invoices, ...v.vendors, ...v.subs.filter(() => v.internal), ...v.workflows, ...v.importExceptions];
    recs.forEach((r) => { if (!has(r.id, r.id)) bad.push(`${p} ${r.id} by ID`); const n = r.title || r.name; if (!has(n, r.id)) bad.push(`${p} ${r.id} by name ${n}`); });
    v.nav.forEach((n) => { if (!M.search(idx, M.TAB_TITLES[n]).some((h) => h.href === `#/${n}`)) bad.push(`${p} screen ${n}`); });
    return bad;
  }));
  check(t("6. Unassigned, unmapped, and overdue always count"), () => {
    const bad = [], keys = (v) => new Set([...M.workItems(v), ...M.watching(v)].map((w) => w.key)), a = keys(V.admin);
    s.workflows.forEach((w) => w.steps.forEach((st, i) => { if (st.required && st.type === "internal" && !st.assignee && !a.has(`role-${w.id}-${i}`)) bad.push(`role ${w.id} ${i}`); }));
    s.unmapped.filter((u) => !u.mappedTo).forEach((u) => { if (!a.has(s.recon.find((b) => b.ref === u.id).id)) bad.push(u.id); });
    s.deliverables.filter((d) => d.state !== "Approved" && d.due < s.program.asOf).forEach((d) => { if (!a.has(d.id)) bad.push(`${d.id} late, missing for admin`); const lead = s.tdls.find((x) => x.id === d.tdl).lead; if (lead === V.lead.person.id && !keys(V.lead).has(d.id)) bad.push(`${d.id} late, missing for lead`); });
    [["tar", s.tars], ["tr", s.trs], ["deliverable", s.deliverables], ["chain", s.chains], ["invoice", s.invoices]].forEach(([ty, l]) => l.forEach((r) => { if (!M.isTerminal(r) && !M.holder(s, ty, r).person && !a.has(r.id)) bad.push(`${r.id} has no owner and is not listed`); }));
    ALL.forEach((p) => { const w = M.workItems(V[p]), k = w.map((x) => x.key); if (dup(k).length) bad.push(`${p} counts ${dup(k)} twice`); if (M.metrics(V[p])[0].value !== w.length) bad.push(`${p} Open Items is not the My Work count`); });
    return bad;
  });
  check(t("7. Every metric carries its full definition"), () => ALL.flatMap((p) => { const m = M.metrics(V[p]); return (m.length === 4 ? [] : [`${p} has ${m.length}`]).concat(m.flatMap((x) => ["name", "definition", "numerator", "denominator", "period", "scope", "source", "refresh", "owner", "threshold", "status"].filter((k) => !x[k]).map((k) => `${p} ${x.id} ${k}`)), m.filter((x) => x.value !== null && !x.drill).map((x) => `${p} ${x.id} drill`)); }));
  check(t("8. Drafts and unsent records never reach an outside view or its search"), () => OUTSIDE.flatMap((p) => {
    const v = V[p], bad = [], idx = M.searchIndex(v), shown = new Set(idx.map((e) => e.id));
    [["deliverables", s.deliverables], ["tars", s.tars], ["trs", s.trs], ["chains", s.chains], ["invoices", s.invoices]].forEach(([k, raw]) => raw.filter(neverSent).forEach((r) => { if (v[k].some((x) => x.id === r.id) || shown.has(r.id)) bad.push(`${p} sees ${r.id}`); }));
    [...v.deliverables, ...v.tars, ...v.trs, ...v.chains, ...v.invoices].forEach((r) => {
      if (["Draft", "Scheduled", "Submitted", "ROM submitted"].includes(r.state)) bad.push(`${p} ${r.id} state ${r.state}`);
      if ((r.versions || []).some((x) => x.kind === "draft" || !x.gov)) bad.push(`${p} ${r.id} unsent version`);
      if (r.audit.some((a) => !a.gov) || r.rejections.some((x) => !x.gov)) bad.push(`${p} ${r.id} internal history`);
      if ((r.versions || []).some((x) => x.at < r.submittedOn)) bad.push(`${p} ${r.id} shows when it was saved inside`);
      if (r.code) bad.push(`${p} ${r.id} funding line`);
    });
    s.documents.filter((d) => d.state === "Draft" || d.audience === "internal").forEach((d) => { if (v.documents.some((x) => x.id === d.id) || shown.has(d.id)) bad.push(`${p} sees ${d.id}`); });
    if (v.recon.length || v.codes.length || v.workflows.length || v.vendors.length || "ledger" in (v.money || {})) bad.push(`${p} sees internal money or setup`);
    if (p === "external") [...v.deliverables, ...v.documents].forEach((r) => { if (r.tdl !== "T-107") bad.push(`external sees ${r.id} on ${r.tdl}`); });
    return bad;
  }));
  check(t("9. A workflow with an empty required role never reads as ready"), () => {
    const bad = [], ready = M.readiness(V.admin).find((r) => r.id === "roles"), comp = M.metrics(V.admin)[3];
    s.workflows.forEach((w) => { const gone = w.steps.some((x) => x.required && !x.assignee); if (gone === M.workflowReady(s, w)) bad.push(w.id); if (gone && (ready.ok || comp.value === 100)) bad.push(`${w.id} hidden from readiness or Compliance`); });
    return bad;
  });
  check(t("10. Counts reconcile between states, TDLs, and modules"), () => ALL.flatMap((p) => {
    const v = V[p], bad = [], byState = ["scheduled", "submitted", "review", "approved", "rejected"].map((id) => M.FILTERS.find((f) => f.id === id));
    if (sum(byState, (f) => v.deliverables.filter((d) => f.test(v, d)).length) !== v.deliverables.length) bad.push(`${p} deliverable states`);
    ["deliverables", "tars", "trs", "chains", "codes"].forEach((k) => { if (sum(v.tdls, (x) => v[k].filter((r) => r.tdl === x.id).length) !== v[k].length) bad.push(`${p} ${k} by TDL`); });
    if (sum(v.tdls, (x) => v.documents.filter((r) => r.tdl === x.id).length) + v.documents.filter((d) => !d.tdl).length !== v.documents.length) bad.push(`${p} documents by TDL`);
    const L = M.FILTERS.find((f) => f.id === "lateOrSoon"), l = v.deliverables.filter((d) => M.isLate(v, d)).length, n = v.deliverables.filter((d) => M.isSoon(v, d)).length;
    if (v.deliverables.filter((d) => L.test(v, d)).length !== l + n) bad.push(`${p} late plus due soon`);
    return bad;
  }));
  check(t("Records stay well formed: known state, known step, history in order"), () => [["deliverable", s.deliverables], ["tar", s.tars], ["tr", s.trs], ["chain", s.chains], ["invoice", s.invoices]].flatMap(([ty, l]) => l.flatMap((r) => {
    const bad = [], n = s.workflows.find((w) => w.type === ty).steps.length, stepped = ty === "chain" ? r.state === "RIP submitted" : ["Submitted", "In Review"].includes(r.state);
    if (stepped !== (r.step !== null && r.step >= 0 && r.step < n)) bad.push(`${r.id} ${r.state} step ${r.step}`);
    r.audit.forEach((a, i) => { if (i && a.at < r.audit[i - 1].at) bad.push(`${r.id} audit order`); if (!s.people.some((p) => p.id === a.actor)) bad.push(`${r.id} unknown actor`); });
    if (r.audit.length && r.audit[r.audit.length - 1].after !== r.state) bad.push(`${r.id} audit ends ${r.audit[r.audit.length - 1].after}, state ${r.state}`);
    return bad;
  })));
}

/* The seed itself, against the dataset section of SPEC.md */
const c = (l, f) => l.filter(f).length;
check("Seed has the shape the spec asks for", () => [
  [SEED.program.name === "Meridian Task Order", "program"], [SEED.tdls.length === 12, "12 TDLs"], [SEED.customers.length === 4, "4 customers"], [SEED.people.length === 18, "18 people"], [new Set(SEED.people.map((p) => p.persona)).size === 5, "5 personas"],
  [SEED.deliverables.length >= 230 && SEED.deliverables.length <= 250, "about 240 deliverables"], [["Scheduled", "Submitted", "In Review", "Approved", "Rejected"].every((x) => c(SEED.deliverables, (d) => d.state === x)), "all deliverable states"], [c(SEED.deliverables, (d) => d.rejections.length && d.versions.length > 1) >= 5, "rejection loops"],
  [SEED.tars.length === 40, "40 TARs"], [SEED.trs.length === 30, "30 trip reports"], [c(SEED.tars, (r) => r.state === "Draft") && c(SEED.trs, (r) => r.state === "Draft"), "travel drafts"], [SEED.chains.length === 30, "30 chains"],
  [c(SEED.chains, (r) => r.state !== "Invoiced" && M.days(r.since, SEED.program.asOf) > SEED.rules.stuckDays) === 2, "two stuck chains"], [SEED.recon.length === 3 && new Set(SEED.recon.map((r) => r.kind)).size === 3, "three money defects"],
  [SEED.workflows.map((w) => w.name).join() === "Deliverables review,RIPs,TARs,TR,Draft Invoices", "five workflows"], [c(SEED.workflows[2].steps, (x) => !x.assignee) === 2, "both TAR roles empty"],
].filter((x) => !x[0]).map((x) => x[1]));
check("Every ID in the seed is unique", () => dup(["people", "customers", "tdls", "workflows", "deliverables", "tars", "trs", "vendors", "subs", "chains", "codes", "unmapped", "recon", "invoices", "documents", "actionItems", "requests", "invites", "importExceptions"].flatMap((k) => SEED[k].map((r) => r.id))));
check("TDL IDs use the invented format, T-101 and up", () => SEED.tdls.filter((t) => !/^T-1\d\d$/.test(t.id)).map((t) => t.id));
check("4. No seed name, code, or dollar figure is typed into the page code", () => {
  const names = [...SEED.people, ...SEED.customers, ...SEED.tdls, ...SEED.vendors, ...SEED.subs].map((x) => x.name);
  return ["index.html", "css/app.css", "js/model.js", "js/ui.js", "js/app.js", "js/screens-home.js", "js/screens-modules.js", "js/screens-money.js"].flatMap((f) => { const text = fs.readFileSync(path.join(root, f), "utf8"); return names.filter((n) => text.includes(n)).concat(text.match(/\b(?:T|D|TAR|TR|PC|DOC|INV|V|S|U|R)-\d{2,4}\b/g) || [], text.match(/\$\d[\d,]*/g) || []).map((x) => `${f}: ${x}`); });
});

suite(M.create(SEED, []), "fresh seed");

/* Random legal changes, then the same suite */
let n = 7;
const rnd = () => { n = (n * 48271) % 2147483647; return n / 2147483647; }, any = (l) => l[Math.floor(rnd() * l.length)];
const s = M.create(SEED, []), done = {}, crashes = [];
for (let i = 0; i < 6000; i += 1) {
  const type = any(Object.keys(M.TYPES)), r = any(s[M.TYPES[type]]), wf = any(s.workflows), step = Math.floor(rnd() * wf.steps.length), h = M.holder(s, type, r).person;
  const a = any([
    { do: "approve", type, ids: [r.id], signature: "Signed", who: h }, { do: "approve", type, ids: [r.id], signature: "Signed", who: h }, { do: "reject", type, id: r.id, reason: "Fix it", who: h }, { do: "submit", type, id: r.id, who: h }, { do: "submit", type, id: r.id, who: h }, { do: "advanceChain", id: r.id, who: h },
    { do: "editStep", wf: wf.id, step, patch: any([{ assignee: any(["U-02", "U-10", null]) }, { backup: any(["U-01", "U-11", null]) }, { required: rnd() < 0.7 }, { pinned: rnd() < 0.5 }, { signature: rnd() < 0.5 }]), who: "U-01" },
    { do: "respond", id: any(s.requests).id, text: "Yes", who: any(["U-16", "U-17"]) }, { do: "doneAction", id: any(s.actionItems).id, who: any(["U-01", "U-03", "U-09"]) },
    ...(i > 3000 ? [{ do: "mapMoney", id: "R-801", code: any(s.codes).id, who: "U-09" }, { do: "resolveBreak", id: any(["R-802", "R-803"]), keep: any(["A", "B"]), note: "Checked", who: "U-09" }, { do: "matchSub", id: "S-308", vendor: any(s.vendors).id, who: "U-09" }] : []),
  ]);
  try { if (M.apply(s, a).ok) done[a.do] = (done[a.do] || 0) + 1; } catch (e) { crashes.push(`${JSON.stringify(a)} ${e.message}`); }
  if (i === 1500) suite(s, "after 1500 random tries");
}
check(`Random run made real changes and never crashed (${Object.entries(done).map(([k, x]) => `${k} ${x}`).join(", ")})`, () => crashes.concat(["approve", "reject", "submit", "advanceChain", "editStep", "mapMoney", "resolveBreak", "matchSub", "respond", "doneAction"].filter((k) => !done[k]).map((k) => `never did ${k}`)));
suite(s, "after 6000 random tries");
check("Replaying the saved changes rebuilds the same state", () => { const again = M.create(SEED, JSON.parse(JSON.stringify(s.log))); return again.skipped || JSON.stringify(again) !== JSON.stringify(s) ? [`${again.skipped} skipped`] : []; });

/* Things that must be refused */
check("The model refuses what a persona may not do", () => {
  const f = M.create(SEED, []), v = M.view(f, "gov"), other = f.deliverables.find((d) => M.isGovStep(f, "deliverable", d) && !M.canReview(f, "deliverable", d, v.person.id)), inside = f.deliverables.find((d) => d.state === "Submitted"), mine = f.deliverables.filter((d) => M.canReview(f, "deliverable", d, "U-01"));
  const before = JSON.stringify(f), mixed = [mine.find((d) => d.step === 0), mine.find((d) => d.step === 1)].map((d) => d.id), rip = f.chains.find((x) => x.step === 1), ripGov = M.holder(f, "chain", rip).person;
  const tries = [
    { do: "approve", type: "deliverable", ids: [other.id], who: v.person.id }, { do: "approve", type: "deliverable", ids: [inside.id], who: v.person.id }, { do: "approve", type: "deliverable", ids: mixed, who: "U-01" }, { do: "approve", type: "deliverable", ids: [mine[0].id, mine[0].id], who: "U-01" }, { do: "approve", type: "deliverable", ids: [], who: "U-01" },
    { do: "approve", type: "chain", ids: [rip.id], who: ripGov }, { do: "reject", type: "deliverable", id: mine[0].id, reason: "  ", who: "U-01" }, { do: "editStep", wf: "WF-3", step: 0, patch: { assignee: "U-02" }, who: "U-03" }, { do: "editStep", wf: "WF-3", step: 0, patch: { assignee: "U-14" }, who: "U-01" }, { do: "editStep", wf: "WF-1", step: 2, patch: { required: false }, who: "U-01" }, { do: "editStep", wf: "WF-1", step: 0, patch: { assignee: "U-01" }, who: "U-01" },
    { do: "mapMoney", id: "R-801", code: "P-101-M", who: "U-03" }, { do: "resolveBreak", id: "R-802", keep: "A", note: "", who: "U-09" }, { do: "respond", id: "RQ-1", text: "Hi", who: "U-17" }, { do: "constructor", who: "U-01" }, { do: "approve", type: "toString", ids: ["x"], who: "U-01" }, null, {},
  ];
  const bad = tries.filter((a) => { try { return M.apply(f, a).ok; } catch (e) { return true; } }).map((a) => JSON.stringify(a));
  return JSON.stringify(f) === before ? bad : bad.concat("a refused change still altered the data");
});

console.log(`\nInvariant checks: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
