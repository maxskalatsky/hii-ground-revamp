// Money, read top to bottom like a letter: the sentence, the glance, then what is behind it.
// Also the records for one break and one project code. Every figure comes from the view or a GroundModel function.
(function (root) {
  "use strict";
  const G = root.Ground, M = root.GroundModel, U = root.GroundUI;
  const { esc, money, pct, plural, status, link, date, shortDate, fresh, who } = U;
  const CAN_SETTLE = ["admin", "finance"];
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const tdlName = (v, id) => v.tdls.find((t) => t.id === id).name;
  const share = (n, of) => (of ? (n / of) * 100 : 0);
  const isOpen = (b) => b.status !== "Resolved";
  const openBreaks = (v) => v.recon.filter(isOpen).sort((a, b) => (a.firstSeen < b.firstSeen ? -1 : 1));
  const ageOf = (v, b) => M.days(b.firstSeen, v.asOf);
  const selOf = (q) => (Object.prototype.hasOwnProperty.call(M.SELECTIONS, q.sel || "") ? q.sel : "exercised");
  const defs = (ids, text) => `<button type="button" class="linkish" data-act="defs" data-ids="${ids}">${text || "What these mean"}</button>`;

  // An address on this page that keeps the year, filters, and open rows. at names the section to land on.
  const KEEP = ["sel", "x", "cat", "tdl", "pm"];
  function here(q, patch) {
    const all = {};
    KEEP.forEach((k) => { if (q[k]) all[k] = q[k]; });
    Object.assign(all, patch);
    Object.keys(all).forEach((k) => { if (!all[k]) delete all[k]; });
    const qs = new URLSearchParams(all).toString();
    return `#/money${qs ? `?${qs}` : ""}`;
  }

  // One thin bar. Dark is the amount, mid is an amount around it, and the pale track is everything it sits inside.
  const bar = (track, mid, dark) => `<span class="m-bar" aria-hidden="true"><b style="width:${track.toFixed(2)}%"></b>${mid ? `<u style="width:${mid.toFixed(2)}%"></u>` : ""}<i style="width:${dark.toFixed(2)}%"></i></span>`;

  /* Breaks in words */
  const short = (name) => name.split(",")[0]; // "Contract file, funded" reads as the contract file
  const period = (v, id) => lower(v.s.periods.find((p) => p.id === id).name);
  function breakLine(v, b) {
    const x = M.breakValues(v.s, b), gap = money(Math.abs(x.delta));
    if (b.kind === "unmapped") return `${gap} was billed with no project code`;
    if (b.kind === "funding") return `two sources are ${gap} apart on funding for ${b.tdl}`;
    return `${b.tdl} opened ${period(v, "OY1")} with a balance ${gap} ${x.delta > 0 ? "above" : "below"} its closeout`;
  }
  function nextStep(b) {
    if (b.kind === "unmapped") return "Give the line a project code, so it belongs to a category and a TDL.";
    if (b.kind === "funding") return b.note ? "Confirm which source is right, then correct the other one." : "Ask for the latest funding modification, then correct the source that is wrong.";
    return "Correct the opening balance to match the closeout. The base year is closed, so it does not move.";
  }

  /* Hero */
  function sentence(ctx) {
    const { v, q } = ctx, open = openBreaks(v), t = M.moneyTable(v.s, "exercised").total, n = open.length, over = t.eac > t.ceiling;
    const mine = M.queue(v, { scope: "mine", module: "money" }).length;
    const parts = [
      n ? { key: "breaks", n, tone: "bad", text: `${M.word(n)} money ${n === 1 ? "break is" : "breaks are"} open`, href: here(q, { at: "recon" }) } : { key: "breaks", n, tone: "good", text: "no money break is open", href: here(q, { at: "recon" }) },
      over ? { tone: "bad", text: "the work is heading over its ceiling", href: here(q, { at: "categories" }) } : { tone: "good", text: "the work still fits under its ceiling", href: here(q, { at: "categories" }) },
    ];
    if (v.money.pending > 0) parts.push({ tone: "warn", text: "invoices have moved past the ledger", href: here(q, { at: "invoices" }) });
    const lines = open.map((b) => link(ctx.peek(b.id), breakLine(v, b), "cl"));
    const rest = n ? `${M.join(lines).replace(/^(<a[^>]*>)(.)/, (m, a, c) => a + c.toUpperCase())}.` : "Every billed dollar has a project code, the funding sources agree, and every balance carried over matches its closeout.";
    const verdict = over ? "At risk" : mine ? "Needs you" : n || v.money.pending > 0 ? "Watch" : "On track";
    return U.hero({ verdict, context: `${esc(v.program.name)}, ${fresh("live", v.asOf)}`, parts, rest });
  }

  /* Glance: five amounts on one scale, each with the place it came from */
  function step(o) {
    return `<div class="m-step"><div class="m-name"><h3>${esc(o.name)}</h3><p>${o.say}</p></div><div class="m-reads">${o.reads.map((r) => `<div class="m-read"><span class="m-src">${esc(r.src)} ${r.fresh}</span>${bar(100, 0, r.w)}<b class="m-fig">${money(r.n)}</b></div>`).join("")}${o.after ? `<p class="m-after">${o.after}</p>` : ""}</div></div>`;
  }
  function glance(ctx) {
    const { v, q } = ctx, g = v.money, p = v.program, inside = v.internal, w = (n) => share(n, g.negotiated);
    const file = fresh("snapshot", p.contractFileAsOf), ledger = fresh("snapshot", p.ledgerAsOf), live = fresh("live", v.asOf);
    const fb = v.recon.find((b) => b.kind === "funding" && isOpen(b)), split = inside && g.delta !== 0;
    const steps = [
      step({ name: "Negotiated ceiling", say: "All contract years, used or not.", reads: [{ src: "Contract file", fresh: file, n: g.negotiated, w: 100 }] }),
      step({ name: "Exercised ceiling", say: `Years turned on so far. ${pct(share(g.exercised, g.negotiated))} of negotiated.`, reads: [{ src: "Contract file", fresh: file, n: g.exercised, w: w(g.exercised) }] }),
      step({ name: "Funded", say: `${pct(share(g.contract, g.exercised))} of exercised.`, reads: [{ src: "Contract file", fresh: file, n: g.contract, w: w(g.contract) }].concat(inside ? [{ src: "Cost ledger", fresh: ledger, n: g.ledger, w: w(g.ledger) }] : []), after: !inside ? "" : split ? `${status("Differs", `${money(Math.abs(g.delta))} apart`)} <span>The ${g.delta > 0 ? "contract file" : "cost ledger"} is higher. ${fb ? `${who(v, fb.owner)} has it. ${link(ctx.peek(fb.id), "Open the break")}` : link(here(q, { at: "recon" }), "See the breaks")}</span>` : `${status("Agrees", "The two sources agree")}` }),
    ];
    if (inside) steps.push(step({ name: "Billed", say: `${pct(share(g.billed, g.ledger))} of funded in the ledger.`, reads: [{ src: "Cost ledger", fresh: ledger, n: g.billed, w: w(g.billed) }] }));
    steps.push(step({ name: "Invoiced", say: `${pct(share(g.invoiced, g.contract))} of funded in the contract file.`, reads: [{ src: "Approved invoices", fresh: live, n: g.invoiced, w: w(g.invoiced) }], after: !inside ? "" : pendingWords(v) || status("Agrees", "Matches what the ledger says is billed") }));
    let foot = "";
    if (inside) {
      const t = M.moneyTable(v.s, "exercised").total, m = M.mappingCoverage(v);
      foot = `<div class="m-foot"><div class="m-fact"><span>Estimate at completion</span><b>${money(t.eac)}</b><small>Billed plus what is still expected. ${ledger}</small></div><div class="m-fact"><span>${t.delta < 0 ? "Over the exercised ceiling" : "Room under the exercised ceiling"}</span><b class="${t.delta < 0 ? "warn-text" : ""}">${money(Math.abs(t.delta))}</b><small>Ceiling minus estimate. ${ledger}</small></div><div class="m-fact"><span>${esc(m.name)}</span><b><button type="button" data-act="metric" data-id="mapping" id="metric-mapping" aria-label="${esc(m.name)} ${m.display}, see how it is counted">${m.display}</button></b><small>${link(here(q, { at: "unmapped" }), m.status)}. ${ledger}</small></div></div>`;
    }
    return `<section class="mod" id="glance"><header class="mod-h"><h2>Where the money stands</h2><p class="quiet">One scale. The full width is the negotiated ceiling.</p>${defs(inside ? "ceiling,funded,billed,etc,eac,delta,mapping" : "ceiling,funded,billed")}</header>${steps.join("")}${foot}</section>`;
  }
  // An invoice can be approved after the ledger last refreshed. Then both numbers are shown, never one.
  function pendingWords(v) {
    const g = v.money;
    if (!g.pending) return "";
    return `${status("Differs", `${money(Math.abs(g.pending))} apart`)} <span>Approved invoices add up to ${money(g.invoiced)}. The ledger showed ${money(g.billed)} billed when it refreshed on ${date(v.program.ledgerAsOf)}. An invoice was approved after that, so the ledger has to catch up.</span>`;
  }

  /* The slim bar that follows once the glance is out of sight */
  let barOn = false;
  function summary(ctx, jumps) {
    const { v, q } = ctx, g = v.money, n = openBreaks(v).length, one = (label, x, kind, d, more) => `<span class="mb-f"><span>${label}</span> <b>${money(x)}</b> <small data-fresh="${kind}" title="${kind === "live" ? "Live" : "Snapshot"}, ${U.date(d)}">${U.shortDate(d)}</small>${more || ""}</span> `, p = v.program;
    return `<div class="money-bar${barOn ? " on" : ""}" id="money-bar"><div class="mb-in"><div class="mb-figs">${one("Ceiling", g.exercised, "snapshot", p.contractFileAsOf)}${one("Funded", g.contract, "snapshot", p.contractFileAsOf, v.internal && g.delta ? ` <a href="${here(q, { at: "recon" })}">${status("Differs", "Sources differ")}</a>` : "")}${v.internal ? `${one("Billed", g.billed, "snapshot", p.ledgerAsOf)}<span class="mb-f"><a href="${here(q, { at: "recon" })}">${n ? status("Late", `${plural(n, "break")} open`) : status("Resolved", "No breaks open")}</a></span>` : one("Invoiced", g.invoiced, "live", v.asOf)}</div><nav aria-label="Money sections">${jumps.map(([id, name]) => `<a href="${here(q, { at: id })}">${name}</a>`).join("")}</nav></div></div>`;
  }

  /* Categories: where the money sits, one line each */
  const years = (q, pre) => `<div class="seg" role="group" aria-label="Contract years">${Object.entries(M.SELECTIONS).map(([k, x]) => `<button type="button" data-act="setq" data-k="sel" data-val="${k === "exercised" ? "" : k}" id="${pre}-${k}" aria-pressed="${k === selOf(q)}">${esc(x.label)}</button>`).join("")}</div>`;
  function categories(ctx) {
    const { v, q } = ctx, sel = selOf(q), t = M.moneyTable(v.s, sel), max = Math.max(1, ...t.cats.map((c) => c.m.ceiling)), un = t.unmapped, dead = !t.total.funded && !t.total.billed;
    const line = (o) => `<li class="m-line${o.cls || ""}"><div class="m-line-h">${o.name}</div><div>${o.bar || ""}<p>${o.say}</p></div><div class="m-line-n">${o.fig}</div></li>`;
    const words = (m) => (dead ? `${money(m.ceiling)} ceiling. Nothing funded or billed yet.` : `${money(m.billed)} billed of ${money(m.funded)} funded, under a ${money(m.ceiling)} ceiling.${m.delta < 0 ? ` <span class="warn-text">Heading ${money(-m.delta)} over.</span>` : ""}`);
    const burn = (m) => (m.burn === null ? "" : `<b>${pct(m.burn)}</b><small>of funded is billed</small>`);
    const rows = t.cats.map((c) => line({ name: link(here(q, { x: c.cat.id, cat: "", tdl: "", pm: "", at: "codes" }), c.cat.name), bar: bar(share(c.m.ceiling, max), share(c.m.funded, max), share(c.m.billed, max)), say: words(c.m), fig: burn(c.m) }));
    if (un.lines.length) rows.push(line({ name: link(here(q, { at: "unmapped" }), "Unmapped"), bar: bar(0, 0, Math.max(0.3, share(un.m.billed, max))), say: `${money(un.m.billed)} billed on ${plural(un.lines.length, "line")} with no project code, so it belongs to no category yet.`, fig: status("Open", "Needs a code") }));
    rows.push(line({ cls: " m-line-t", name: "Task order", say: words(t.total), fig: burn(t.total) }));
    return U.sec({ id: "categories", title: "Categories", n: t.cats.length, summary: esc(M.SELECTIONS[sel].label), fresh: fresh("snapshot", v.program.ledgerAsOf), body: `<div class="m-ctl">${years(q, "years")}<p class="quiet">${dead ? "Bars show ceiling." : "Dark is billed. Mid is funded and not billed yet. Pale is ceiling not funded yet."}</p></div><ol class="m-lines">${rows.join("")}</ol>` });
  }

  /* Projects and funding */
  const filtersOn = (q) => !!(q.tdl || q.pm || q.cat);
  const keepOf = (q) => (filtersOn(q) ? (c) => (!q.tdl || c.tdl === q.tdl) && (!q.pm || c.pm === q.pm) && (!q.cat || c.category === q.cat) : null);
  const topKeys = (v) => v.s.categories.map((c) => c.id).concat("U");
  const allKeys = (v) => topKeys(v).concat(v.codes.filter((c) => v.codes.some((k) => k.parent === c.id)).map((c) => c.id));
  // With a filter on, the categories start open, because the point of a filter is to see what it found.
  function openKeys(v, q) {
    if (q.x === "all") return new Set(allKeys(v));
    if (!q.x) return new Set(filtersOn(q) ? topKeys(v) : []);
    return new Set(q.x.split("."));
  }
  const xOf = (v, q, set) => { const l = allKeys(v).filter((k) => set.has(k)); return l.length === allKeys(v).length ? "all" : l.length ? l.join(".") : filtersOn(q) ? "none" : ""; };
  // A sum is shown only when search can find it: a whole category, one code, or one whole TDL.
  function codeRows(v, q, t, open) {
    const on = filtersOn(q), rows = [], tops = v.codes.filter((c) => !c.parent), shown = t.cats.flatMap((c) => c.rows.map((r) => r.code));
    t.cats.filter((c) => c.rows.length).forEach((c) => {
      const whole = c.rows.length === tops.filter((x) => x.category === c.cat.id).length || c.rows.length === 1;
      rows.push({ kind: "cat", key: c.cat.id, name: c.cat.name, note: whole ? "" : plural(c.rows.length, "code"), m: whole ? c.m : {}, can: true, open: open.has(c.cat.id) });
      if (open.has(c.cat.id)) c.rows.forEach((r) => {
        rows.push({ kind: "code", key: r.code.id, code: r.code, m: r.m, can: r.kids.length > 0, open: open.has(r.code.id) });
        if (r.kids.length && open.has(r.code.id)) r.kids.forEach((k) => rows.push({ kind: "kid", code: k.code, m: k.m }));
      });
    });
    if (!on) {
      rows.push({ kind: "cat", key: "U", name: "Unmapped", m: t.unmapped.m, can: t.unmapped.lines.length > 0, open: open.has("U"), needs: t.unmapped.lines.length > 0 });
      if (open.has("U")) t.unmapped.lines.forEach((l) => rows.push({ kind: "line", line: l, m: { billed: l.billed, eac: l.billed } }));
      rows.push({ kind: "total", name: "Task Order Total", m: t.total });
    } else if (shown.length) {
      const id = shown[0].tdl, one = shown.every((c) => c.tdl === id) && shown.length === tops.filter((c) => c.tdl === id).length;
      rows.push(one ? { kind: "total", name: `${id} total`, m: t.total } : { kind: "total", name: "Totals are hidden while filtered", note: `${plural(shown.length, "code")} shown`, m: {} });
    }
    return rows;
  }
  function codes(ctx) {
    const { v, q } = ctx, sel = selOf(q), on = filtersOn(q), t = M.moneyTable(v.s, sel, keepOf(q)), open = openKeys(v, q), rows = codeRows(v, q, t, open);
    const un = v.recon.filter((b) => b.kind === "unmapped"), unOf = (l) => un.find((b) => b.ref === l.id), fb = v.recon.find((b) => b.kind === "funding" && isOpen(b));
    const oneTdl = rows.length && rows[rows.length - 1].m.funded !== undefined && on ? q.tdl || rows.find((r) => r.code)?.code.tdl : null;
    const showFb = fb && ["exercised", "OY1"].includes(sel) && (!on || oneTdl === fb.tdl);
    const label = (r) => (r.code ? `${r.code.id} ${r.code.name}` : r.line ? `${r.line.id} ${r.line.desc}` : r.note ? `${r.name}, ${r.note}` : r.name);
    const name = (r) => {
      const btn = r.can ? `<button type="button" class="m-x" data-act="money-expand" data-k="${esc(r.key)}" id="x-${esc(r.key)}" aria-expanded="${r.open}" aria-label="${r.open ? "Collapse" : "Expand"} ${esc(label(r))}"></button>` : '<span class="m-x"></span>';
      const text = r.code ? `${link(ctx.peek(r.code.id), r.code.id, "nw")} ${esc(r.code.name)}` : r.line ? `${link(ctx.peek(unOf(r.line).id), r.line.id, "nw")} ${esc(r.line.desc)}` : `${esc(r.name)}${r.note ? ` <span class="muted">${esc(r.note)}</span>` : ""}${r.needs ? ` ${link(here(q, { at: "unmapped" }), "needs a code")}` : ""}`;
      return `<span class="m-lv m-lv-${r.kind}">${btn}<span>${text}</span></span>`;
    };
    const m = (k, text, more) => ({ k, label: text, num: true, v: (r) => r.m[k], h: (r) => `${money(r.m[k])}${more ? more(r) : ""}` });
    const cols = [
      { k: "name", label: "Category or project code", freeze: true, v: label, h: name },
      { k: "level", label: "Level", num: true, v: (r) => (r.code ? r.code.level : r.kind === "cat" ? 1 : null) },
      { k: "pm", label: "PM", v: (r) => (r.code ? U.nameOf(v, r.code.pm) : ""), h: (r) => (r.code ? who(v, r.code.pm) : "") },
      { k: "type", label: "Type", v: (r) => (r.code ? r.code.type : "") },
      m("ceiling", "Ceiling"), m("funded", "Funded", (r) => (r.kind === "total" && r.m.funded && showFb ? `<br><a class="m-off" href="${ctx.peek(fb.id)}">${money(Math.abs(M.breakValues(v.s, fb).delta))} off the contract file</a>` : "")),
      m("billed", "Billed"), m("etc", "ETC"), m("eac", "EAC"), m("commitments", "Open commitments"),
      { k: "delta", label: "Delta", num: true, v: (r) => r.m.delta, h: (r) => (r.m.delta < 0 && r.key !== "U" ? `<span class="warn-text">${money(r.m.delta)}<br>over ceiling</span>` : money(r.m.delta)) },
      { k: "burn", label: "Percent burn", num: true, v: (r) => r.m.burn, h: (r) => (r.m.burn === undefined ? "" : pct(r.m.burn)) },
    ];
    const pms = [...new Set(v.codes.map((c) => c.pm))].map((id) => [id, U.nameOf(v, id)]), any = open.size > 0;
    const filters = `<div class="m-ctl">${years(q, "sel")}<div class="filters"><label>Category <select data-q="cat" id="f-cat">${U.opts([["", "All"], ...v.s.categories.map((c) => [c.id, c.name])], q.cat)}</select></label><label>TDL <select data-q="tdl" id="f-tdl">${U.opts([["", "All"], ...v.tdls.map((x) => [x.id, `${x.id} ${x.name}`])], q.tdl)}</select></label><label>PM <select data-q="pm" id="f-pm">${U.opts([["", "All"], ...pms], q.pm)}</select></label></div></div>`;
    const notes = [sel === "OY2" ? "Option year 2 has not been turned on. It has a ceiling and no funding or cost." : "", on ? 'Unmapped money has no TDL or PM, so filters leave it out. <button type="button" class="linkish" data-act="money-clear" id="money-clear">Clear filters</button>' : ""].filter(Boolean);
    const tools = `${defs("ceiling,funded,billed,etc,eac,commitments,delta,burn", "What the columns mean")}<button type="button" class="btn" data-act="money-all" data-x="${any ? (on ? "none" : "") : "all"}" id="expand-all">${any ? "Collapse all" : "Expand all"}</button>${any && q.x !== "all" ? '<button type="button" class="btn" data-act="money-all" data-x="all" id="expand-rest">Expand all</button>' : ""}`;
    const n = v.codes.filter((c) => !on || keepOf(q)(c)).length;
    const grid = U.table({ id: "codes", name: "Projects and funding", rows, cols, q: {}, fixed: true, extraTools: tools, countText: plural(n, "project code"), rowClass: (r) => `r-${r.kind}`, empty: "No project code matches these filters." }).replace('<details class="menu">', '<details class="menu" id="cols-codes">');
    return U.sec({ id: "codes", title: "Project codes", n, summary: `${esc(M.SELECTIONS[sel].label)}${on ? ", filtered" : ""}`, fresh: fresh("snapshot", v.program.ledgerAsOf), body: `${filters}${notes.map((x) => `<p class="quiet m-say">${x}</p>`).join("")}${grid}` });
  }

  /* Reconciliation */
  function breakItem(ctx, b) {
    const { v } = ctx, x = M.breakValues(v.s, b), open = isOpen(b), can = CAN_SETTLE.includes(v.persona.id), days = ageOf(v, b);
    const src = (n, name) => `<div><b>${money(n)}</b><span>${esc(name)}</span></div>`;
    return `<li class="m-break" data-break="${b.id}" data-key="${b.id}"><div class="row-n"><b>${open ? days : ""}</b>${open ? `${days === 1 ? "day" : "days"} open` : `Closed<br>${shortDate(b.resolvedOn)}`}</div>
      <div class="m-break-m"><h3><a href="${ctx.peek(b.id)}">${esc(b.title)}</a></h3><p class="quiet">${b.id}. ${esc(b.scope)}. ${who(v, b.owner)} owns it.</p>
        ${open ? `<p class="m-next"><b>Next:</b> ${esc(nextStep(b))}</p>` : ""}${b.note ? `<p class="quiet"><b>Note:</b> ${esc(b.note)}</p>` : ""}</div>
      <div class="m-vs">${src(x.a, b.sourceA)}${src(x.b, b.sourceB)}<div class="m-gap"><b>${money(x.delta)}</b><span>${x.delta ? "Delta" : "Delta, they agree"}</span></div></div>
      <div class="m-break-s">${status(b.status)}${open ? `<a class="btn" href="${ctx.peek(b.id)}" aria-label="${can ? "Settle" : "See"} ${b.id}">${can ? "Settle it" : "See it"}</a>` : ""}</div></li>`;
  }
  function recon(ctx) {
    const { v } = ctx, open = openBreaks(v), shut = v.recon.filter((b) => !isOpen(b)), n = open.length;
    return U.sec({ id: "recon", title: "Reconciliation", n, summary: n ? "Two sources that should agree and do not" : "Every source agrees", fresh: fresh("live", v.asOf), body: `${n ? "" : U.teach({ what: "No money break is open.", who: "A break lands here when two sources that should match do not. Finance or a program admin settles it.", good: "Empty is good. It means every source agrees." })}<ol class="m-breaks">${open.concat(shut).map((b) => breakItem(ctx, b)).join("")}</ol>` });
  }

  /* Unmapped money */
  function unmapped(ctx) {
    const { v } = ctx, m = M.mappingCoverage(v), done = v.recon.filter((b) => b.kind === "unmapped" && !isOpen(b));
    const rows = m.list.map((u) => { const b = v.recon.find((x) => x.id === u.recon), days = ageOf(v, b); return U.row({ id: `line-${u.id}`, num: days, unit: days === 1 ? "day open" : "days open", href: ctx.peek(b.id), title: u.text, detail: `${u.id}. ${who(v, b.owner)} owns it.`, side: `<b class="m-fig">${money(u.amount)}</b>` }); });
    const say = `<p class="m-cover"><button type="button" class="linkish" data-act="metric" data-id="mapping" id="metric-mapping-2">${esc(m.name)}, ${m.display}</button> <span class="quiet">${esc(m.definition)} Target: ${esc(lower(m.threshold))}.</span></p>`;
    return U.sec({ id: "unmapped", title: "Unmapped money", n: m.list.length, summary: m.list.length ? "Billed with no project code" : "Every billed dollar has a code", fresh: fresh("snapshot", v.program.ledgerAsOf), body: `${say}${rows.length ? `<ol>${rows.join("")}</ol>` : U.teach({ what: "Nothing is unmapped.", who: "A billed line lands here when the ledger has no project code for it. Finance gives it one." })}${done.map((b) => `<p class="quiet">${link(ctx.peek(b.id), b.id)} closed ${date(b.resolvedOn)}. ${esc(b.note)}</p>`).join("")}` });
  }

  /* Carry between contract years */
  function carry(ctx) {
    const { v } = ctx, rows = v.s.carry.map((c) => { const left = M.closeout(v.s, c.tdl); return { tdl: c.tdl, left, opening: c.opening, delta: c.opening - left, b: v.recon.find((x) => x.kind === "carry" && x.tdl === c.tdl) }; });
    const off = rows.filter((r) => r.delta), good = rows.filter((r) => !r.delta);
    const table = (list) => `<table class="simple m-carry"><thead><tr><th scope="col">TDL</th><th scope="col" class="num">Base year closeout</th><th scope="col" class="num">Option year 1 opening</th><th scope="col" class="num">Difference</th><th scope="col">Match</th></tr></thead><tbody>${list.map((r) => `<tr><td>${U.tdlLink(v, r.tdl)} <span class="m-wide">${esc(tdlName(v, r.tdl))}</span></td><td class="num">${money(r.left)}</td><td class="num">${money(r.opening)}</td><td class="num">${money(r.delta)}</td><td>${r.delta ? `${status("Differs")} ${r.b ? link(ctx.peek(r.b.id), `Open ${r.b.id}`, "nw") : ""}` : status("Agrees")}</td></tr>`).join("")}</tbody></table>`;
    return U.sec({ id: "carry", title: "Carry between contract years", summary: off.length ? `${good.length} of ${rows.length} TDLs match` : `All ${rows.length} TDLs match`, fresh: fresh("snapshot", v.program.ledgerAsOf), body: `<p class="quiet m-say">Money left when the base year closed should equal the balance that opened option year 1.</p>${off.length ? table(off) : ""}<details class="m-more" data-keep="carry-good"><summary>Show the ${good.length} that match</summary>${table(good)}</details>` });
  }

  /* Invoices */
  function invoices(ctx, open) {
    const { v } = ctx, live = v.invoices.filter((i) => i.state !== "Approved").reverse(), paid = v.invoices.filter((i) => i.state === "Approved").sort((a, b) => (a.month < b.month ? 1 : -1)), max = Math.max(1, ...v.invoices.map((i) => i.amount));
    const where = (r) => {
      if (r.state === "Approved") return "";
      if (M.yourReview(v, "invoice", r)) return "Waiting on you";
      const h = v.internal ? M.holder(v.s, "invoice", r).person : M.isGovStep(v.s, "invoice", r) ? M.stepPerson(v.s, M.workflowFor(v.s, "invoice").steps[r.step], r.tdl) : null;
      return h ? `With ${who(v, h)}` : v.internal ? "Nobody holds it" : "With the program team";
    };
    const item = (r) => `<li class="m-inv" data-key="${r.id}"><div><a href="${ctx.peek(r.id)}">${esc(r.title)}</a> <span class="muted">${r.id}</span></div>${bar(0, 0, share(r.amount, max))}<span class="m-inv-s">${status(r.state, r.state === "Approved" ? `Approved ${date(r.approvedOn)}` : r.state)} <span>${where(r)}</span></span><b class="m-fig">${money(r.amount)}</b></li>`;
    const top = live.concat(paid.slice(0, 3)), rest = paid.slice(3), gap = v.internal ? pendingWords(v) : "";
    const said = `${plural(paid.length, "approved invoice")} ${paid.length === 1 ? "adds" : "add"} up to ${money(v.money.invoiced)}.${live.length ? ` ${M.cap(M.word(live.length))} ${live.length === 1 ? "is" : "are"} still in review.` : ""}`;
    return U.sec({ id: "invoices", title: v.internal ? "Invoices" : "Invoices sent", n: v.invoices.length, open, summary: live.length ? `${live.length} in review` : "All approved", fresh: fresh("live", v.asOf), body: v.invoices.length ? `<p class="m-say">${said}</p>${gap ? `<p class="m-after">${gap}</p>` : ""}<ol class="m-invs">${top.map(item).join("")}</ol>${rest.length ? `<details class="m-more" data-keep="inv-rest"><summary>Show ${plural(rest.length, "earlier invoice")}</summary><ol class="m-invs">${rest.map(item).join("")}</ol></details>` : ""}` : U.teach({ what: "No invoice is here yet.", who: "Finance sends one each month after the program signs off." }) });
  }

  /* Government: funding and invoices, nothing from inside the team */
  function government(ctx) {
    const { v, q } = ctx, g = v.money, mine = M.queue(v, { scope: "mine", module: "invoice" }).length, held = v.invoices.filter((i) => i.state !== "Approved").length;
    const rows = v.tdls.map((t) => ({ t, m: M.tdlMoney(v, t.id) })), max = Math.max(1, ...rows.map((r) => r.m.ceiling));
    const parts = [
      { tone: g.contract > g.exercised ? "bad" : "good", text: g.contract > g.exercised ? "funding is above the exercised ceiling" : `${pct(share(g.contract, g.exercised))} of the exercised ceiling is funded`, href: here(q, { at: "funding" }) },
      mine ? { tone: "warn", text: `${M.word(mine)} ${mine === 1 ? "invoice is" : "invoices are"} waiting on you`, href: here(q, { at: "invoices" }) } : { tone: held ? "plain" : "good", text: held ? `${M.word(held)} ${held === 1 ? "invoice is" : "invoices are"} still in review` : "no invoice is waiting on you", href: here(q, { at: "invoices" }) },
    ];
    const top = U.hero({ verdict: g.contract > g.exercised ? "At risk" : mine ? "Needs you" : "On track", context: esc(v.program.name), parts, rest: "Funding and the invoices sent to government. The program team's internal cost detail is not part of this view." });
    const lines = rows.map(({ t, m }) => `<li class="m-line m-line-s"><div class="m-line-h">${U.tdlLink(v, t.id)} ${esc(t.name)}</div>${bar(share(m.ceiling, max), 0, share(m.funded, max))}<p>${money(m.funded)} funded of a ${money(m.ceiling)} ceiling</p><div class="m-line-n">${pct(share(m.funded, m.ceiling))}</div></li>`);
    const funding = U.sec({ id: "funding", title: "Funding by TDL", n: rows.length, summary: "Exercised years to date", fresh: fresh("snapshot", v.program.contractFileAsOf), body: `<p class="quiet m-say">Dark is funded. Pale is ceiling not funded yet.</p><ol class="m-lines">${lines.join("")}</ol>` });
    return `${top}${glance(ctx)}${summary(ctx, [["funding", "Funding by TDL"], ["invoices", "Invoices"]])}<div class="m-secs">${funding}${invoices(ctx)}</div>`;
  }

  G.screens.money = (ctx) => {
    if (!ctx.v.internal) return { title: "Money", html: government(ctx) };
    const jumps = [["categories", "Categories"], ["codes", "Codes"], ["recon", "Breaks"], ["unmapped", "Unmapped"], ["carry", "Carry"], ["invoices", "Invoices"]];
    return { title: "Money", html: `${sentence(ctx)}${glance(ctx)}${summary(ctx, jumps)}<div class="m-secs">${categories(ctx)}${codes(ctx)}${recon(ctx)}${unmapped(ctx)}${carry(ctx)}${invoices(ctx)}</div>` };
  };

  /* One break, with the forms that settle it */
  function forms(v, b, x) {
    const progress = `<form data-act="note-break" data-id="${b.id}" class="m-second"><label>Not ready to settle? Say where it stands <input name="note" maxlength="300" required id="prog-note" autocomplete="off"></label><button class="btn">Save note</button></form>`;
    if (b.kind === "unmapped") {
      const u = M.mappingCoverage(v).list.find((l) => l.recon === b.id);
      return `<form data-act="map-money" data-id="${b.id}"><h2>Give it a project code</h2><p>${esc(u.text)}. ${money(u.amount)}.</p><label>Project code <select name="code" required id="map-code">${U.opts([["", "Pick a code"], ...v.codes.filter((c) => c.money).map((c) => [c.id, `${c.id} ${c.name}, ${tdlName(v, c.tdl)}`])])}</select></label><label>Note, if it helps <input name="note" maxlength="300" id="map-note" autocomplete="off"></label><button class="btn primary">Map this money</button></form>${progress}`;
    }
    const only = b.kind === "carry", pick = (k, name) => `<label class="radio"><input type="radio" name="keep" value="${k.toUpperCase()}" id="keep-${k}" required${only ? " checked" : ""}> <span>${esc(short(name))}, ${money(x[k])}</span></label>`;
    return `<form data-act="resolve-break" data-id="${b.id}"><h2>Settle it</h2><fieldset><legend>Which source is right?</legend>${only ? "" : pick("a", b.sourceA)}${pick("b", b.sourceB)}</fieldset>${only ? '<p class="quiet">The base year is closed, so the opening balance is the one that moves.</p>' : ""}<label>How you know <textarea name="note" rows="3" required maxlength="300" id="res-note"></textarea></label><button class="btn primary">Correct the other source</button></form>${progress}`;
  }
  G.records.recon = (ctx, id) => {
    const { v } = ctx, b = M.get(v, id), x = M.breakValues(v.s, b), open = isOpen(b), p = v.program;
    const seen = { funding: [p.contractFileAsOf, p.ledgerAsOf] }[b.kind] || [b.lastRefresh, b.lastRefresh];
    const src = (n, name, d) => `<div><b>${money(n)}</b><span>${esc(name)}</span>${fresh("snapshot", d)}</div>`;
    const act = !open ? `<h2>Settled ${date(b.resolvedOn)}</h2><p>${esc(b.note)}</p>` : CAN_SETTLE.includes(v.persona.id) ? forms(v, b, x) : `<h2>Who settles it</h2><p>${who(v, b.owner)} owns it. Finance or a program admin settles it here.</p>`;
    const log = b.audit.slice().reverse();
    return { title: b.title, html: `<header class="rec-h"><h1 tabindex="-1">${esc(b.title)}</h1><p class="rec-st">${status(b.status)}<span class="muted">${b.id}${open ? `, open ${plural(ageOf(v, b), "day")}` : ""}</span></p></header>
      <section class="m-two" aria-label="The two sources">${src(x.a, b.sourceA, seen[0])}${src(x.b, b.sourceB, seen[1])}<p class="m-two-d">${status(x.delta ? "Differs" : "Agrees")} <span>${x.delta ? `The ${esc(lower(short(b.sourceA)))} is ${money(Math.abs(x.delta))} ${x.delta > 0 ? "higher" : "lower"}.` : `The delta is ${money(0)}.`}</span></p></section>
      ${open ? `<p class="m-next"><b>Next:</b> ${esc(nextStep(b))}</p>` : ""}
      <section class="act">${act}</section>
      ${open ? `<section><h2>Latest note</h2>${b.note ? `<p>${esc(b.note)}</p>` : U.teach({ what: "No note yet.", who: "The owner writes what they found and what they are waiting for." })}</section>` : ""}
      <section><h2>Details</h2>${U.facts([["Affects", b.tdl ? `${U.tdlLink(v, b.tdl)} ${esc(tdlName(v, b.tdl))}. ${link(`#/tdl/${b.tdl}?at=money`, "See its money")}` : esc(b.scope)], b.tdl && ["Years", esc(M.cap(b.scope.replace(`${b.tdl}, `, "")))], ["Owner", who(v, b.owner)], ["First seen", date(b.firstSeen)], ["Last refresh", date(b.lastRefresh)]]).replace('class="facts"', 'class="facts one"')}</section>
      <section><h2>History</h2><ul class="feed" id="audit">${log.map((a) => `<li><span class="muted">${shortDate(a.at)}</span><span>${who(v, a.actor)} ${esc(M.verb(a.action))}. <span class="muted">${esc(a.before)} to ${esc(lower(a.after))}, ${esc(a.at.slice(11, 16))}</span>${a.note ? `<br>${esc(a.note)}` : ""}</span></li>`).join("")}</ul></section>
      <p class="m-end">${link("#/money?at=recon", "All money breaks")}</p>` };
  };

  /* One project code */
  G.records.code = (ctx, id) => {
    const { v } = ctx, c = M.get(v, id), leaves = M.leavesUnder(v.s, c), kids = v.codes.filter((x) => x.parent === id), ids = new Set(leaves.map((x) => x.id).concat(id));
    const cols = Object.entries(M.SELECTIONS).map(([k, x]) => ({ name: x.label, m: M.addUp(v.s, leaves, k) })), now = cols[0].m, buys = v.chains.filter((x) => ids.has(x.code)), breaks = openBreaks(v).filter((b) => b.tdl === c.tdl);
    const rows = [["ceiling", "Ceiling"], ["funded", "Funded"], ["billed", "Billed"], ["etc", "ETC"], ["eac", "EAC"], ["commitments", "Open commitments"], ["delta", "Delta"]];
    const over = now.delta < 0;
    const buy = (r) => { const days = M.age(v, r), done = M.isTerminal(r); return U.row({ id: r.id, num: done ? "" : days, unit: done ? "Closed" : days === 1 ? "day" : "days", href: ctx.peek(r.id), title: r.title, detail: `${r.id} ${status(r.state)}`, side: `<b class="m-fig">${money(r.amount)}</b>` }); };
    return { title: `${c.id} ${c.name}`, html: `<header class="rec-h"><h1 tabindex="-1">${esc(c.id)} ${esc(c.name)}</h1><p class="rec-st">${status(over ? "At risk" : "On track", over ? "Heading over its ceiling" : "Fits under its ceiling")}<span class="muted">${esc(v.s.categories.find((x) => x.id === c.category).name)}, level ${c.level}</span></p></header>
      ${U.facts([["TDL", `${U.tdlLink(v, c.tdl)} ${esc(tdlName(v, c.tdl))}`], ["PM", who(v, c.pm)], ["Type", esc(c.type)], c.parent && ["Part of", link(ctx.peek(c.parent), c.parent)]])}
      <section><h2>Money by contract year</h2><div class="m-years"><table class="simple"><thead><tr><th><span class="sr">Measure</span></th>${cols.map((x) => `<th scope="col" class="num">${esc(x.name).replace("year ", "year&nbsp;")}</th>`).join("")}</tr></thead><tbody>${rows.map(([k, name]) => `<tr><th scope="row">${name}</th>${cols.map((x) => `<td class="num${k === "delta" && x.m.delta < 0 ? " warn-text" : ""}">${money(x.m[k])}</td>`).join("")}</tr>`).join("")}<tr><th scope="row">Percent burn</th>${cols.map((x) => `<td class="num">${pct(x.m.burn)}</td>`).join("")}</tr></tbody></table></div><p class="m-under">${fresh("snapshot", v.program.ledgerAsOf)} Cost ledger. ${defs("ceiling,funded,billed,etc,eac,commitments,delta,burn")}</p></section>
      ${breaks.length ? `<div class="note note-warn">${breaks.map((b) => `${esc(M.cap(breakLine(v, b)))}. ${link(ctx.peek(b.id), `Open ${b.id}`)}`).join("<br>")}</div>` : ""}
      ${kids.length ? `<section><h2>Made up of <span class="n">${kids.length}</span></h2><ul class="m-kids">${kids.map((k) => { const m = M.addUp(v.s, [k], "exercised"); return `<li data-key="${esc(k.id)}"><a href="${ctx.peek(k.id)}">${esc(k.id)}</a> <span>${esc(k.name)}</span><span class="quiet">${money(m.billed)} billed of ${money(m.funded)} funded</span></li>`; }).join("")}</ul></section>` : ""}
      <section><h2>Purchases drawing on it <span class="n">${buys.length}</span></h2>${buys.length ? `<ol class="m-buys">${buys.map(buy).join("")}</ol>` : U.teach({ what: "No purchase draws on this code.", who: "A TDL lead picks the code when a purchase starts." })}</section>
      <p class="m-end">${link(`#/money?tdl=${c.tdl}&at=codes`, `All ${c.tdl} project codes`)}</p>` };
  };

  /* Events */
  G.on("money-expand", (el, e, api) => {
    const { v, q } = api.ctx(), set = openKeys(v, q), k = el.dataset.k;
    if (set.has(k)) set.delete(k); else set.add(k);
    api.setQ({ x: xOf(v, q, set) }, true);
  });
  G.on("money-all", (el, e, api) => api.setQ({ x: el.dataset.x }, true));
  G.on("money-clear", (el, e, api) => { api.setQ({ cat: "", tdl: "", pm: "", x: "" }); });

  const onMoney = () => document.getElementById("main").dataset.surface === "money";
  function follow() {
    const b = document.getElementById("money-bar"), g = document.getElementById("glance"), top = document.querySelector(".top");
    if (!b || !g) { barOn = false; return; }
    const h = top.offsetHeight;
    b.style.paddingTop = `${h}px`; // it runs up behind the top bar, so nothing on the page shows through
    // Sections land just under this bar, however tall the top bar is on this screen.
    document.getElementById("main").style.setProperty("--m-land", `${b.offsetHeight - 66}px`);
    barOn = g.getBoundingClientRect().bottom < b.offsetHeight;
    b.classList.toggle("on", barOn);
  }
  root.addEventListener("scroll", follow, { passive: true });
  root.addEventListener("resize", follow, { passive: true });
  // A jump link to the section already in the address changes nothing, so the browser would ignore it. Land there anyway.
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#/money"]');
    if (!a || !onMoney() || a.getAttribute("href") !== location.hash) return;
    const el = document.getElementById(new URLSearchParams(location.hash.split("?")[1]).get("at"));
    if (el) { e.preventDefault(); if (el.tagName === "DETAILS") el.open = true; el.scrollIntoView({ block: "start" }); }
  });
  G.after((main, ctx) => {
    if (ctx.path[0] !== "money") { barOn = false; return; }
    // The landing section is used once. Without this, closing a record or changing a filter would jump back to it.
    follow();
    queueMicrotask(() => { delete ctx.q.at; follow(); });
  });
})(window);
