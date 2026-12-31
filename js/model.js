// All rules live here: who sees what, how records move, how numbers are counted.
// No screen code. Runs in the browser and in Node, so the checks test the same code the page uses.
(function (root) {
  "use strict";

  const DAY = 86400000;
  const ms = (d) => Date.parse(String(d).slice(0, 10) + "T00:00:00Z");
  const days = (from, to) => Math.round((ms(to) - ms(from)) / DAY);
  const addDays = (d, n) => new Date(ms(d) + n * DAY).toISOString().slice(0, 10);
  const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dateText = (d) => `${MON[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}, ${d.slice(0, 4)}`;
  const clone = (x) => JSON.parse(JSON.stringify(x));

  const TYPES = { deliverable: "deliverables", tar: "tars", tr: "trs", chain: "chains", invoice: "invoices" };
  const CHAIN_STATES = ["ROM submitted", "RIP submitted", "RIP approved", "PO issued", "Invoiced"];
  const SELECTIONS = {
    exercised: { label: "Exercised to date", periods: ["BASE", "OY1"] },
    BASE: { label: "Base year", periods: ["BASE"] },
    OY1: { label: "Option year 1", periods: ["OY1"] },
    OY2: { label: "Option year 2, not exercised", periods: ["OY2"] },
  };
  const isTerminal = (r) => r.state === "Approved" || r.state === "Invoiced";

  /* State: a copy of the seed plus the changes made in this browser */

  function create(seed, actions) {
    const s = clone(seed);
    s.log = [];
    s.skipped = 0;
    (Array.isArray(actions) ? actions : []).forEach((a) => {
      let r;
      try { r = apply(s, a); } catch (e) { r = { ok: false }; }
      if (!r.ok) s.skipped += 1;
    });
    return s;
  }

  const find = (s, type, id) => (Object.prototype.hasOwnProperty.call(TYPES, type) ? s[TYPES[type]].find((r) => r.id === id) : undefined);
  const workflowFor = (s, type) => s.workflows.find((w) => w.type === type);
  const tdlOf = (s, id) => s.tdls.find((t) => t.id === id);

  function govPerson(s, step, tdlId) {
    if (step.assignee !== "customer") return step.assignee;
    const t = tdlOf(s, tdlId);
    return t ? s.customers.find((c) => c.id === t.customer).approver : null;
  }
  function stepPerson(s, step, tdlId) {
    return step.type === "government" ? govPerson(s, step, tdlId) : step.assignee;
  }

  // Who has the record right now. person is null when nobody does.
  function holder(s, type, r) {
    if (isTerminal(r)) return { person: null, done: true };
    if (r.step !== null && r.step !== undefined) {
      const wf = workflowFor(s, type);
      const st = wf.steps[r.step];
      return { person: stepPerson(s, st, r.tdl), role: st.name, step: st, wf };
    }
    if (type === "tr") return { person: r.traveler, role: "Traveler" };
    if (type === "invoice") return { person: workflowFor(s, "invoice").steps[0].assignee, role: "Finance check" };
    if (type === "chain" && r.state === "RIP approved") return { person: workflowFor(s, "chain").steps[0].assignee, role: "Issues the PO" };
    if (type === "chain" && r.state === "PO issued") return { person: workflowFor(s, "invoice").steps[0].assignee, role: "Records the invoice" };
    return { person: tdlOf(s, r.tdl).lead, role: "TDL lead" };
  }

  function canReview(s, type, r, personId) {
    if (r.step === null || r.step === undefined || isTerminal(r)) return false;
    const st = workflowFor(s, type).steps[r.step];
    if (stepPerson(s, st, r.tdl) === personId) return true;
    return st.type === "internal" && !st.pinned && st.backup === personId;
  }

  /* Changes. Each returns { ok, error }. Nothing is changed unless ok. */

  function when(s) {
    // Stamps start after the last seeded one and stop at 23:59, so history never runs backward.
    const n = Math.min(419, s.log.length);
    return `${s.program.asOf} ${String(17 + Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  }
  function note(s, r, actor, action, before, after, gov, text) {
    const e = { at: when(s), actor, action, before, after, gov: !!gov };
    if (text) e.note = text;
    r.audit.push(e);
  }
  const personaOf = (s, id) => (s.people.find((p) => p.id === id) || {}).persona;
  const no = (error) => ({ ok: false, error });

  function enterStep(s, type, r, i, actor) {
    const wf = workflowFor(s, type);
    let skipped = null;
    // A step that is not required and has nobody in it is passed over.
    while (i < wf.steps.length && !wf.steps[i].required && !stepPerson(s, wf.steps[i], r.tdl)) {
      note(s, r, actor, `Skipped ${wf.steps[i].name}, not required and empty`, r.state, r.state, false);
      skipped = r.audit[r.audit.length - 1];
      i += 1;
    }
    if (i >= wf.steps.length) return finish(s, type, r, actor, false);
    const before = r.state;
    if (type !== "chain") r.state = i === 0 ? "Submitted" : "In Review";
    if (skipped) skipped.after = r.state;
    r.step = i;
    r.since = s.program.asOf;
    if (wf.steps[i].type === "government") {
      r.govSince = s.program.asOf;
      if (r.versions && r.versions.length) r.versions[r.versions.length - 1].gov = true;
      note(s, r, actor, "Sent to government", before, r.state, true);
    }
    return undefined;
  }
  function finish(s, type, r, actor, gov) {
    const before = r.state;
    r.state = type === "chain" ? "RIP approved" : "Approved";
    r.step = null;
    r.since = s.program.asOf;
    if (type === "chain") r.stages.push({ state: r.state, at: when(s), by: actor, amount: r.amount });
    else r.approvedOn = s.program.asOf;
    note(s, r, actor, type === "chain" ? "RIP approved" : "Final approval recorded", before, r.state, gov);
  }

  const DO = {
    submit(s, a) {
      const r = find(s, a.type, a.id);
      if (!r || !["deliverable", "tar", "tr"].includes(a.type)) return no("That record cannot be submitted.");
      if (!["Scheduled", "Draft", "Rejected"].includes(r.state)) return no("That record is already submitted.");
      if (holder(s, a.type, r).person !== a.who) return no("Only the person who holds it can submit it.");
      const before = r.state;
      const n = r.versions.filter((v) => v.kind === "submitted").length + 1;
      r.versions.push({ v: `${n}.0`, at: when(s), by: a.who, kind: "submitted", gov: false });
      note(s, r, a.who, n === 1 ? "Submitted" : "Resubmitted", before, "Submitted", false);
      if (!r.submittedOn) r.submittedOn = s.program.asOf;
      r.state = "Submitted";
      enterStep(s, a.type, r, 0, a.who);
      return { ok: true };
    },
    approve(s, a) {
      const list = (a.ids || []).map((id) => find(s, a.type, id));
      if (!list.length || list.some((r) => !r)) return no("Pick at least one record.");
      if (new Set(a.ids).size !== a.ids.length) return no("The same record is listed twice.");
      if (list.some((r) => !canReview(s, a.type, r, a.who))) return no("One or more of these are not waiting on you.");
      if (list.some((r) => r.step !== list[0].step || r.state !== list[0].state)) return no("Bulk approve needs items in the same state and step.");
      const st = workflowFor(s, a.type).steps[list[0].step];
      if (st.signature && !String(a.signature || "").trim()) return no("This step needs a signature.");
      list.forEach((r) => {
        const i = r.step;
        const wf = workflowFor(s, a.type);
        const isGov = st.type === "government";
        const last = i === wf.steps.length - 1;
        note(s, r, a.who, `Approved at ${st.name}`, r.state, last ? (a.type === "chain" ? "RIP approved" : "Approved") : (a.type === "chain" ? r.state : "In Review"), isGov, st.signature ? `Signed: ${String(a.signature).trim().slice(0, 80)}` : "");
        if (last) finish(s, a.type, r, a.who, isGov);
        else enterStep(s, a.type, r, i + 1, a.who);
      });
      return { ok: true, count: list.length };
    },
    reject(s, a) {
      const r = find(s, a.type, a.id);
      if (!r || !canReview(s, a.type, r, a.who)) return no("This is not waiting on you.");
      const reason = String(a.reason || "").trim().slice(0, 500);
      if (!reason) return no("Say why, so the next person can fix it.");
      const st = workflowFor(s, a.type).steps[r.step];
      const isGov = st.type === "government";
      const before = r.state;
      r.state = a.type === "chain" ? "ROM submitted" : "Rejected";
      r.step = null;
      r.since = s.program.asOf;
      const v = r.versions && r.versions.length ? r.versions[r.versions.length - 1].v : "";
      r.rejections.push({ at: when(s), by: a.who, step: st.name, reason, version: v, gov: isGov });
      note(s, r, a.who, `Rejected at ${st.name}`, before, r.state, isGov, reason);
      return { ok: true };
    },
    advanceChain(s, a) {
      const r = find(s, "chain", a.id);
      if (!r) return no("No such chain.");
      const at = CHAIN_STATES.indexOf(r.state);
      if (at === 1 || at === 4) return no("This chain does not move that way.");
      if (holder(s, "chain", r).person !== a.who) return no("Only the person who holds it can move it.");
      const before = r.state;
      r.state = CHAIN_STATES[at + 1];
      r.since = s.program.asOf;
      r.stages = r.stages.filter((x) => CHAIN_STATES.indexOf(x.state) <= at);
      r.stages.push({ state: r.state, at: when(s), by: a.who, amount: r.amount });
      note(s, r, a.who, r.state, before, r.state, at >= 2);
      if (r.state === "RIP submitted") enterStep(s, "chain", r, 0, a.who);
      return { ok: true };
    },
    editStep(s, a) {
      if (personaOf(s, a.who) !== "admin") return no("Only program admins change workflows.");
      const wf = s.workflows.find((w) => w.id === a.wf);
      const st = wf && wf.steps[a.step];
      if (!st) return no("No such step.");
      const p = a.patch || {};
      const internalPeople = s.people.filter((x) => !["gov", "external"].includes(x.persona)).map((x) => x.id);
      for (const k of ["required", "signature", "editInPlace", "actEarly", "pinned"]) {
        if (k in p && typeof p[k] !== "boolean") return no("That setting is on or off.");
      }
      for (const k of ["assignee", "backup"]) {
        if (k in p && st.type === "government") return no("Government reviewers follow the customer, not this screen.");
        if (k in p && p[k] !== null && !internalPeople.includes(p[k])) return no("Pick someone on the internal team.");
      }
      if (st.type === "government" && p.required === false) return no("A government step is always required.");
      const next = { ...st, ...p };
      if (next.assignee && next.assignee === next.backup) return no("The backup has to be a different person.");
      if (next.pinned && !next.assignee) return no("Pick a person before pinning the step.");
      const had = st.assignee;
      ["required", "signature", "editInPlace", "actEarly", "pinned", "assignee", "backup"].forEach((k) => { if (k in p) st[k] = p[k]; });
      if (!st.assignee && had) { st.unassignedSince = s.program.asOf; st.lastHolder = had; }
      if (st.assignee) { delete st.unassignedSince; delete st.lastHolder; }
      const label = (id) => (id ? s.people.find((x) => x.id === id).name : "Empty");
      if ("assignee" in p && (p.assignee || null) !== (had || null)) note(s, wf, a.who, `${st.assignee ? "Filled" : "Cleared"} the ${st.name}`, label(had), label(st.assignee), false);
      else note(s, wf, a.who, `Changed the ${st.name}`, "Saved", "Saved", false);
      if (st.backup) delete st.noBackupSince;
      else if (!st.noBackupSince) st.noBackupSince = s.program.asOf;
      if (!st.required && !st.assignee) {
        s[TYPES[wf.type]].filter((r) => r.step === a.step && !isTerminal(r)).forEach((r) => enterStep(s, wf.type, r, a.step, a.who));
      }
      return { ok: true };
    },
    mapMoney(s, a) {
      const b = s.recon.find((x) => x.id === a.id && x.kind === "unmapped");
      if (!b || !["admin", "finance"].includes(personaOf(s, a.who))) return no("Only finance or an admin can map money.");
      const line = s.unmapped.find((u) => u.id === b.ref);
      const code = s.codes.find((c) => c.id === a.code && c.money);
      if (!code) return no("Pick a project code.");
      if (line.mappedTo) return no("This line is already mapped.");
      line.mappedTo = code.id;
      code.money[line.period].billed += line.billed;
      code.money[line.period].etc = Math.max(0, code.money[line.period].etc - line.billed);
      b.status = "Resolved"; b.resolvedOn = s.program.asOf; b.tdl = code.tdl;
      b.note = `Mapped to ${code.id}.` + (a.note ? ` ${String(a.note).slice(0, 300)}` : "");
      note(s, b, a.who, "Settled the break", "Open", "Resolved", false, b.note);
      return { ok: true };
    },
    resolveBreak(s, a) {
      const b = s.recon.find((x) => x.id === a.id);
      if (!b || b.status === "Resolved" || b.kind === "unmapped") return no("Nothing to settle here.");
      if (!["admin", "finance"].includes(personaOf(s, a.who))) return no("Only finance or an admin can settle this.");
      const text = String(a.note || "").trim().slice(0, 300);
      if (!text) return no("Say how you know which source is right.");
      if (!["A", "B"].includes(a.keep)) return no("Pick the source that is right.");
      const gap = breakValues(s, b);
      if (b.kind === "funding") {
        if (a.keep === "A") s.codes.find((c) => c.tdl === b.tdl && c.money).money.OY1.funded += gap.a - gap.b;
        else s.contractFunding.find((f) => f.tdl === b.tdl).OY1 -= gap.a - gap.b;
      } else {
        // The closeout balance is money already spent or left, so the opening balance is what moves.
        if (a.keep === "A") return no("The base year is closed. Correct the opening balance instead.");
        s.carry.find((c) => c.tdl === b.tdl).opening = gap.b;
      }
      b.status = "Resolved"; b.resolvedOn = s.program.asOf; b.note = text;
      note(s, b, a.who, "Settled the break", "Open", "Resolved", false, text);
      return { ok: true };
    },
    noteBreak(s, a) {
      const b = s.recon.find((x) => x.id === a.id);
      if (!b || !["admin", "finance"].includes(personaOf(s, a.who))) return no("Only finance or an admin can add notes here.");
      const text = String(a.note || "").trim().slice(0, 300);
      if (!text) return no("Write a note first.");
      b.note = text;
      const was = b.status;
      if (b.status === "Open") b.status = "In progress";
      note(s, b, a.who, "Added a note", was, b.status, false, text);
      return { ok: true };
    },
    matchSub(s, a) {
      const sub = s.subs.find((x) => x.id === a.id);
      if (!sub || !["admin", "finance"].includes(personaOf(s, a.who))) return no("Only finance or an admin can match vendors.");
      if (!s.vendors.some((v) => v.id === a.vendor)) return no("Pick a vendor ID.");
      if (s.subs.some((x) => x.vendor === a.vendor && x.id !== sub.id)) return no("That vendor ID already belongs to another subcontractor.");
      note(s, sub, a.who, "Matched a Vendor ID", sub.vendor || "Unmatched", a.vendor, false);
      sub.vendor = a.vendor; sub.unmatchedSince = null;
      return { ok: true };
    },
    respond(s, a) {
      const q = s.requests.find((x) => x.id === a.id);
      if (!q || q.person !== a.who || q.state !== "Open") return no("This question is not waiting on you.");
      const text = String(a.text || "").trim().slice(0, 500);
      if (!text) return no("Write a response first.");
      q.state = "Answered"; q.answer = text; q.answeredOn = s.program.asOf;
      const r = find(s, "deliverable", q.record);
      note(s, r, a.who, "Stakeholder responded", r.state, r.state, true, text);
      return { ok: true };
    },
    doneAction(s, a) {
      const x = s.actionItems.find((i) => i.id === a.id);
      if (!x || x.owner !== a.who || x.state !== "Open") return no("This is not yours to close.");
      x.state = "Done";
      return { ok: true };
    },
  };

  function apply(s, a) {
    if (!a || !Object.prototype.hasOwnProperty.call(DO, a.do) || !s.people.some((p) => p.id === a.who)) return no("Unknown change.");
    const r = DO[a.do](s, a);
    if (r.ok) s.log.push(a);
    return r;
  }

  /* Money */

  function breakValues(s, b) {
    if (b.kind === "unmapped") {
      const mapped = sum(s.codes.filter((c) => c.money), (c) => c.money.BASE.billed + c.money.OY1.billed);
      const loose = sum(s.unmapped.filter((u) => !u.mappedTo), (u) => u.billed);
      return { a: mapped + loose, b: mapped, delta: loose };
    }
    if (b.kind === "funding") {
      const a = s.contractFunding.find((f) => f.tdl === b.tdl).OY1;
      const l = sum(s.codes.filter((c) => c.tdl === b.tdl && c.money), (c) => c.money.OY1.funded);
      return { a, b: l, delta: a - l };
    }
    const open = s.carry.find((c) => c.tdl === b.tdl).opening;
    const left = closeout(s, b.tdl);
    return { a: open, b: left, delta: open - left };
  }
  function closeout(s, tdl) {
    return sum(s.codes.filter((c) => c.tdl === tdl && c.money), (c) => c.money.BASE.funded - c.money.BASE.billed);
  }
  // Every break in the data, found fresh, so the queue can be checked against it.
  function findBreaks(s) {
    const out = [];
    s.unmapped.filter((u) => !u.mappedTo).forEach((u) => out.push({ kind: "unmapped", ref: u.id, delta: u.billed }));
    s.contractFunding.forEach((f) => ["BASE", "OY1"].forEach((p) => {
      const l = sum(s.codes.filter((c) => c.tdl === f.tdl && c.money), (c) => c.money[p].funded);
      if (l !== f[p]) out.push({ kind: "funding", ref: f.tdl, delta: f[p] - l });
    }));
    s.carry.forEach((c) => {
      const left = closeout(s, c.tdl);
      if (left !== c.opening) out.push({ kind: "carry", ref: c.tdl, delta: c.opening - left });
    });
    return out;
  }

  const emptyMoney = () => ({ ceiling: 0, funded: 0, billed: 0, etc: 0, commitments: 0 });
  function addUp(s, leaves, sel) {
    const m = emptyMoney();
    const periods = SELECTIONS[sel].periods;
    leaves.forEach((c) => periods.forEach((p) => {
      ["ceiling", "funded", "billed", "etc"].forEach((k) => { m[k] += c.money[p][k]; });
    }));
    // Open commitments are purchase orders issued and not yet invoiced. All of them sit in option year 1.
    if (periods.includes("OY1")) {
      const ids = new Set(leaves.map((c) => c.id));
      m.commitments = sum(s.chains.filter((c) => c.state === "PO issued" && ids.has(c.code)), (c) => c.amount);
    }
    return finishMoney(m);
  }
  function finishMoney(m) {
    m.eac = m.billed + m.etc;
    m.delta = m.ceiling - m.eac;
    m.burn = m.funded ? (m.billed / m.funded) * 100 : null;
    return m;
  }
  function leavesUnder(s, code) {
    return code.money ? [code] : s.codes.filter((c) => c.parent === code.id && c.money);
  }
  // Category rows, their project codes, the unmapped row, and the total. Filters narrow the codes first.
  function moneyTable(s, sel, keep) {
    const ok = keep || (() => true);
    const cats = s.categories.map((cat) => {
      const tops = s.codes.filter((c) => c.category === cat.id && !c.parent && ok(c));
      const rows = tops.map((c) => ({ code: c, m: addUp(s, leavesUnder(s, c), sel), kids: s.codes.filter((k) => k.parent === c.id).map((k) => ({ code: k, m: addUp(s, [k], sel) })) }));
      return { cat, rows, m: addUp(s, tops.flatMap((c) => leavesUnder(s, c)), sel) };
    });
    const loose = keep ? [] : s.unmapped.filter((u) => !u.mappedTo && SELECTIONS[sel].periods.includes(u.period));
    const un = emptyMoney();
    un.billed = sum(loose, (u) => u.billed);
    finishMoney(un);
    const total = emptyMoney();
    [...cats.map((c) => c.m), un].forEach((m) => Object.keys(total).forEach((k) => { total[k] += m[k]; }));
    return { cats, unmapped: { lines: loose, m: un }, total: finishMoney(total) };
  }
  function moneyGlance(s) {
    const leaves = s.codes.filter((c) => c.money);
    const all = (k, ps) => sum(leaves, (c) => sum(ps, (p) => c.money[p][k]));
    const contract = sum(s.contractFunding, (f) => f.BASE + f.OY1);
    const ledger = all("funded", ["BASE", "OY1"]);
    const invoiced = sum(s.invoices.filter((i) => i.state === "Approved"), (i) => i.amount), billed = moneyTable(s, "exercised").total.billed;
    return {
      billed, pending: invoiced - billed,
      negotiated: all("ceiling", ["BASE", "OY1", "OY2"]), exercised: all("ceiling", ["BASE", "OY1"]),
      contract, ledger, delta: contract - ledger,
      invoiced,
    };
  }

  /* What one persona may see. Every screen, export, count, and search result starts here. */

  const isGovStep = (s, type, r) => r.step !== null && r.step !== undefined && workflowFor(s, type).steps[r.step].type === "government";

  // The government side of a record: nothing before it was sent, nothing about internal steps.
  function outside(s, type, r) {
    if (!r.govSince) return null;
    const o = clone(r);
    o.audit = r.audit.filter((a) => a.gov).map(clone);
    // Outside readers see when a version reached them, not when the lead first saved it.
    const sent = o.audit.filter((a) => a.action === "Sent to government");
    if (r.versions) o.versions = r.versions.filter((v) => v.gov).map((x, i) => ({ ...x, at: sent[i] ? sent[i].at : r.govSince }));
    o.rejections = r.rejections.filter((x) => x.gov).map(clone);
    o.since = o.audit.length ? o.audit[o.audit.length - 1].at.slice(0, 10) : r.govSince;
    const first = sent[0];
    o.submittedOn = first ? first.at.slice(0, 10) : r.govSince;
    if (type === "chain") {
      const back = CHAIN_STATES.indexOf(r.state) < 1 || (r.state === "RIP submitted" && !isGovStep(s, type, r));
      if (back && !o.rejections.length) return null;
      o.stages = r.stages.filter((x) => CHAIN_STATES.indexOf(x.state) >= 1).map((x) => ({ ...x }));
      if (o.stages[0] && o.stages[0].state === "RIP submitted") { o.stages[0].at = o.submittedOn; o.stages[0].by = null; }
      if (back) { o.state = "RIP rejected"; o.step = null; }
      delete o.code;
      return o;
    }
    if (r.state === "Approved") return o;
    if (isGovStep(s, type, r)) { o.state = "In Review"; return o; }
    // Sent back by government. Rework inside the team is not shown.
    o.state = "Rejected"; o.step = null;
    return o;
  }

  function view(s, personaId) {
    const persona = s.personas.find((p) => p.id === personaId) || s.personas[0];
    const person = s.people.find((p) => p.id === persona.person);
    const internal = !["gov", "external"].includes(persona.id);
    const scoped = persona.id === "external" ? s.invites.filter((i) => i.person === person.id && i.state === "Active").map((i) => i.tdl) : null;
    const inScope = (r) => !scoped || scoped.includes(r.tdl);
    const cut = (type) => {
      const list = s[TYPES[type]];
      if (internal) return list;
      return list.filter(inScope).map((r) => outside(s, type, r)).filter(Boolean);
    };
    const v = {
      s, persona, person, internal, asOf: s.program.asOf, rules: s.rules, program: s.program,
nav: internal ? ["today", "map", "work", "money", "admin"] : persona.id === "gov" ? ["today", "map", "work", "money"] : ["today", "map", "work"],
      tdls: scoped ? s.tdls.filter((t) => scoped.includes(t.id)) : s.tdls,
      deliverables: cut("deliverable"),
      tars: persona.id === "external" ? [] : cut("tar"),
      trs: persona.id === "external" ? [] : cut("tr"),
      chains: persona.id === "external" ? [] : cut("chain"),
      invoices: persona.id === "external" ? [] : cut("invoice"),
      workshare: s.workshare.filter((x) => persona.id !== "external" && inScope(x)),
      documents: s.documents.map((d) => (internal ? d : { ...d, audit: d.audit.filter((a) => a.gov) })).filter((d) => internal || (d.state === "Final" && (persona.id === "gov" ? d.audience !== "internal" : d.audience === "external" && scoped.includes(d.tdl)))),
      codes: internal ? s.codes : [],
      recon: internal ? s.recon : [],
      workflows: internal ? s.workflows : [],
      vendors: internal ? s.vendors : [],
      announcements: internal ? s.announcements : [],
      actionItems: s.actionItems.filter((a) => internal && a.owner === person.id && a.state === "Open"),
      requests: s.requests.filter((q) => internal || (persona.id === "external" && q.person === person.id)),
      importExceptions: internal ? s.importExceptions : [],
      invites: internal ? s.invites : [],
    };
    const subIds = new Set(v.chains.map((c) => c.sub).concat(persona.id === "external" ? [] : v.workshare.map((x) => x.sub)));
    v.subs = internal ? s.subs : s.subs.filter((x) => subIds.has(x.id)).map((x) => ({ id: x.id, name: x.name, audit: [] }));
    if (internal) v.people = s.people;
    else {
      const seen = new Set([person.id]);
      v.tdls.forEach((t) => { seen.add(t.lead); seen.add(s.customers.find((c) => c.id === t.customer).approver); });
      v.trs.forEach((r) => seen.add(r.traveler));
      v.tars.forEach((r) => r.travelers.forEach((p) => seen.add(p)));
      v.people = s.people.filter((p) => seen.has(p.id));
    }
    v.customers = s.customers.filter((c) => v.tdls.some((t) => t.customer === c.id));
    if (persona.id !== "external") {
      const g = moneyGlance(s);
      v.money = internal ? g : { negotiated: g.negotiated, exercised: g.exercised, contract: g.contract, invoiced: g.invoiced };
    }
    return v;
  }

  /* Flags and counts */

  const isLate = (v, d) => !isTerminal(d) && d.due < v.asOf;
  const isSoon = (v, d) => !isTerminal(d) && d.due >= v.asOf && days(v.asOf, d.due) <= v.rules.dueSoonDays;
  const isStuck = (v, c) => !isTerminal(c) && days(c.since, v.asOf) > v.rules.stuckDays;
  const age = (v, r) => (r.since ? Math.max(0, days(r.since, v.asOf)) : 0);
  const yourReview = (v, type, r) => {
    if (r.step === null || r.step === undefined || isTerminal(r)) return false;
    return stepPerson(v.s, workflowFor(v.s, type).steps[r.step], r.tdl) === v.person.id;
  };

  const FILTERS = [
    ["lateOrSoon", "Late or Due Soon", (v, d) => isLate(v, d) || isSoon(v, d)],
    ["yours", "Your Review", (v, d) => yourReview(v, "deliverable", d)],
    ["all", "All", () => true],
    ["late", "Late", isLate],
    ["soon", "Due Soon", isSoon],
    ["scheduled", "Scheduled", (v, d) => d.state === "Scheduled"],
    ["submitted", "Submitted", (v, d) => d.state === "Submitted"],
    ["review", "In Review", (v, d) => d.state === "In Review"],
    ["approved", "Approved", (v, d) => d.state === "Approved"],
    ["rejected", "Rejected", (v, d) => d.state === "Rejected"],
  ].map(([id, label, test]) => ({ id, label, test }));

  function health(v, t) {
    if (!v.internal) return null;
    const late = v.deliverables.filter((d) => d.tdl === t.id && isLate(v, d)).length;
    const breaks = v.recon.filter((b) => b.tdl === t.id && b.status !== "Resolved" && b.kind !== "unmapped");
    const burn = tdlMoney(v, t.id).burn;
    const why = [];
    if (late) why.push(`${late} late deliverable${late === 1 ? "" : "s"}`);
    if (breaks.length) why.push(`${breaks.length} open reconciliation break${breaks.length === 1 ? "" : "s"}`);
    if (burn > v.rules.burnWatch) why.push(`burn above ${v.rules.burnWatch} percent`);
    const stuck = v.chains.filter((c) => c.tdl === t.id && isStuck(v, c)).length;
    if (stuck) why.push(`${stuck} stuck purchase${stuck === 1 ? "" : "s"}`);
    const nobody = v.tars.filter((r) => r.tdl === t.id && !isTerminal(r) && !holder(v.s, "tar", r).person).length;
    if (nobody) why.push(`${nobody} travel request${nobody === 1 ? "" : "s"} with no reviewer`);
    const label = late >= v.rules.lateForAtRisk ? "At risk" : why.length ? "Watch" : "On track";
    return { label, why: why.length ? why.join(", ") : "Nothing late, stuck, or open" };
  }
  function tdlMoney(v, id, sel) {
    const s = v.s;
    const m = addUp(s, s.codes.filter((c) => c.tdl === id && c.money), sel || "exercised");
    if (v.internal) return m;
    const f = s.contractFunding.find((x) => x.tdl === id);
    return { ceiling: m.ceiling, funded: f.BASE + f.OY1 };
  }

  function openRoles(s) {
    const out = [];
    s.workflows.forEach((wf) => wf.steps.forEach((st, i) => {
      if (st.required && st.type === "internal" && !st.assignee) out.push({ wf, step: st, index: i });
      if (st.type === "government" && st.assignee === "customer" && s.customers.some((c) => !c.approver)) out.push({ wf, step: st, index: i });
    }));
    return out;
  }
  const requiredRoles = (s) => s.workflows.flatMap((wf) => wf.steps.filter((st) => st.required));
  const workflowReady = (s, wf) => !openRoles(s).some((r) => r.wf.id === wf.id);

  function missingBackups(s) {
    return s.workflows.flatMap((wf) => wf.steps.map((st, i) => ({ wf, step: st, index: i })).filter((x) => x.step.type === "internal" && x.step.required && !x.step.backup));
  }

  /* Work: one list feeds Home, My Work, and the Open Items number */

  const LABEL = { deliverable: "Deliverable", tar: "Travel request", tr: "Trip report", chain: "Procurement", invoice: "Invoice" };
  const HREF = { deliverable: "#/record/", tar: "#/record/", tr: "#/record/", chain: "#/record/", invoice: "#/record/" };
  const GROUPS = [
    ["government", "Blocks the government", "They cannot act until you do."],
    ["team", "Blocks your team", "Someone on the program is waiting on you."],
    ["money", "Blocks the money picture", "Totals stay unsettled until these close."],
    ["later", "Blocks nobody yet", "Yours, with time left."],
  ];
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;

  function workItems(v) {
    const s = v.s, me = v.person.id, out = [];
    const nameOf = (id) => (s.people.find((p) => p.id === id) || {}).name;
    const add = (o) => out.push({ owner: me, attention: true, ...o });
    const waited = (r) => { const n = age(v, r); return n === 0 ? "since today" : `for ${plural(n, "day")}`; };

    if (v.persona.id === "admin") {
      openRoles(s).forEach(({ wf, step, index }) => {
        const held = s[TYPES[wf.type]].filter((r) => r.step === index && !isTerminal(r)).length;
        add({ key: `role-${wf.id}-${index}`, rank: 0, kind: "Unassigned role", id: wf.id, title: `${step.name} on ${wf.name} has nobody in it`, detail: held ? `Holds up ${plural(held, "record")}` : "Nothing is waiting there yet", group: "team", since: step.unassignedSince, age: days(step.unassignedSince || v.asOf, v.asOf), ageText: "open", href: `#/admin/${wf.id}` });
      });
      missingBackups(s).forEach(({ wf, step, index }) => add({ key: `backup-${wf.id}-${index}`, rank: 6, kind: "No backup", id: wf.id, title: `${step.name} on ${wf.name} has no backup`, detail: step.assignee ? `${nameOf(step.assignee)} is the only reviewer` : "No reviewer either", group: "later", since: step.noBackupSince, age: days(step.noBackupSince || v.asOf, v.asOf), ageText: "open", href: `#/admin/${wf.id}` }));
      s.importExceptions.forEach((x) => add({ key: x.id, rank: 5, kind: "Import exception", id: x.id, title: x.title, detail: x.detail, group: "team", since: x.since, age: days(x.since, v.asOf), ageText: "open", href: "#/admin" }));
    }
    if (["admin", "finance"].includes(v.persona.id)) {
      s.recon.filter((b) => b.status !== "Resolved" && (v.persona.id === "admin" || personaOf(s, b.owner) === "finance")).forEach((b) => {
        const x = breakValues(s, b);
        add({ key: b.id, rank: b.kind === "unmapped" ? 2 : 1, kind: b.kind === "unmapped" ? "Unmapped money" : "Reconciliation break", id: b.id, title: b.title, detail: b.scope, amount: Math.abs(x.delta), group: "money", owner: b.owner, since: b.firstSeen, age: days(b.firstSeen, v.asOf), ageText: "open", href: `#/record/${b.id}` });
      });
      s.subs.filter((x) => !x.vendor).forEach((x) => add({ key: x.id, rank: 3, kind: "Unmatched vendor", id: x.id, title: `${x.name} has no Vendor ID`, detail: `${plural(s.chains.filter((c) => c.sub === x.id).length, "procurement chain")} use this subcontractor`, group: "money", since: x.unmatchedSince, age: days(x.unmatchedSince, v.asOf), ageText: "open", href: "#/map?view=vendors" }));
    }
    [["deliverable", v.deliverables], ["tar", v.tars], ["tr", v.trs], ["chain", v.chains], ["invoice", v.invoices]].forEach(([type, list]) => list.forEach((r) => {
      if (isTerminal(r)) return;
      const h = holder(s, type, r);
      // An outside view never claims a record that has gone back inside the team.
      if (h.person !== me || (!v.internal && !yourReview(v, type, r))) return;
      const late = type === "deliverable" && isLate(v, r);
      const soon = type === "deliverable" && isSoon(v, r);
      const stuck = type === "chain" && isStuck(v, r);
      const base = { key: r.id, type, kind: LABEL[type], id: r.id, title: r.title, tdl: r.tdl, since: r.since, age: age(v, r), href: HREF[type] + r.id, late };
      if (r.step !== null && r.step !== undefined) {
        const wf = workflowFor(s, type);
        const next = wf.steps[r.step + 1];
        add({ ...base, rank: late ? 3 : 4, act: "Review", group: next && next.type === "government" ? "government" : "team", detail: `${wf.steps[r.step].name}, waiting on you ${waited(r)}`, blocks: next ? next.name : v.persona.id === "gov" ? "Contractor team" : "Final approval", ageText: "waiting", overdue: late ? days(r.due, v.asOf) : 0 });
      } else if (late || r.state === "Rejected") {
        const last = r.rejections[r.rejections.length - 1];
        add({ ...base, rank: 3, act: r.state === "Rejected" ? "Fix and resubmit" : "Submit", group: (last && last.gov) || late ? "government" : "team", detail: r.state === "Rejected" ? `Sent back at ${last.step}` : "Past due and not submitted", overdue: late ? days(r.due, v.asOf) : 0, age: r.state === "Rejected" ? base.age : days(r.due, v.asOf), ageText: r.state === "Rejected" ? "since sent back" : "past due" });
      } else if (type === "chain") {
        const todo = { "ROM submitted": "Submit the RIP", "RIP approved": "Issue the PO", "PO issued": "Record the invoice" }[r.state];
        add({ ...base, rank: stuck ? 3 : 5, act: todo, group: "team", detail: stuck ? `${r.state}, past the ${v.rules.stuckDays} day limit` : `${r.state}, held by you ${waited(r)}`, attention: stuck, ageText: "in this state", stuck });
      } else {
        const text = r.due ? `Due in ${plural(days(v.asOf, r.due), "day")}` : "Draft, not submitted";
        add({ ...base, rank: soon ? 4 : 7, act: "Submit", group: "later", detail: text, dueIn: r.due ? days(v.asOf, r.due) : null, attention: soon, age: r.due ? null : base.age, ageText: r.due ? "" : "in draft" });
      }
    }));
    v.actionItems.forEach((a) => add({ key: a.id, rank: 5, kind: "Action item", id: a.id, title: a.title, detail: `Asked by ${nameOf(a.by)}`, group: "team", since: a.since, age: days(a.since, v.asOf), ageText: "open", href: "#/work", action: a.id }));
    if (v.persona.id === "external") v.requests.filter((q) => q.state === "Open").forEach((q) => add({ key: q.id, rank: 3, kind: "Question for you", id: q.id, title: q.question, tdl: q.tdl, detail: `${q.record}, asked by ${nameOf(q.askedBy)}`, group: "team", since: q.since, age: days(q.since, v.asOf), ageText: "waiting", href: `#/record/${q.record}`, act: "Respond" }));
    return out.sort((a, b) => a.rank - b.rank || (b.overdue || 0) - (a.overdue || 0) || (a.dueIn ?? -1) - (b.dueIn ?? -1) || (b.age || 0) - (a.age || 0) || (a.key < b.key ? -1 : 1));
  }

  // Problems this persona does not own but should know about.
  function watching(v) {
    if (!v.internal) return [];
    const s = v.s, me = v.person.id, out = [];
    const mine = (t) => v.persona.id !== "lead" || t.lead === me;
    const own = new Set(workItems(v).map((w) => w.key));
    v.deliverables.filter((d) => isLate(v, d) && mine(tdlOf(s, d.tdl)) && !own.has(d.id)).forEach((d) => {
      const h = holder(s, "deliverable", d);
      out.push({ key: d.id, kind: "Late deliverable", id: d.id, title: d.title, tdl: d.tdl, owner: h.person, role: h.role, overdue: days(d.due, v.asOf), href: HREF.deliverable + d.id });
    });
    [["tar", v.tars], ["tr", v.trs], ["deliverable", v.deliverables], ["chain", v.chains], ["invoice", v.invoices]].forEach(([type, list]) => list.forEach((r) => {
      if (isTerminal(r) || own.has(r.id) || out.some((o) => o.key === r.id) || (r.tdl && !mine(tdlOf(s, r.tdl)))) return;
      const h = holder(s, type, r);
      if (!h.person) out.push({ key: r.id, kind: `${LABEL[type]} with no reviewer`, id: r.id, title: r.title, tdl: r.tdl, owner: null, role: h.role, age: age(v, r), href: HREF[type] + r.id });
      else if (type === "chain" && isStuck(v, r)) out.push({ key: r.id, kind: "Stuck procurement", id: r.id, title: r.title, tdl: r.tdl, owner: h.person, role: h.role, age: age(v, r), href: HREF.chain + r.id });
    }));
    if (v.persona.id === "lead") v.recon.filter((b) => b.status !== "Resolved" && b.tdl && mine(tdlOf(s, b.tdl))).forEach((b) => out.push({ key: b.id, kind: "Reconciliation break", id: b.id, title: b.title, tdl: b.tdl, owner: b.owner, age: days(b.firstSeen, v.asOf), href: `#/record/${b.id}` }));
    if (v.persona.id === "finance") v.recon.filter((b) => b.status !== "Resolved" && !own.has(b.id)).forEach((b) => out.push({ key: b.id, kind: "Reconciliation break", id: b.id, title: b.title, tdl: b.tdl, owner: b.owner, age: days(b.firstSeen, v.asOf), href: `#/record/${b.id}` }));
    return out.sort((a, b) => (a.owner ? 1 : 0) - (b.owner ? 1 : 0) || (b.overdue || b.age || 0) - (a.overdue || a.age || 0));
  }

  function changes(v) {
    const from = addDays(v.asOf, -v.rules.changeFeedDays);
    const out = [];
    [["deliverable", v.deliverables], ["tar", v.tars], ["tr", v.trs], ["chain", v.chains], ["invoice", v.invoices]].forEach(([type, list]) => list.forEach((r) => {
      const a = r.audit[r.audit.length - 1];
      if (!a || a.at.slice(0, 10) < from || a.before === a.after && a.action !== "Sent to government" && a.action !== "Stakeholder responded") return;
      out.push({ at: a.at, id: r.id, title: r.title, tdl: r.tdl, action: a.action, actor: a.actor, href: HREF[type] + r.id });
    }));
    return out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id < b.id ? -1 : 1));
  }

  /* Metrics. Each one carries its whole contract. */

  function closedInPeriod(v) {
    const from = addDays(v.asOf, -v.rules.trailingDays);
    return v.deliverables.filter((d) => d.state === "Approved" && d.approvedOn > from && d.approvedOn <= v.asOf);
  }
  function dueInPeriod(v) {
    const from = addDays(v.asOf, -v.rules.trailingDays);
    return v.deliverables.filter((d) => d.due > from && d.due <= v.asOf);
  }
  function metrics(v) {
    const s = v.s, R = v.rules, out = [];
    const scope = v.internal ? `Whole task order, all ${v.tdls.length} TDLs` : v.persona.id === "gov" ? "Deliverables submitted to government" : `${v.tdls.map((t) => t.id).join(", ")} only`;
    const trail = `Last ${R.trailingDays} days, ending ${dateText(v.asOf)}`;
    const items = workItems(v);
    const old = items.filter((i) => (i.age || 0) > R.openItemAgeLimit).length;
    out.push({ id: "open", name: "Open Items", display: String(items.length), value: items.length,
      definition: "Records that are not finished and are assigned to you, or sit in a queue you own. Setup problems you own count too.",
      numerator: `${items.length} open records`, denominator: "None. This is a count.", period: "Right now", scope: `${v.person.name}, ${v.persona.label}`, source: "Workflow records and setup checks", refresh: "Every time the screen loads", owner: "You", threshold: `No item older than ${R.openItemAgeLimit} days`,
      ok: old === 0, status: old ? `${plural(old, "item")} older than ${R.openItemAgeLimit} days` : `None older than ${R.openItemAgeLimit} days`, drill: "#/work", drillText: "See them in Work" });

    const closed = closedInPeriod(v);
    const spent = sum(closed, (d) => days(d.submittedOn, d.approvedOn));
    const cyc = closed.length ? spent / closed.length : null;
    out.push({ id: "cycle", name: "Avg Cycle Time", display: cyc === null ? "Cannot compute" : `${cyc.toFixed(1)} days`, value: cyc,
      definition: v.internal ? "Average calendar days from first submission to final approval, for deliverables approved in the period." : "Average calendar days from the day government received it to final approval, for deliverables approved in the period.",
      numerator: `${spent} days added up`, denominator: `${plural(closed.length, "deliverable")} approved`, period: trail, scope, source: "Deliverable step history", refresh: "Every time the screen loads", owner: v.internal ? "Program admin" : "Program team", threshold: `${R.cycleTargetDays} days or fewer`,
      ok: cyc !== null && cyc <= R.cycleTargetDays, status: cyc === null ? "No deliverable was approved in the period, so there is nothing to average" : cyc <= R.cycleTargetDays ? `Within the ${R.cycleTargetDays} day target` : `Over the ${R.cycleTargetDays} day target`, drill: "#/work?scope=all&module=deliverable&lens=closed", drillText: "See the approved deliverables" });

    const due = dueInPeriod(v);
    const good = due.filter((d) => d.state === "Approved" && d.approvedOn <= d.due).length;
    const rate = due.length ? (good / due.length) * 100 : null;
    out.push({ id: "ontime", name: "On-Time Rate", display: rate === null ? "Cannot compute" : `${rate.toFixed(1)}%`, value: rate,
      definition: "Share of deliverables due in the period that were approved on or before the due date. Not approved yet counts as not on time.",
      numerator: `${good} approved on time`, denominator: `${plural(due.length, "deliverable")} due`, period: trail, scope, source: "Deliverable due and approval dates", refresh: "Every time the screen loads", owner: v.internal ? "TDL leads" : "Program team", threshold: `${R.onTimeTarget} percent or higher`,
      ok: rate !== null && rate >= R.onTimeTarget, status: rate === null ? "Nothing was due in the period, so there is no rate" : rate >= R.onTimeTarget ? `Meets the ${R.onTimeTarget} percent target` : `Below the ${R.onTimeTarget} percent target`, drill: "#/work?scope=all&module=deliverable&lens=due", drillText: "See what was due, late items flagged" });

    if (v.internal) {
      const all = requiredRoles(s).length, open = openRoles(s), pct = all ? ((all - open.length) / all) * 100 : null;
      out.push({ id: "compliance", name: "Compliance", display: `${pct === 100 ? "100" : pct.toFixed(1)}%`, value: pct,
        definition: "Share of required workflow roles that have someone in them, across all active workflows.",
        numerator: `${all - open.length} roles filled`, denominator: `${all} required roles`, period: "Right now", scope: `${s.workflows.length} active workflows`, source: "Workflow setup in Admin", refresh: "Every time the screen loads", owner: "Program admin", threshold: "100 percent",
        ok: open.length === 0, status: open.length ? `${plural(open.length, "role")} empty` : "Every required role is filled", missing: open.map((o) => `${o.wf.name}: ${o.step.name}`), drill: "#/admin?at=workflows", drillText: "Open workflows" });
    } else {
      out.push({ id: "compliance", name: "Compliance", display: "Not shown here", value: null,
        definition: "Share of required workflow roles that have someone in them.", numerator: "Not shown in this view", denominator: "Not shown in this view", period: "Right now", scope: "Internal team only", source: "Workflow setup in Admin", refresh: "Every time the screen loads", owner: "Program admin", threshold: "100 percent",
        ok: null, status: "This tracks the program team's own setup, so outside views do not get a number", drill: null, drillText: "" });
    }
    return out;
  }

  function readiness(v) {
    const s = v.s;
    const roles = openRoles(s), need = requiredRoles(s).length;
    const backups = missingBackups(s), backNeed = s.workflows.flatMap((w) => w.steps).filter((x) => x.type === "internal" && x.required).length;
    const unver = s.customers.filter((c) => !c.approver || !c.approverVerified);
    const noTpl = s.workflows.filter((w) => !s.documents.some((d) => d.type === "Template" && d.wf === w.id));
    const loose = s.unmapped.filter((u) => !u.mappedTo);
    const billed = moneyTable(s, "exercised").total.billed;
    const mapped = billed - sum(loose, (u) => u.billed);
    const link = (text, href) => ({ text, href });
    return [
      { id: "roles", name: "Roles assigned", ok: !roles.length, result: `${need - roles.length} of ${need} required roles filled`, list: roles.map((r) => link(`${r.wf.name}: ${r.step.name} is empty`, `#/admin/${r.wf.id}`)) },
      { id: "backups", name: "Backups named", ok: !backups.length, result: `${backNeed - backups.length} of ${backNeed} internal roles have a backup`, list: backups.map((r) => link(`${r.wf.name}: ${r.step.name} has no backup`, `#/admin/${r.wf.id}`)) },
      { id: "gov", name: "Government approvers verified", ok: !unver.length, result: `${s.customers.length - unver.length} of ${s.customers.length} customers verified`, list: unver.map((c) => link(`${c.name} has no verified approver`, "#/map?view=people")) },
      { id: "templates", name: "Templates present", ok: !noTpl.length, result: `${s.workflows.length - noTpl.length} of ${s.workflows.length} workflows have one`, list: noTpl.map((w) => link(`${w.name} has no template`, "#/map?view=documents")) },
      { id: "mapping", name: "Financial mapping coverage", ok: !loose.length, result: loose.length ? `${((Math.floor((mapped / billed) * 10000)) / 100).toFixed(2)}% of billed money has a project code` : "All billed money has a project code", list: loose.map((u) => { const b = s.recon.find((x) => x.ref === u.id); return link(u.desc, `#/record/${b.id}`); }) },
      { id: "import", name: "Deliverable import exceptions", ok: !s.importExceptions.length, result: s.importExceptions.length ? `${plural(s.importExceptions.length, "row")} held back` : "No rows held back", list: s.importExceptions.map((x) => link(`${x.title}. ${x.detail}`, null)) },
      { id: "training", name: "Training owner", ok: !!s.training.owner, result: s.training.owner ? `${s.people.find((p) => p.id === s.training.owner).name} since ${dateText(s.training.since)}` : "Nobody named", list: s.training.owner ? [] : [link("Name a training owner", null)] },
    ];
  }

  /* Search. Built from the view, so it can only find what this persona may see. */

