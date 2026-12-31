// Writes data/seed.js, the one file every screen reads from.
// Deterministic: same script, same bytes. scripts/check.sh proves that on every run.
// Everything here is invented. Do not paste real names, codes, or figures into this file.
"use strict";
const fs = require("fs");
const path = require("path");

const AS_OF = "2027-01-15";
const ROLES_CLEARED = "2027-01-04";

let s = 20270115;
function rnd() {
  s |= 0; s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (list) => list[int(0, list.length - 1)];
const DAY = 86400000;
const toMs = (d) => Date.parse(d.slice(0, 10) + "T00:00:00Z");
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (d, n) => iso(toMs(d) + n * DAY);
const isWeekend = (d) => [0, 6].includes(new Date(toMs(d)).getUTCDay());
function onBiz(d) { while (isWeekend(d)) d = addDays(d, 1); return d; }
function biz(d, n) {
  const dir = n < 0 ? -1 : 1;
  let left = Math.abs(n);
  while (left > 0) { d = addDays(d, dir); if (!isWeekend(d)) left -= 1; }
  return d;
}
const stamp = (d) => `${d} ${String(int(8, 16)).padStart(2, "0")}:${String(int(0, 59)).padStart(2, "0")}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthLabel = (d) => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

/* People, customers, TDLs */
const people = [
  ["U-01", "Wren Halloway", "admin", "Program admin"],
  ["U-02", "Tobin Marsh", "admin", "Quality and configuration"],
  ["U-03", "Priya Vantress", "lead", "TDL lead"],
  ["U-04", "Caleb Ostrand", "lead", "TDL lead"],
  ["U-05", "Noor Hadleigh", "lead", "TDL lead"],
  ["U-06", "Silas Brandmoor", "lead", "TDL lead"],
  ["U-07", "Juno Pellam", "lead", "TDL lead"],
  ["U-08", "Ravi Castellane", "lead", "TDL lead"],
  ["U-09", "Odette Farrow", "finance", "Finance lead"],
  ["U-10", "Linus Achterby", "finance", "Invoice analyst"],
  ["U-11", "Mabel Trine", "finance", "Travel and cost analyst"],
  ["U-12", "Harlan Vossel", "gov", "Government approver"],
  ["U-13", "Thea Northcote", "gov", "Government approver"],
  ["U-14", "Celeste Amory", "gov", "Government approver"],
  ["U-15", "Gideon Larkspur", "gov", "Government approver"],
  ["U-16", "Ines Marlowe", "external", "Stakeholder"],
  ["U-17", "Bram Quillfeather", "external", "Stakeholder"],
  ["U-18", "Oskar Thistlewood", "external", "Stakeholder"],
].map(([id, name, persona, title]) => ({ id, name, persona, title }));

const personas = [
  { id: "admin", label: "Program admin", person: "U-01", scope: "Whole task order", owns: "Configuration, roles, reconciliation queue, readiness" },
  { id: "lead", label: "TDL lead", person: "U-03", scope: "Whole task order, work on own TDLs", owns: "Deliverables, travel, and procurement for their TDLs" },
  { id: "finance", label: "Finance", person: "U-09", scope: "Whole task order", owns: "Funding, mapping, invoices, forecast" },
  { id: "gov", label: "Government approver", person: "U-14", scope: "Submitted to government only", owns: "Approve or reject what is submitted" },
  { id: "external", label: "External stakeholder", person: "U-16", scope: "One TDL, submitted records only", owns: "Read and respond" },
];

const customers = [
  { id: "C-1", name: "Harbor Systems Directorate", approver: "U-12", approverVerified: "2026-06-22" },
  { id: "C-2", name: "Northern Range Office", approver: "U-13", approverVerified: "2026-06-24" },
  { id: "C-3", name: "Signal Readiness Bureau", approver: "U-14", approverVerified: "2026-06-22" },
  { id: "C-4", name: "Inland Survey Office", approver: "U-15", approverVerified: "2026-07-01" },
];

const PERIODS = [
  { id: "BASE", name: "Base year", start: "2025-07-01", end: "2026-06-30", exercised: true },
  { id: "OY1", name: "Option year 1", start: "2026-07-01", end: "2027-06-30", exercised: true },
  { id: "OY2", name: "Option year 2", start: "2027-07-01", end: "2028-06-30", exercised: false },
];

const tdls = [
  ["T-101", "Harbor Sensor Upkeep", "C-1", "U-03", "Sensor condition report"],
  ["T-102", "Tide Model Refresh", "C-1", "U-04", "Tide model validation memo"],
  ["T-103", "Pier Power Survey", "C-1", "U-05", "Pier load study"],
  ["T-104", "Range Timing Upgrade", "C-2", "U-06", "Timing accuracy test report"],
  ["T-105", "Cold Weather Test Support", "C-2", "U-07", "Cold soak test report"],
  ["T-106", "Telemetry Archive", "C-2", "U-08", "Archive completeness memo"],
  ["T-107", "Radio Bench Modernization", "C-3", "U-03", "Bench acceptance test report"],
  ["T-108", "Spectrum Training Kits", "C-3", "U-04", "Training kit evaluation"],
  ["T-109", "Field Repair Guides", "C-3", "U-05", "Repair guide revision"],
  ["T-110", "River Gauge Network", "C-4", "U-06", "Gauge calibration record"],
  ["T-111", "Map Tile Production", "C-4", "U-07", "Tile quality report"],
  ["T-112", "Survey Drone Trials", "C-4", "U-08", "Flight trial summary"],
].map(([id, name, customer, lead, product]) => ({ id, name, customer, lead, product, start: "2025-07-01", end: "2027-06-30" }));
const tdlById = Object.fromEntries(tdls.map((t) => [t.id, t]));
const govFor = (tdl) => customers.find((c) => c.id === tdlById[tdl].customer).approver;

/* Workflows. TAR roles are unassigned on purpose. */
const step = (name, type, assignee, backup, opts = {}) => ({
  name, type, assignee, backup,
  required: true, signature: false, editInPlace: false, actEarly: false, pinned: false, ...opts,
});
const workflows = [
  { id: "WF-1", name: "Deliverables review", serves: "Deliverables", type: "deliverable", steps: [
    step("Quality check", "internal", "U-02", "U-01", { editInPlace: true }),
    step("Program review", "internal", "U-01", "U-02", { actEarly: true }),
    step("Government approval", "government", "customer", "customer"),
  ] },
  { id: "WF-2", name: "RIPs", serves: "Procurement", type: "chain", steps: [
    step("Finance review", "internal", "U-09", "U-10"),
    step("Government consent", "government", "customer", "customer", { signature: true }),
  ] },
  { id: "WF-3", name: "TARs", serves: "Travel", type: "tar", steps: [
    step("Travel step", "internal", null, null, { unassignedSince: ROLES_CLEARED, noBackupSince: ROLES_CLEARED, lastHolder: "U-11" }),
    step("Project Lead step", "internal", null, null, { unassignedSince: ROLES_CLEARED, noBackupSince: ROLES_CLEARED, lastHolder: "U-04" }),
    step("Government approval", "government", "customer", "customer"),
  ] },
  { id: "WF-4", name: "TR", serves: "Travel", type: "tr", steps: [
    step("Travel check", "internal", "U-11", "U-10"),
    step("Government acceptance", "government", "customer", "customer"),
  ] },
  { id: "WF-5", name: "Draft Invoices", serves: "Financial", type: "invoice", steps: [
    step("Finance check", "internal", "U-10", null, { pinned: true, noBackupSince: "2026-12-02" }),
    step("Program sign off", "internal", "U-01", "U-02", { signature: true }),
    step("Government review", "government", "U-14", "U-12"),
  ] },
];

/* One routing helper builds the audit trail for every routed record. */
const REASONS = [
  "Section 3 cites last period's figures. Update and resubmit.",
  "Two required attachments are missing.",
  "Results table does not match the summary on page 2.",
  "Signature block is blank.",
  "Schedule section still shows the old completion date.",
  "Units are mixed in the data table. Pick one and convert.",
  "The summary does not say what changed since the last issue.",
  "Test conditions are not stated, so the result cannot be judged.",
];
function log(rec, at, actor, action, before, after, gov, note) {
  const e = { at, actor, action, before, after, gov: !!gov };
  if (note) e.note = note;
  rec.audit.push(e);
}
// Walks a record forward through its steps. until is the step index left open, or "approved".
// gaps are business days spent before each action. rejects is [{ step, reason }] used before the last pass.
function route(rec, opts) {
  const { steps, lead, gov, start, until, gaps, rejects = [], holders } = opts;
  let d = start;
  const last = steps.length - 1;
  const actorAt = (i) => (steps[i].type === "government" ? gov : holders[i]);
  let round = 1;
  const submit = (from) => {
    const at = stamp(d);
    rec.versions.push({ v: `${round}.0`, at, by: lead, kind: "submitted", gov: false });
    log(rec, at, lead, round === 1 ? "Submitted" : "Resubmitted", from, "Submitted", false);
    rec.state = "Submitted"; rec.step = 0; rec.since = d;
    if (!rec.submittedOn) rec.submittedOn = d;
  };
  submit(opts.from || "Scheduled");
  const plan = rejects.map((r) => ({ stop: r.step, reason: r.reason }));
  plan.push({ stop: until === "approved" ? null : until });
  for (const leg of plan) {
    for (let i = 0; i <= last; i += 1) {
      if (leg.stop === i && !leg.reason) return rec;
      d = biz(d, gaps());
      const at = stamp(d);
      const isGov = steps[i].type === "government";
      if (leg.stop === i && leg.reason) {
        const before = rec.state;
        rec.state = "Rejected"; rec.step = null; rec.since = d;
        rec.rejections.push({ at, by: actorAt(i), step: steps[i].name, reason: leg.reason, version: `${round}.0`, gov: isGov });
        log(rec, at, actorAt(i), `Rejected at ${steps[i].name}`, before, "Rejected", isGov, leg.reason);
        if (leg === plan[plan.length - 1] || opts.stopAtReject === plan.indexOf(leg)) return rec;
        round += 1;
        d = biz(d, int(1, 3));
        submit("Rejected");
        break;
      }
      if (i === last) {
        log(rec, at, actorAt(i), `Approved at ${steps[i].name}`, rec.state, "Approved", isGov);
        rec.state = "Approved"; rec.step = null; rec.since = d; rec.approvedOn = d;
        return rec;
      }
      log(rec, at, actorAt(i), `Approved at ${steps[i].name}`, rec.state, "In Review", false);
      rec.state = "In Review"; rec.step = i + 1; rec.since = d;
      if (steps[i + 1].type === "government") {
        rec.govSince = d;
        rec.versions[rec.versions.length - 1].gov = true;
        log(rec, at, actorAt(i), "Sent to government", "In Review", "In Review", true);
      }
    }
  }
  return rec;
}
const blank = (o) => ({ ...o, state: "Scheduled", step: null, since: null, submittedOn: null, govSince: null, approvedOn: null, versions: [], rejections: [], audit: [] });

/* Deliverables: 12 TDLs by 20 each */
const DW = workflows[0].steps;
const HOLD_D = ["U-02", "U-01"];
const STATUS_DAY = [8, 12, 19, 22, 26, 5, 20, 11, 27, 14, 25, 18];
const PRODUCT_DAY = [21, 6, 13, 28, 20, 9, 14, 27, 5, 12, 22, 7];
const FY = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06"];
const LATE_PLAN = {
  "T-101": ["scheduled", "rejInternal"], "T-103": ["step1"], "T-105": ["gov", "scheduled"],
  "T-107": ["scheduled", "gov", "rejGov"], "T-108": ["gov"], "T-110": ["scheduled", "submitted", "gov"], "T-111": ["rework"],
};
const SOON_PLAN = ["gov", "submitted", "scheduled", "step1", "gov", "rejGov", "scheduled", "gov", "submitted"];
const NEXT_PLAN = ["scheduled", "gov", "submitted", "scheduled", "step1", "rejInternal", "scheduled", "scheduled", "rework"];
const deliverables = [];
let soonN = 0, nextN = 0, dn = 1000;
tdls.forEach((t, i) => {
  const rows = [];
  FY.forEach((m) => rows.push(["CDRL-01", "Monthly status report", `${m}-${String(STATUS_DAY[i]).padStart(2, "0")}`]));
  ["2026-09", "2026-12", "2027-03", "2027-06"].forEach((m) => rows.push(["CDRL-02", "Quarterly review package", `${m}-${String(15 + i).padStart(2, "0")}`]));
  ["2026-08", "2026-11", "2027-01", "2027-04"].forEach((m) => rows.push([`CDRL-${String(3 + i).padStart(2, "0")}`, t.product, `${m}-${String(PRODUCT_DAY[i]).padStart(2, "0")}`]));
  rows.forEach((r) => { r[2] = onBiz(r[2]); });
  const past = rows.filter((r) => r[2] < AS_OF).sort((a, b) => (a[2] < b[2] ? 1 : -1));
  const plans = new Map();
  (LATE_PLAN[t.id] || []).forEach((p, k) => plans.set(past[k], p));
  rows.sort((a, b) => (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : a[0] < b[0] ? -1 : 1));
  rows.forEach((r) => {
    const [cdrl, name, due] = r;
    dn += 1;
    const rec = blank({ id: `D-${dn}`, title: `${name}, ${monthLabel(due)}`, cdrl, tdl: t.id, due });
    const base = { steps: DW, lead: t.lead, gov: govFor(t.id), holders: HOLD_D };
    let plan = plans.get(r);
    const ahead = (toMs(due) - toMs(AS_OF)) / DAY;
    if (!plan && ahead < 0) plan = "approved";
    if (!plan && ahead <= 14) { plan = SOON_PLAN[soonN % SOON_PLAN.length]; soonN += 1; }
    if (!plan && ahead <= 36) { plan = NEXT_PLAN[nextN % NEXT_PLAN.length]; nextN += 1; }
    if (!plan) plan = "scheduled";
    const quick = () => int(1, 3);
    const drafted = () => {
      const at = stamp(biz(AS_OF, -int(1, 6)));
      rec.versions.push({ v: "0.1", at, by: t.lead, kind: "draft", gov: false });
      log(rec, at, t.lead, "Saved a draft", "Scheduled", "Scheduled", false);
    };
    if (plan === "scheduled") {
      rec.since = "2026-07-01";
      if (ahead < 20) drafted();
    } else if (plan === "approved") {
      const loop = rnd() < 0.13;
      const late = rnd() < 0.11;
      // Try start dates until the approval lands on the wanted side of the due date.
      for (let tries = 0; tries < 400; tries += 1) {
        const r2 = blank({ id: rec.id, title: rec.title, cdrl, tdl: t.id, due });
        const start = biz(due, -int(late ? 3 : 7, loop ? 18 : 12));
        if (rnd() < 0.3) {
          const at = stamp(biz(start, -2));
          r2.versions.push({ v: "0.1", at, by: t.lead, kind: "draft", gov: false });
          log(r2, at, t.lead, "Saved a draft", "Scheduled", "Scheduled", false);
        }
        route(r2, { ...base, start, until: "approved", gaps: quick, rejects: loop ? [{ step: rnd() < 0.5 ? 2 : 0, reason: pick(REASONS) }] : [] });
        const ok = late ? r2.approvedOn > due && r2.approvedOn <= AS_OF : r2.approvedOn <= due;
        if (ok || tries === 399) { Object.assign(rec, r2); break; }
      }
    } else {
      const open = { submitted: 0, step1: 1, gov: 2, rework: 0 }[plan];
      for (let tries = 0; tries < 400; tries += 1) {
        const r2 = blank({ id: rec.id, title: rec.title, cdrl, tdl: t.id, due });
        const start = biz(AS_OF, -int(1, plan === "rework" ? 14 : 13));
        let rejects = [];
        if (plan === "rework") rejects = [{ step: 2, reason: pick(REASONS) }];
        if (plan === "rejGov") rejects = [{ step: 2, reason: pick(REASONS) }];
        if (plan === "rejInternal") rejects = [{ step: 0, reason: pick(REASONS) }];
        route(r2, { ...base, start, until: open, gaps: quick, rejects, stopAtReject: plan.startsWith("rej") ? 0 : undefined });
        if (r2.since <= AS_OF) { Object.assign(rec, r2); break; }
      }
    }
    deliverables.push(rec);
  });
});

/* Travel */
const PLACES = ["Port Ellerby", "Cobalt Ridge", "Harrow Flats", "Lindmere Station", "Orrin Vale", "Kestrel Point"];
const PURPOSES = ["Site survey", "Test support", "Customer review", "Equipment install", "Training delivery", "Calibration visit"];
const TW = workflows[2].steps;
const HOLD_T = ["U-11", "U-04"];
const internal = people.filter((p) => ["lead", "admin", "finance"].includes(p.persona)).map((p) => p.id);
const tars = [];
const TAR_PLAN = [].concat(Array(22).fill("approved"), Array(5).fill("draft"), Array(4).fill("submitted"), Array(2).fill("lead"), Array(3).fill("gov"), Array(2).fill("rejInternal"), Array(2).fill("rejGov"));
TAR_PLAN.forEach((plan, i) => {
  const t = tdls[(i * 5 + 6) % 12];
  const upcoming = plan !== "approved" || i >= 20;
  const depart = upcoming ? onBiz(addDays(AS_OF, int(10, 45))) : onBiz(addDays("2026-08-03", Math.floor(i * 6.8) + int(0, 3)));
  const travelers = [t.lead];
  if (i < 10) travelers.push(pick(internal.filter((p) => p !== t.lead)));
  const rec = blank({ id: `TAR-${501 + i}`, title: `${pick(PURPOSES)}, ${PLACES[i % PLACES.length]}`, tdl: t.id, place: PLACES[i % PLACES.length], travelers, depart, back: biz(depart, int(1, 4)), estimate: int(9, 32) * 100 * travelers.length + int(1, 99) });
  rec.state = "Draft";
  const base = { steps: TW, lead: t.lead, gov: govFor(t.id), holders: HOLD_T, from: "Draft", gaps: () => int(1, 2) };
  if (plan === "draft") {
    const at = stamp(biz(AS_OF, -int(1, 9)));
    rec.since = at.slice(0, 10);
    rec.versions.push({ v: "0.1", at, by: t.lead, kind: "draft", gov: false });
    log(rec, at, t.lead, "Saved a draft", "Draft", "Draft", false);
  } else if (plan === "approved") {
    route(rec, { ...base, start: upcoming ? biz("2026-12-14", int(0, 2)) : biz(depart, -int(12, 16)), until: "approved" });
  } else if (plan === "submitted") {
    route(rec, { ...base, start: biz(AS_OF, -int(1, 8)), until: 0 });
  } else if (plan === "lead") {
    route(rec, { ...base, start: biz("2026-12-28", i % 2), until: 1 });
  } else if (plan === "gov") {
    route(rec, { ...base, start: biz("2026-12-21", int(0, 3)), until: 2 });
  } else {
    route(rec, { ...base, start: biz("2026-12-15", int(0, 4)), until: 0, rejects: [{ step: plan === "rejGov" ? 2 : 0, reason: pick(["Estimate has no lodging line.", "Dates overlap the customer shutdown.", "Purpose does not say which task this supports."]) }], stopAtReject: 0 });
  }
  tars.push(rec);
});

const RW = workflows[3].steps;
const trs = [];
const TR_PLAN = [].concat(Array(17).fill("approved"), Array(2).fill("rejGov"), Array(4).fill("gov"), Array(3).fill("submitted"), Array(4).fill("draft"));
const trips = [];
tars.slice(0, 20).forEach((tar) => tar.travelers.forEach((who) => trips.push({ tar, who })));
trips.sort((a, b) => (a.tar.back < b.tar.back ? -1 : a.tar.back > b.tar.back ? 1 : 0));
trips.forEach(({ tar, who }, i) => {
  const plan = TR_PLAN[i];
  const rec = blank({ id: `TR-${601 + i}`, title: `Trip report, ${tar.place}, ${monthLabel(tar.back)}`, tdl: tar.tdl, tar: tar.id, traveler: who, actual: Math.round((tar.estimate / tar.travelers.length) * (0.86 + rnd() * 0.17)) });
  rec.state = "Draft";
  const base = { steps: RW, lead: who, gov: govFor(tar.tdl), holders: ["U-11"], from: "Draft", gaps: () => int(1, 3) };
  const soonAfter = biz(tar.back, int(2, 5));
  if (plan === "draft") {
    const at = stamp(biz(AS_OF, -int(1, 5)));
    rec.since = at.slice(0, 10);
    rec.versions.push({ v: "0.1", at, by: who, kind: "draft", gov: false });
    log(rec, at, who, "Saved a draft", "Draft", "Draft", false);
  } else if (plan === "approved") route(rec, { ...base, start: soonAfter, until: "approved" });
  else if (plan === "submitted") route(rec, { ...base, start: biz(AS_OF, -int(1, 4)), until: 0 });
  else if (plan === "gov") route(rec, { ...base, start: biz(AS_OF, -int(6, 11)), until: 1 });
  else route(rec, { ...base, start: biz(AS_OF, -int(7, 12)), until: 0, rejects: [{ step: 1, reason: "Report lists findings but no follow up owner." }], stopAtReject: 0 });
  trs.push(rec);
});

/* Subcontractors and vendors. One subcontractor is unmatched on purpose. */
const vendors = ["Fennimoor Fabrication", "Larkwick Instruments", "Copperfen Freight", "Quillanvil Machining", "Saltmere Electronics", "Oakhavel Calibration", "Dunmoray Textiles", "Ternholm Supply Group"].map((name, i) => ({ id: `V-${2001 + i}`, name }));
const subs = ["Fennimoor Fabrication", "Larkwick Instruments", "Copperfen Freight", "Quillanvil Machining", "Saltmere Electronics", "Oakhavel Calibration", "Dunmoray Textiles", "Ternholm Supply"].map((name, i) => ({ id: `S-${301 + i}`, name, vendor: i === 7 ? null : `V-${2001 + i}`, unmatchedSince: i === 7 ? "2026-12-29" : null }));

/* Procurement chains */
const ITEMS = ["Bench power supplies", "Calibration weights", "Weatherproof cases", "Rack shelving", "Signal cables", "Gauge housings", "Drone batteries", "Field tablets", "Thermal chamber rental", "Antenna mounts", "Tide staff markers", "Archive tape drives", "Training kit foam", "Repair guide printing", "Survey stakes", "Timing receivers", "Pier lighting rental", "Spare rotors", "Test load banks", "Mooring hardware", "Label stock", "Cold weather gear", "Map plotter ink", "Oscilloscope rental", "Tool rolls", "Sensor brackets", "Fiber patch panels", "Shipping crates", "Desiccant packs", "Bench vises"];
const CHAIN_STATES = ["ROM submitted", "RIP submitted", "RIP approved", "PO issued", "Invoiced"];
const CHAIN_PLAN = [].concat(Array(6).fill(0), Array(3).fill("fin"), Array(4).fill("gov"), Array(4).fill(2), Array(6).fill(3), Array(7).fill(4));
const chains = CHAIN_PLAN.map((plan, i) => {
  const stuckRom = i === 0, stuckPo = i === 13;
  const t = stuckRom ? tdlById["T-107"] : stuckPo ? tdlById["T-105"] : tdls[(i * 7 + 2) % 12];
  const at = typeof plan === "number" ? plan : 1;
  const cat = i % 3 === 2 ? "O" : "M";
  const amount = int(38, 940) * 100 + int(0, 99);
  const rec = { id: `PC-${701 + i}`, title: ITEMS[i], tdl: t.id, sub: subs[i % 8].id, code: `P-${t.id.slice(2)}-${cat}`, amount, state: CHAIN_STATES[at], step: null, since: null, govSince: null, stages: [], rejections: [], audit: [] };
  const held = stuckRom ? 41 : stuckPo ? 52 : at === 4 ? int(3, 60) : int(2, 27);
  let d = onBiz(addDays(AS_OF, -held));
  if (d > AS_OF) d = biz(d, -1);
  const dates = [];
  if (plan === "gov") {
    rec.govSince = d; rec.since = d;
    d = biz(d, -int(2, 5));
  }
  for (let k = at; k >= 0; k -= 1) { dates[k] = d; d = biz(d, -int(4, 9)); }
  const doer = [t.lead, t.lead, govFor(t.id), "U-09", "U-10"];
  let prev = "Not started";
  dates.forEach((dt, k) => {
    const when = stamp(dt);
    rec.stages.push({ state: CHAIN_STATES[k], at: when, by: doer[k], amount: k === 0 ? Math.round(amount * 1.04) : amount });
    log(rec, when, doer[k], CHAIN_STATES[k], prev, CHAIN_STATES[k], k >= 2);
    if (k === 1) {
      if (at > 1) {
        const mid = stamp(biz(dates[1], 1));
        log(rec, mid, "U-09", "Approved at Finance review", "RIP submitted", "RIP submitted", false);
        log(rec, mid, "U-09", "Sent to government", "RIP submitted", "RIP submitted", true);
        rec.govSince = mid.slice(0, 10);
      } else if (plan === "gov") {
        const mid = stamp(rec.govSince);
        log(rec, mid, "U-09", "Approved at Finance review", "RIP submitted", "RIP submitted", false);
        log(rec, mid, "U-09", "Sent to government", "RIP submitted", "RIP submitted", true);
      }
    }
    prev = CHAIN_STATES[k];
  });
  if (plan === "fin") { rec.step = 0; rec.since = dates[1]; }
  else if (plan === "gov") rec.step = 1;
  else rec.since = dates[at];
  return rec;
});

/* Money. Stored at the lowest level only; every total on screen is added up from here. */
const categories = [
  { id: "L", name: "Labor" }, { id: "T", name: "Long-Distance Travel" },
  { id: "M", name: "Materials and Equipment" }, { id: "O", name: "ODCs" },
];
const codes = [];
tdls.forEach((t) => {
  const n = t.id.slice(2);
  const add = (id, name, cat, level, parent, lo, hi, type) => {
    const rec = { id, name, tdl: t.id, category: cat, level, parent, pm: t.lead, type };
    if (lo) {
      const ceil = int(lo, hi) * 100 + int(1, 99);
      const inv = chains.filter((c) => c.code === id && c.state === "Invoiced").reduce((a, c) => a + c.amount, 0);
      const po = chains.filter((c) => c.code === id && c.state === "PO issued").reduce((a, c) => a + c.amount, 0);
      const bF = Math.round(ceil * (0.95 + rnd() * 0.04)), bB = Math.round(bF * (0.95 + rnd() * 0.035));
      const c1 = Math.max(Math.round(ceil * 1.04), Math.round((inv + po) * 1.6));
      const f1 = Math.round(c1 * (0.76 + rnd() * 0.12));
      const b1 = Math.max(Math.round(f1 * (0.55 + rnd() * 0.17)), inv);
      const e1 = Math.max(Math.round(c1 * (0.93 + rnd() * 0.06)) - b1, po);
      rec.money = {
        BASE: { ceiling: ceil, funded: bF, billed: bB, etc: 0 },
        OY1: { ceiling: c1, funded: f1, billed: b1, etc: e1 },
        OY2: { ceiling: Math.round(c1 * 1.03), funded: 0, billed: 0, etc: 0 },
      };
    }
    codes.push(rec);
  };
  add(`P-${n}-L`, "Labor", "L", 2, null, 0, 0, "Labor");
  add(`P-${n}-L1`, "On site labor", "L", 3, `P-${n}-L`, 5200, 13400, "Labor");
  add(`P-${n}-L2`, "Remote labor", "L", 3, `P-${n}-L`, 2400, 7600, "Labor");
  add(`P-${n}-T`, "Travel", "T", 2, null, 380, 920, "Reimbursable");
  add(`P-${n}-M`, "Materials and equipment", "M", 2, null, 1300, 4100, "Reimbursable");
  add(`P-${n}-O`, "Other direct costs", "O", 2, null, 520, 1900, "Reimbursable");
});
const leaves = codes.filter((c) => c.money);
const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);

// Defect 1: one billed line with no project code.
const unmapped = [{ id: "L-901", desc: "Freight charge, voucher has no project code", period: "OY1", billed: 48317, since: "2026-12-18", mappedTo: null }];
// Defect 2: the contract file and the cost ledger disagree on funding for one TDL.
const FUND_GAP = 125460;
const contractFunding = tdls.map((t) => {
  const of = (p) => sum(leaves.filter((c) => c.tdl === t.id), (c) => c.money[p].funded);
  return { tdl: t.id, BASE: of("BASE"), OY1: of("OY1") + (t.id === "T-107" ? FUND_GAP : 0), OY2: 0 };
});
// Defect 3: one opening balance carried into option year 1 does not match the base year closeout.
const CARRY_GAP = 36000;
const carry = tdls.map((t) => {
  const left = sum(leaves.filter((c) => c.tdl === t.id), (c) => c.money.BASE.funded - c.money.BASE.billed);
  return { tdl: t.id, from: "BASE", to: "OY1", opening: left + (t.id === "T-104" ? CARRY_GAP : 0) };
});
const recon = [
  { id: "R-801", kind: "unmapped", title: "Billed line with no project code", ref: "L-901", tdl: null, scope: "Task order, option year 1", sourceA: "Cost ledger, billed", sourceB: "Project code map, billed", firstSeen: "2026-12-18", lastRefresh: "2027-01-14", owner: "U-09", status: "Open", note: "" },
  { id: "R-802", kind: "funding", title: "Funded amount differs between two sources", ref: "T-107", tdl: "T-107", scope: "T-107, option year 1", sourceA: "Contract file, funded", sourceB: "Cost ledger, funded", firstSeen: "2026-12-28", lastRefresh: "2027-01-14", owner: "U-10", status: "In progress", note: "Asked for the latest funding modification. Waiting on the signed copy." },
  { id: "R-803", kind: "carry", title: "Option year opening balance does not match base year closeout", ref: "T-104", tdl: "T-104", scope: "T-104, base year into option year 1", sourceA: "Option year 1 opening balance", sourceB: "Base year closeout balance", firstSeen: "2026-11-30", lastRefresh: "2027-01-14", owner: "U-02", status: "Open", note: "" },
];

/* Invoices add up to billed, unmapped line included. December is still a draft. */
const invoices = [];
function splitInvoices(period, months, total) {
  let left = total;
  months.forEach((m, k) => {
    const amt = k === months.length - 1 ? left : Math.round((total / months.length) * (0.93 + rnd() * 0.14));
    left -= amt;
    const n = invoices.length + 1;
    const rec = blank({ id: `INV-${String(n).padStart(2, "0")}`, title: `Invoice, ${monthLabel(m + "-01")}`, period, month: m, amount: amt, tdl: null });
    const next = addDays(m + "-28", 8);
    route(rec, { steps: workflows[4].steps, lead: "U-10", gov: "U-14", holders: ["U-10", "U-01"], from: "Draft", start: onBiz(next), until: "approved", gaps: () => int(1, 3) });
    invoices.push(rec);
  });
}
const baseMonths = ["2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"];
splitInvoices("BASE", baseMonths, sum(leaves, (c) => c.money.BASE.billed));
splitInvoices("OY1", ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11"], sum(leaves, (c) => c.money.OY1.billed) + unmapped[0].billed);
{
  const rec = blank({ id: "INV-18", title: "Invoice, Dec 2026", period: "OY1", month: "2026-12", amount: 1204386, tdl: null });
  route(rec, { steps: workflows[4].steps, lead: "U-10", gov: "U-14", holders: ["U-10", "U-01"], from: "Draft", start: "2027-01-08", until: 1, gaps: () => 2 });
  invoices.push(rec);
}

/* Documents. T-112 has none on purpose, to show the empty state. */
const documents = [];
const doc = (name, type, tdl, audience, state, updated, owner, wf) => documents.push({ id: `DOC-${401 + documents.length}`, name, type, tdl, audience, state, updated, owner, ...(wf ? { wf } : {}) });
doc("Task order summary", "Contract", null, "government", "Final", "2026-07-02", "U-01");
doc("Funding modification log", "Contract", null, "internal", "Final", "2026-12-21", "U-09");
doc("Program contact list", "Reference", null, "internal", "Draft", "2027-01-05", "U-01");
workflows.forEach((w) => doc(`${w.name} template`, "Template", null, "internal", "Final", "2026-07-10", "U-02", w.id));
tdls.slice(0, 11).forEach((t, i) => {
  doc(`${t.name} work plan`, "Plan", t.id, "external", "Final", addDays("2026-07-14", i * 3), t.lead);
  doc(`${t.name} kickoff minutes`, "Minutes", t.id, "government", "Final", addDays("2026-07-21", i * 2), t.lead);
  doc(`${t.name} risk notes`, "Notes", t.id, "internal", i % 3 === 0 ? "Draft" : "Final", addDays("2026-11-20", i * 4), t.lead);
});
// Drafts meant for outside readers. They prove that a draft stays inside until it is final.
doc("Bench move schedule", "Plan", "T-107", "external", "Draft", "2027-01-11", "U-03");
doc("Bench test safety brief", "Notes", "T-107", "government", "Draft", "2027-01-12", "U-03");

/* Small lists */
const announcements = [
  { id: "AN-1", at: "2027-01-13", by: "U-01", audience: "internal", title: "Travel approvals are paused", body: "Both reviewer roles on the TAR workflow are empty. Requests will wait at the Travel step until they are filled." },
  { id: "AN-2", at: "2027-01-08", by: "U-09", audience: "internal", title: "December invoice is in review", body: "Send late December charges to finance before the invoice goes to the government." },
];
const actionItems = [
  { id: "AI-1", title: "Confirm who can cover the invoice finance check", owner: "U-01", by: "U-09", since: "2027-01-11", state: "Open" },
  { id: "AI-2", title: "Send bench test dates for the next acceptance report", owner: "U-03", by: "U-01", since: "2027-01-12", state: "Open" },
  { id: "AI-3", title: "Share the option year 1 forecast assumptions", owner: "U-09", by: "U-01", since: "2027-01-07", state: "Open" },
];
const seen = (tdl) => deliverables.filter((d) => d.tdl === tdl && d.govSince && d.state === "Approved").sort((a, b) => (a.approvedOn < b.approvedOn ? 1 : -1));
const requests = [
  { id: "RQ-1", person: "U-16", record: seen("T-107")[0].id, tdl: "T-107", askedBy: "U-03", since: "2027-01-06", question: "Do the bench dates in this report still work for your team?", state: "Open", answer: "" },
  { id: "RQ-2", person: "U-16", record: seen("T-107")[1].id, tdl: "T-107", askedBy: "U-03", since: "2027-01-12", question: "Is the training room list on page 4 complete?", state: "Open", answer: "" },
  { id: "RQ-3", person: "U-17", record: seen("T-101")[0].id, tdl: "T-101", askedBy: "U-03", since: "2027-01-08", question: "Can you confirm the sensor access hours?", state: "Open", answer: "" },
];
const invites = [
  { id: "IV-1", person: "U-16", tdl: "T-107", state: "Active", sent: "2026-07-20", accepted: "2026-07-22" },
  { id: "IV-2", person: "U-17", tdl: "T-101", state: "Active", sent: "2026-08-03", accepted: "2026-08-04" },
  { id: "IV-3", person: "U-18", tdl: "T-110", state: "Sent, waiting for reply", sent: "2027-01-06", accepted: null },
];
const importExceptions = [{ id: "IX-1", title: "Import row 118 has no due date", detail: "Row was held back and is not in the deliverables list. Add a due date and import it again.", since: "2027-01-07" }];
const training = { owner: "U-02", since: "2026-07-06" };
const rules = { dueSoonDays: 14, stuckDays: 30, trailingDays: 90, cycleTargetDays: 15, onTimeTarget: 90, burnWatch: 95, lateForAtRisk: 3, changeFeedDays: 7, openItemAgeLimit: 14 };

/* V2 additions. All worked out by rule, after everything else, so V1 records keep their IDs and values. */
// Org: who sits where and who they answer to.
const ORG = { "U-01": ["Program office", null], "U-02": ["Program office", "U-01"], "U-09": ["Finance", "U-01"], "U-10": ["Finance", "U-09"], "U-11": ["Finance", "U-09"] };
people.forEach((p) => {
  const [team, boss] = ORG[p.id] || (p.persona === "lead" ? ["Delivery", "U-01"] : p.persona === "gov" ? ["Government", null] : ["Stakeholders", null]);
  p.team = team; p.reportsTo = boss;
});
// Workshare: the part of a TDL each subcontractor carries. A subcontractor works where it has a chain.
const workshare = [];
subs.forEach((sub, i) => tdls.forEach((t, k) => {
  if (chains.some((c) => c.sub === sub.id && c.tdl === t.id)) workshare.push({ id: `WS-${workshare.length + 1}`, sub: sub.id, tdl: t.id, pct: 4 + ((i * 5 + k * 3) % 11) });
}));
// Last visit, so What changed has a starting line for each persona.
const visits = { admin: "2027-01-12 17:30", lead: "2027-01-12 17:30", finance: "2027-01-11 17:30", gov: "2027-01-11 17:30", external: "2027-01-08 17:30" };
// Breaks, documents, workflows, and subcontractors get a history too, so a change to any of them can be shown.
const hist = (rec, at, actor, action, before, after, noteText, gov) => { rec.audit = rec.audit || []; log(rec, at, actor, action, before, after, gov, noteText); };
recon.forEach((b) => hist(b, `${b.firstSeen} 09:10`, b.owner, "Found the break", "None", "Open"));
hist(recon[1], "2027-01-13 14:22", "U-10", "Added a note", "Open", "In progress", recon[1].note);
documents.forEach((d, i) => hist(d, `${d.updated} ${String(9 + (i % 7)).padStart(2, "0")}:${String((i * 13) % 60).padStart(2, "0")}`, d.owner, d.state === "Final" ? "Published it" : "Saved a draft", d.state === "Final" ? "Draft" : "None", d.state, "", d.state === "Final" && d.audience !== "internal"));
workflows.forEach((w) => { w.audit = []; });
hist(workflows[2], `${ROLES_CLEARED} 09:05`, "U-01", "Cleared the Travel step", "Assigned", "Empty", "The contact list was rebuilt and the holder moved off the task order workflow.");
hist(workflows[2], `${ROLES_CLEARED} 09:06`, "U-01", "Cleared the Project Lead step", "Assigned", "Empty", "The contact list was rebuilt and the holder moved off the task order workflow.");
subs.forEach((x) => { x.audit = []; });
hist(subs[7], "2026-12-29 10:40", "U-09", "Could not match a Vendor ID", "None", "Unmatched");

// The Map is a snapshot by design. These are the counts on the day it was taken, replayed from the history.
const SNAP = "2027-01-12";
const openOn = (r) => r.audit.some((a) => a.at.slice(0, 10) <= SNAP) && !(r.approvedOn && r.approvedOn <= SNAP);
const snapshot = { asOf: SNAP, tdls: tdls.map((t) => {
  const notDone = deliverables.filter((d) => d.tdl === t.id && !(d.approvedOn && d.approvedOn <= SNAP));
  return { tdl: t.id, late: notDone.filter((d) => d.due < SNAP).length, soon: notDone.filter((d) => d.due >= SNAP && (toMs(d.due) - toMs(SNAP)) / DAY <= 14).length, tars: tars.filter((r) => r.tdl === t.id && openOn(r)).length, trs: trs.filter((r) => r.tdl === t.id && openOn(r)).length };
}) };
// Purchases closed before this queue began. Days spent on each leg, for the cycle views.
const purchaseHistory = [];
["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"].forEach((m, i) => {
  for (let k = 0; k < 6; k += 1) purchaseHistory.push({ tdl: tdls[(i * 5 + k * 7) % 12].id, month: m, closed: onBiz(`${m}-${String(3 + k * 4).padStart(2, "0")}`), romToRip: 7 + ((i * 3 + k * 5) % 9) + (k === 5 ? 9 : 0), ripToApproval: 9 + ((i * 4 + k * 3) % 11) + (i > 3 ? 4 : 0), approvalToPo: 3 + ((i * 2 + k * 3) % 6) + (k === 2 && i === 4 ? 14 : 0) });
});

const program = { name: "Meridian Task Order", asOf: AS_OF, period: "OY1", contractFileAsOf: "2027-01-12", ledgerAsOf: "2027-01-14", invoicesAsOf: "2027-01-14" };

const out = { program, rules, periods: PERIODS, personas, people, customers, tdls: tdls.map(({ product, ...t }) => t), workflows, deliverables, tars, trs, vendors, subs, chains, categories, codes, unmapped, contractFunding, carry, recon, invoices, documents, announcements, actionItems, requests, invites, importExceptions, training, workshare, visits, snapshot, purchaseHistory };
let text = "// Generated by scripts/make-seed.js. Invented data only: every name, code, and figure here is made up.\n// This is the one seed file. Every screen reads from it.\nvar GROUND_SEED = {\n";
for (const [k, v] of Object.entries(out)) {
  text += Array.isArray(v) ? `${k}: [\n${v.map((r) => JSON.stringify(r)).join(",\n")}\n],\n` : `${k}: ${JSON.stringify(v)},\n`;
}
text += "};\nif (typeof module !== \"undefined\") module.exports = GROUND_SEED;\n";
const target = process.argv[2] || path.join(__dirname, "..", "data", "seed.js");
fs.writeFileSync(target, text);