const TAB_TITLES = { today: "Program", map: "Map", work: "Work", money: "Money", admin: "Admin" };
  function searchIndex(v) {
    const s = v.s, out = [];
    const person = (id) => (s.people.find((p) => p.id === id) || {}).name || "";
    const tname = (id) => { const t = id && tdlOf(s, id); return t ? `${t.id} ${t.name}` : ""; };
    const add = (group, module, id, title, sub, href, more, amounts) => out.push({ group, module, id, title, sub, href, hay: [id, title, sub, more].filter(Boolean).join(" ").toLowerCase(), amounts: (amounts || []).filter((n) => typeof n === "number").map((n) => Math.abs(n)) });
    const money = (m) => [m.ceiling, m.funded, m.billed, m.etc, m.eac, m.commitments, m.delta];
    const sels = Object.keys(SELECTIONS);

    v.tdls.forEach((t) => add("TDLs", "Map", t.id, t.name, `${s.customers.find((c) => c.id === t.customer).name}, led by ${person(t.lead)}`, `#/tdl/${t.id}`, "", v.persona.id === "external" ? [] : v.internal ? sels.flatMap((x) => money(tdlMoney(v, t.id, x))) : money(tdlMoney(v, t.id))));
    v.people.forEach((p) => add("People", "Map", p.id, p.name, p.title, `#/person/${p.id}`, ""));
    v.deliverables.forEach((r) => add("Deliverables", "Deliverables", r.id, r.title, `${tname(r.tdl)}, ${r.state}`, HREF.deliverable + r.id, r.cdrl));
    v.tars.forEach((r) => add("Travel", "Travel", r.id, r.title, `${tname(r.tdl)}, ${r.state}`, HREF.tar + r.id, r.travelers.map(person).join(" "), [r.estimate]));
    v.trs.forEach((r) => add("Travel", "Travel", r.id, r.title, `${tname(r.tdl)}, ${r.state}`, HREF.tr + r.id, person(r.traveler), [r.actual]));
    v.chains.forEach((r) => add("Procurement", "Procurement", r.id, r.title, `${tname(r.tdl)}, ${r.state}`, HREF.chain + r.id, `${s.subs.find((x) => x.id === r.sub).name} ${r.code || ""}`, [r.amount, ...r.stages.map((x) => x.amount)]));
    v.subs.forEach((x) => add("Subcontractors", "Map", x.id, x.name, !v.internal ? "Subcontractor" : x.vendor ? `Subcontractor, ${x.vendor}` : "Subcontractor, no Vendor ID", `#/record/${x.id}`, ""));
    v.vendors.forEach((x) => add("Subcontractors", "Map", x.id, x.name, "Vendor ID", `#/record/${x.id}`, ""));
    v.codes.forEach((c) => add("Project codes", "Financial", c.id, c.name, `${tname(c.tdl)}, ${c.type}`, `#/record/${c.id}`, person(c.pm), sels.flatMap((x) => money(addUp(s, leavesUnder(s, c), x)))));
    v.recon.forEach((b) => { const x = breakValues(s, b); add("Reconciliation", "Financial", b.id, b.title, `${b.scope}, ${b.status}`, `#/record/${b.id}`, b.ref, [x.a, x.b, x.delta]); });
    v.invoices.forEach((r) => add("Invoices", "Financial", r.id, r.title, r.state, HREF.invoice + r.id, "", [r.amount]));
    if (v.money) {
      const G = [["Total negotiated ceiling", v.money.negotiated], ["Exercised ceiling", v.money.exercised], ["Funded, contract file", v.money.contract], ["Funded, cost ledger", v.money.ledger], ["Funded, difference between sources", v.money.delta], ["Invoiced to date", v.money.invoiced], ["Billed, cost ledger", v.money.billed], ["Approved since the ledger last refreshed", v.money.pending]];
      G.filter((g) => typeof g[1] === "number").forEach((g, i) => add("Totals", "Financial", "", g[0], "Task order", "#/money", "", [g[1]]));
    }
    if (v.internal) {
      sels.forEach((x) => {
        const t = moneyTable(s, x);
        t.cats.forEach((c) => add("Totals", "Financial", "", c.cat.name, SELECTIONS[x].label, `#/money?sel=${x}&at=categories`, "category", money(c.m)));
        if (t.unmapped.m.billed) add("Totals", "Financial", "", "Unmapped", SELECTIONS[x].label, `#/money?sel=${x}&at=categories`, "category", money(t.unmapped.m));
        add("Totals", "Financial", "", "Task Order Total", SELECTIONS[x].label, `#/money?sel=${x}&at=categories`, "", money(t.total));
      });
      s.carry.forEach((c) => add("Totals", "Financial", "", `${c.tdl} carry into option year 1`, "Opening balance and base year closeout", "#/money?at=carry", "", [c.opening, closeout(s, c.tdl), c.opening - closeout(s, c.tdl)]));
      v.workflows.forEach((w) => add("Admin", "Admin", w.id, `${w.name} workflow`, workflowReady(s, w) ? "Ready" : "Not ready", `#/admin/${w.id}`, w.steps.map((x) => x.name).join(" ")));
      v.importExceptions.forEach((x) => add("Admin", "Admin", x.id, x.title, "Import exception", "#/admin", ""));
    }
    v.documents.forEach((d) => add("Documents", "Map", d.id, d.name, [d.type, tname(d.tdl)].filter(Boolean).join(", "), `#/record/${d.id}`, person(d.owner)));
    v.nav.forEach((n) => add("Screens", TAB_TITLES[n], "", TAB_TITLES[n], "Screen", `#/${n}`, ""));
    const extra = [["Deliverables", "Work", "#/work?scope=all&module=deliverable"], ["Documents", "Map", "#/map?view=documents"], ["People", "Map", "#/map?view=people"]];
    if (v.persona.id !== "external") extra.push(["Travel requests", "Work", "#/work?scope=all&module=tar"], ["Trip reports", "Work", "#/work?scope=all&module=tr"], ["Procurement", "Work", "#/work?scope=all&module=chain"], ["Invoices", "Work", "#/work?scope=all&module=invoice"], ["Financial", "Money", "#/money"], ["Subcontractors and vendors", "Map", "#/map?view=vendors"]);
    if (v.internal) extra.push(["Reconciliation queue", "Money", "#/money?at=recon"], ["Option year carry", "Money", "#/money?at=carry"], ["Workflows", "Admin", "#/admin?at=workflows"], ["Readiness", "Admin", "#/admin"], ["Program rules", "Admin", "#/admin?at=rules"]);
    extra.forEach(([t, m, h]) => add("Screens", m, "", t, "Screen", h, ""));
    return out;
  }
  function parseAmount(q) {
    const m = /^\s*(\$)?\s*(\d[\d,]*(?:\.\d+)?)\s*([kKmM])?\s*$/.exec(q);
    if (!m) return null;
    const n = parseFloat(m[2].replace(/,/g, ""));
    if (!m[3]) return { lo: n - 0.5, hi: n + 0.5 };
    const unit = m[3].toLowerCase() === "k" ? 1e3 : 1e6;
    const step = unit / 10 ** ((m[2].split(".")[1] || "").length);
    return { lo: n * unit - step / 2, hi: n * unit + step / 2 };
  }
  function search(index, q) {
    const text = String(q || "").trim().toLowerCase();
    if (!text) return [];
    const words = text.split(/[\s,]+/).filter(Boolean);
    const amt = parseAmount(text);
    const hits = [];
    index.forEach((e, i) => {
      let score = 0;
      const id = e.id.toLowerCase(), title = e.title.toLowerCase();
      if (id && id === text) score = 100;
      else if (title === text) score = 90;
      else if (id && id.startsWith(text)) score = 60;
      else if (title.startsWith(text)) score = 50;
      else if (words.length && words.every((w) => title.includes(w))) score = 30;
      else if (words.length && words.every((w) => e.hay.includes(w))) score = 10;
      if (amt && e.amounts.some((n) => n >= amt.lo && n < amt.hi)) score = Math.max(score, 80);
      if (score) hits.push({ ...e, score, i });
    });
    return hits.sort((a, b) => b.score - a.score || a.i - b.i);
  }
  function groupHits(hits) {
    const map = new Map();
    hits.forEach((h) => { if (!map.has(h.group)) map.set(h.group, []); map.get(h.group).push(h); });
    return [...map].map(([group, items]) => ({ group, items }));
  }

  const api = {
    create, apply, view, holder, canReview, yourReview, stepPerson, workflowFor, workItems, watching, changes, metrics, readiness, openRoles, requiredRoles, workflowReady, missingBackups,
    moneyTable, moneyGlance, tdlMoney, addUp, leavesUnder, breakValues, findBreaks, closeout, health,
    searchIndex, search, groupHits, closedInPeriod, dueInPeriod,
    isLate, isSoon, isStuck, isTerminal, age, days, addDays, plural, find, isGovStep,
    FILTERS, GROUPS, SELECTIONS, CHAIN_STATES, TYPES, dateText, personaOf, LABEL, HREF, TAB_TITLES,
  };
  root.GroundModel = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
