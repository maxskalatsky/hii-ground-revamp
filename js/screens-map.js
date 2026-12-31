// Lane 2. The Map: where the program stands, who holds what, who supports it, and what is accepted.
// It orients. Every tile, person, and figure is a door into the work behind it.
(function (root) {
  "use strict";
  const G = root.Ground, M = root.GroundModel, U = root.GroundUI;
  const { esc, status, link, fresh, date, shortDate, stampText, money, pct, plural, teach, seg, facts } = U;

  const VIEWS = [["tdls", "TDLs"], ["people", "People"], ["vendors", "Subcontractors"], ["documents", "Documents"]];
  const RANK = { "At risk": 0, Watch: 1, "On track": 2 };
  const SHOW = { risk: "At risk", watch: "Watch", ontrack: "On track" };
  const SHOW_KEY = { "At risk": "risk", Watch: "watch", "On track": "ontrack" };
  const COUNTS = [["late", "late", "Late"], ["soon", "due soon", "Due soon"], ["tars", "travel requests", "Travel requests"], ["trs", "trip reports", "Trip reports"]];
  const ONE = { tars: "travel request", trs: "trip report" };

  const some = (n) => M.word(n);
  const are = (n) => (n === 1 ? "is" : "are");
  const canMatch = (v) => ["admin", "finance"].includes(v.persona.id);
  // The same view with one thing picked. Nothing else carries over, so addresses stay short.
  function here(ctx, patch) {
    const q = { view: ctx.q.view, ...patch };
    Object.keys(q).forEach((k) => { if (!q[k]) delete q[k]; });
    return `#/map?${new URLSearchParams(q).toString()}`;
  }
  // Outside views get no internal health score. They get the same words, built from the records they can see.
  function healthOf(v, t) {
    if (t.health) return t.health;
    const s = M.tdlSentence(v, t.tdl.id);
    return { label: s.verdict, why: s.lead.replace(/\.$/, "") };
  }
  const tilesOf = (v) => M.mapTiles(v).map((g) => ({ ...g, tiles: g.tiles.map((t) => ({ ...t, say: healthOf(v, t) })) }));
  const sortTiles = (l) => l.slice().sort((a, b) => RANK[a.say.label] - RANK[b.say.label] || b.live.late - a.live.late || (a.tdl.id < b.tdl.id ? -1 : 1));
  const move = (d) => `${d > 0 ? "up" : "down"} ${Math.abs(d)}`;
  const peekLink = (ctx, id, text, cls) => link(ctx.peek(id), text, cls);

  /* The opening. One true sentence, the dates behind it, and the four ways to look. */
  function opening(ctx, view, o) {
    const items = VIEWS.map(([id, name]) => ({ id, name, href: `#/map?view=${id}` })).filter((x) => x.id !== "vendors" || ctx.v.subs.length);
    return `<section class="map-top"><p class="map-dates">${o.dates}</p><h1 class="say" tabindex="-1">${o.say}</h1>${o.rest ? `<p class="say-2">${o.rest}</p>` : ""}${seg(items, view, "Map views")}</section>`;
  }

  /* TDLs */
  function tile(ctx, t) {
    const v = ctx.v, id = t.tdl.id, was = v.internal ? v.s.snapshot.asOf : "", m = t.money;
    const to = { late: `#/work?scope=all&module=deliverable&tdl=${id}&flag=late`, soon: `#/work?scope=all&module=deliverable&tdl=${id}&flag=soon`, tars: `#/tdl/${id}?at=travel`, trs: `#/tdl/${id}?at=travel` };
    const list = COUNTS.filter(([k]) => m || k === "late" || k === "soon");
    const moved = t.moved.map((x, i) => `${COUNTS.find(([k]) => k === x.key)[2]} ${x.live}, was ${x.snap}${i ? "" : ` on ${shortDate(was)}`}, <span class="nw">${move(x.delta)}.</span>`).join(" ");
    const gap = t.breaks.find((b) => b.kind === "funding"), odd = t.breaks.filter((b) => b !== gap);
    let cash = "";
    if (m && v.internal) {
      const x = gap && M.breakValues(v.s, gap);
      cash = `<p class="tile-money">${link(`#/tdl/${id}?at=money`, `${money(m.funded)} funded`)}<br>${pct(m.burn)} billed${gap ? `<br>${peekLink(ctx, gap.id, `Contract file says ${money(Math.abs(x.delta))} ${x.delta > 0 ? "more" : "less"}`)}` : ""}${odd.map((b) => `<br>${peekLink(ctx, b.id, `Carry between years is ${money(Math.abs(M.breakValues(v.s, b).delta))} off`)}`).join("")}</p>`;
    } else if (m) cash = `<p class="tile-money">${link(`#/tdl/${id}?at=money`, `${money(m.funded)} funded`)}<br>of a ${money(m.ceiling)} ceiling</p>`;
    return `<li class="tile tile-${SHOW_KEY[t.say.label]}" data-tile="${id}">
      <p class="tile-st">${status(t.say.label)}<span class="tile-id">${id}</span></p>
      <h3><a class="tile-go" href="#/tdl/${id}">${esc(t.tdl.name)}</a></h3>
      <p class="tile-why">${esc(t.say.why)}</p>
      <p class="tile-lead">${v.people.some((p) => p.id === t.tdl.lead) ? `Led by ${U.who(v, t.tdl.lead)}` : ""}</p>
      <ul class="tile-n">${list.map(([k, many]) => `<li class="${t.live[k] ? "" : "zero"}"><a href="${to[k]}" data-count="${k}" aria-label="${t.live[k]} ${t.live[k] === 1 && ONE[k] ? ONE[k] : many}, ${id}">${t.live[k]}</a><span aria-hidden="true">${t.live[k] === 1 && ONE[k] ? ONE[k] : many}</span></li>`).join("")}</ul>
      ${moved ? `<p class="tile-was">${moved}</p>` : ""}
      <div class="tile-foot">${cash}<p class="tile-docs">${t.accepted.length ? link(`#/map?view=documents&tdl=${id}`, `${t.accepted.length} accepted`) : "None accepted yet"}</p></div></li>`;
  }

  function sentenceFor(ctx, groups) {
    const v = ctx.v, all = groups.flatMap((g) => g.tiles);
    if (all.length === 1) {
      const s = M.tdlSentence(v, all[0].tdl.id);
      return { say: s.parts.length ? U.clauses(s.parts) : esc(s.lead), rest: `${link(`#/tdl/${all[0].tdl.id}`, all[0].tdl.name)} is the TDL you follow.` };
    }
    const T = [["At risk", "bad", "at risk"], ["Watch", "warn", "on watch"], ["On track", "good", "on track"]].map(([label, tone, words]) => ({ label, tone, words, n: all.filter((t) => t.say.label === label).length })).filter((x) => x.n);
    const parts = T.map((x, i) => ({ tone: x.tone, href: here(ctx, { view: "tdls", show: SHOW_KEY[x.label] }), text: `${some(x.n)}${i ? "" : x.n === 1 ? " TDL" : " TDLs"} ${are(x.n)} ${x.words}`, key: SHOW_KEY[x.label], n: x.n }));
    const moved = all.filter((t) => t.moved.length).length, loose = v.internal ? M.subcontractors(v).filter((x) => !x.matched).length : 0;
    const rest = v.internal
      ? `${moved ? `${M.cap(some(moved))} of ${all.length} have moved since the ${shortDate(v.s.snapshot.asOf)} snapshot.` : `Nothing has moved since the ${shortDate(v.s.snapshot.asOf)} snapshot.`}${loose ? ` ${link("#/map?view=vendors", `${M.cap(some(loose))} ${loose === 1 ? "subcontractor has" : "subcontractors have"} no Vendor ID`)}.` : ""}`
      : "Counted from what has been submitted to government.";
    return { say: U.clauses(parts), rest };
  }

  function tdlView(ctx) {
    const v = ctx.v, P = v.program, groups = tilesOf(v), one = groups.flatMap((g) => g.tiles).length === 1, want = SHOW[ctx.q.show], top = sentenceFor(ctx, groups);
    const shown = groups.map((g) => ({ ...g, tiles: sortTiles(g.tiles.filter((t) => !want || t.say.label === want)) })).filter((g) => g.tiles.length).map((g) => ({ ...g, worst: g.tiles[0] })).sort((a, b) => RANK[a.worst.say.label] - RANK[b.worst.say.label] || (a.customer.id < b.customer.id ? -1 : 1));
    const n = shown.reduce((a, g) => a + g.tiles.length, 0);
    const dates = `<span>${esc(P.name)}</span>${fresh("live", v.asOf)}${v.internal ? fresh("snapshot", v.s.snapshot.asOf) : ""}`;
    const about = v.internal ? `Counts are live. Where a tile says was, that is the ${shortDate(v.s.snapshot.asOf)} snapshot. Funded and billed come from the cost ledger, ${shortDate(P.ledgerAsOf)}.` : v.persona.id === "gov" ? `Funded comes from the contract file, ${shortDate(P.contractFileAsOf)}.` : "Travel, purchases, and money are not part of this view.";
    const filter = want ? `<p class="map-filter" role="status">Showing ${plural(n, "TDL")} ${want === "On track" ? "on track" : want === "Watch" ? "on watch" : "at risk"}. ${link(here(ctx, { show: "" }), `Show all ${v.tdls.length}`)}</p>` : "";
    const body = shown.length ? shown.map((g) => `<section class="band${one ? " band-one" : ""}" aria-label="${esc(g.customer.name)}"><header><h2>${esc(g.customer.name)}</h2><p>${v.people.some((p) => p.id === g.customer.approver) ? `Approver <br>${U.who(v, g.customer.approver)}` : g.customer.approver ? "" : "No approver named"}</p></header><ul class="tiles">${g.tiles.map((t) => tile(ctx, t)).join("")}</ul></section>`).join("") : teach({ what: "No TDL here right now", who: "TDLs move between at risk, on watch, and on track as their records change.", good: "A quiet map is a good map." });
    return `${opening(ctx, "tdls", { dates, ...top })}${filter}<div class="bands">${body}</div>
      <p class="map-about">${about} <button type="button" class="linkish" data-act="defs" data-ids="${v.internal ? "health,late,soon,tar,tr,burn,snapshot" : v.persona.id === "gov" ? "late,soon,tar,tr,ceiling,funded" : "late,soon"}">What these words mean</button></p>${v.internal && !want ? timing(ctx) : ""}`;
  }

  /* Procurement timing. Three legs, each on its own scale. */
  const W = 380, H = 168, L = 26, R = 8, T0 = 14, B = 24;
  const dayCount = (n) => `${n} ${n === 1 ? "day" : "days"}`;
  const readout = (m, spread) => (m.n ? (spread ? `${m.label}: ${m.days.slice().sort((a, b) => a - b).join(", ")} days. Median ${m.median}.` : `${m.label}: ${dayCount(m.median)}, ${plural(m.n, "purchase")}`) : `${m.label}: nothing closed`);
  function chart(c, spread) {
    const top = Math.ceil((c.max + 1) / 5) * 5, step = (W - L - R) / c.months.length, x = (i) => L + step * (i + 0.5), y = (d) => T0 + (H - T0 - B) * (1 - d / top);
    const ticks = Array.from({ length: Math.floor(top / 10) + 1 }, (_, i) => i * 10), pts = c.months.map((m, i) => (m.n ? [x(i), y(m.median)] : null));
    const grid = ticks.map((d) => `<line class="cy-grid" x1="${L}" x2="${W - R}" y1="${y(d)}" y2="${y(d)}"/><text x="${L - 7}" y="${y(d) + 4}" text-anchor="end">${d}</text>`).join("");
    // Equal values sit side by side, so every closed purchase stays visible.
    const dots = (m, i) => m.days.slice().sort((a, b) => a - b).map((d, k, l) => { const same = l.filter((z) => z === d).length, at = k - l.indexOf(d); return `<circle class="cy-dot" cx="${(x(i) + (at - (same - 1) / 2) * 10).toFixed(1)}" cy="${y(d).toFixed(1)}" r="4"/>`; }).join("");
    const mark = c.months.map((m, i) => (m.n ? `<g class="cy-m" data-i="${i}">${spread ? `${dots(m, i)}<line class="cy-mid" x1="${x(i) - 17}" x2="${x(i) + 17}" y1="${y(m.median)}" y2="${y(m.median)}"/>` : `<circle class="cy-pt" cx="${x(i)}" cy="${y(m.median)}" r="4.5"/><text class="cy-val" x="${x(i)}" y="${y(m.median) - 11}" text-anchor="middle">${m.median}</text>`}</g>` : "")).join("");
    return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${grid}<line class="cy-hair" x1="0" x2="0" y1="${T0}" y2="${H - B}"/>${spread ? "" : `<path class="cy-line" d="${pts.map((p, i) => (p ? `${i && pts[i - 1] ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}` : "")).join("")}"/>`}${mark}${c.months.map((m, i) => `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(m.label.slice(0, 3))}</text>`).join("")}</svg>`;
  }
  function timing(ctx) {
    const legs = M.cycles(ctx.v), how = ["spread", "table"].includes(ctx.q.timing) ? ctx.q.timing : "month";
    if (!legs.length || !legs[0].n) return "";
    const slow = legs.reduce((a, c) => (c.median > a.median ? c : a)), done = slow.months.filter((m) => m.n), a = done[0], z = done[done.length - 1];
    const picks = [["month", "By month"], ["spread", "Every purchase"], ["table", "Table"]].map(([id, name]) => ({ id, name, href: here(ctx, { view: "tdls", timing: id === "month" ? "" : id }) }));
    const say = `${slow.name} is the slowest leg. It took ${dayCount(a.median)} in ${a.label} and ${dayCount(z.median)} in ${z.label}.`;
    const body = how === "table"
      ? `<div class="scroll" tabindex="0" role="region" aria-label="Purchase timing by month"><table class="simple cy-table"><thead><tr><th scope="col">Month closed</th>${legs.map((c) => `<th scope="col">${esc(c.name)}, median</th><th scope="col">Every purchase</th>`).join("")}</tr></thead><tbody>${legs[0].months.map((m, i) => `<tr><th scope="row">${esc(m.label)}</th>${legs.map((c) => `<td>${c.months[i].n ? dayCount(c.months[i].median) : "None"}</td><td>${c.months[i].days.slice().sort((p, q) => p - q).join(", ")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
      : `<div class="cycs">${legs.map((c) => `<figure class="cyc" tabindex="0" role="group" data-cyc="${c.key}" aria-label="${esc(c.name)}. ${dayCount(c.median)} is typical. ${plural(c.n, "purchase")} closed. Use the left and right arrow keys to read each month."><figcaption><h3>${esc(c.name)}</h3><p><b>${c.median}</b> days typical</p></figcaption>${chart(c, how === "spread")}<p class="cy-read" role="status">${esc(readout(c.months[c.months.length - 1], how === "spread"))}</p></figure>`).join("")}</div>`;
    return `<section class="map-sec" id="timing"><header class="map-sec-h"><div><h2>How long a purchase takes</h2><p>${esc(say)}</p></div>${seg(picks, how, "Ways to see purchase timing")}</header>${body}
      <p class="map-about">${plural(legs[0].n, "closed purchase")}, ${esc(legs[0].months[0].label)} to ${esc(legs[0].months[legs[0].months.length - 1].label)}. Typical means the median: half took less time and half took more. Each leg has its own scale, in days. ${fresh("live", ctx.v.asOf)}</p></section>`;
  }

  /* People. A map of who carries what, left to right: program, leads, TDLs, the people outside. */
  const TEAMS = [["Program office", "Finance"], ["Delivery"], null, ["Government", "Stakeholders"]];
  function linksOf(v, people) {
    const out = [], has = (id) => people.some((p) => p.id === id);
    people.forEach((p) => {
      if (p.reportsTo && has(p.reportsTo)) out.push([p.reportsTo, p.id, "boss"]);
      p.leads.forEach((t) => out.push([p.id, t, "leads"]));
      p.approves.forEach((c) => out.push([c, p.id, "approves"]));
      p.follows.filter((t) => v.tdls.some((x) => x.id === t)).forEach((t) => out.push([t, p.id, "follows"]));
    });
    return out;
  }
  // Everything one person or TDL touches. Approvers also light the TDLs under their customer.
  function reach(v, links, id) {
    const on = new Set([id]);
    links.forEach(([a, b]) => { if (a === id) on.add(b); if (b === id) on.add(a); });
    v.customers.forEach((c) => { if (on.has(c.id) && c.approver === id) v.tdls.filter((t) => t.customer === c.id).forEach((t) => on.add(t.id)); });
    const t = v.tdls.find((x) => x.id === id);
    if (t) { on.add(t.customer); const c = v.customers.find((x) => x.id === t.customer); if (c && c.approver) on.add(c.approver); }
    return on;
  }
  function personPanel(ctx, p, people) {
    const v = ctx.v, boss = people.find((x) => x.id === p.reportsTo), team = people.filter((x) => x.reportsTo === p.id), first = p.name.split(" ")[0];
    const names = (l) => l.map((x) => link(here(ctx, { who: x.id }), x.name)).join(", ");
    const tdl = (id) => { const t = v.tdls.find((x) => x.id === id); return `<li>${link(`#/tdl/${id}`, `${id} ${t.name}`)}</li>`; };
    const mine = p.follows.filter((t) => v.tdls.some((x) => x.id === t));
    return `<h2>${esc(p.name)}</h2><p class="muted">${esc(p.title)}</p>
      ${p.holds === null ? "" : `<p class="wp-n"><b>${p.holds}</b> open ${p.holds === 1 ? "record" : "records"} right now</p>`}
      <p><a class="btn" href="#/person/${p.id}">${p.holds ? `See ${esc(first)}'s queue` : `Open ${esc(first)}'s record`}</a></p>
      <dl class="wp-f">${[p.leads.length && ["Leads", `<ul>${p.leads.map(tdl).join("")}</ul>`], boss && ["Reports to", names([boss])], team.length && ["Manages", names(team)], p.approves.length && ["Approves for", p.approves.map((c) => esc(v.customers.find((x) => x.id === c).name)).join(", ")], mine.length && ["Follows", `<ul>${mine.map(tdl).join("")}</ul>`], p.seats.length && ["Reviews", `<ul>${p.seats.map((s) => `<li>${link(M.hrefOf(s.wf), s.name)}</li>`).join("")}</ul>`]].filter(Boolean).map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join("")}</dl>`;
  }
  function peopleView(ctx) {
    const v = ctx.v, groups = M.org(v), people = groups.flatMap((g) => g.people), tiles = tilesOf(v), on = people.some((p) => p.id === ctx.q.who) ? ctx.q.who : "";
    const node = (p, deep) => `<li class="${deep ? "wn-in" : ""}"><button type="button" class="wn" id="who-${p.id}" data-act="map-who" data-id="${p.id}" data-node="${p.id}" aria-pressed="${p.id === on}"><b>${esc(p.name)}</b>${p.holds ? `<i>${p.holds} open</i>` : ""}<span>${esc(p.title)}</span></button>${p.id === on ? `<a class="wn-go" href="#/person/${p.id}" aria-label="Open ${esc(p.name)}">Open</a>` : ""}</li>`;
    const team = (name) => {
      const g = groups.find((x) => x.team === name); if (!g) return "";
      const depth = (p) => { const b = g.people.find((x) => x.id === p.reportsTo); return b ? 1 + depth(b) : 0; };
      return `<section><h2>${esc(name)}</h2><ul>${g.people.map((p) => node(p, depth(p))).join("")}</ul></section>`;
    };
    const cols = TEAMS.map((names) => (names ? names.map(team).join("") : tiles.map((g) => `<section><h2 data-node="${g.customer.id}">${esc(g.customer.name)}</h2><ul>${g.tiles.map((t) => `<li><a class="wn" data-node="${t.tdl.id}" href="#/tdl/${t.tdl.id}"><b>${esc(t.tdl.name)}</b><span>${t.tdl.id} ${status(t.say.label)}</span></a></li>`).join("")}</ul></section>`).join("")));
    const kind = ["wm-prog", "wm-lead", "wm-tdl", "wm-out"];
    const holding = people.filter((p) => p.holds).sort((a, b) => b.holds - a.holds || (a.name < b.name ? -1 : 1)), leads = people.filter((p) => p.leads.length);
    const calm = `<h2>Pick a person</h2><p class="quiet">Their TDLs, their boss, their reports, and the customers they approve for light up.</p>`;
    const rest = v.internal ? `${calm}<h3>Holding the most right now</h3><ol class="wp-top">${holding.slice(0, 4).map((p) => `<li>${link(here(ctx, { who: p.id }), p.name)}<span>${p.holds}</span></li>`).join("")}</ol>` : calm;
    const say = leads.length === 1 && v.tdls.length === 1
      ? U.clauses([{ text: `${leads[0].name} leads the TDL you follow`, href: `#/person/${leads[0].id}` }])
      : U.clauses([{ text: `${some(leads.length)} ${leads.length === 1 ? "person leads" : "people lead"} ${v.tdls.length} TDLs`, href: here(ctx, { who: "" }) }].concat(holding.length ? [{ text: `${holding[0].name} holds the most open work`, href: here(ctx, { who: holding[0].id }) }] : []));
    const bare = v.internal ? M.openRoles(v.s) : [];
    const top = opening(ctx, "people", { dates: `<span>${plural(people.length, "person", "people")} on this map</span>${fresh("live", v.asOf)}`, say, rest: bare.length ? `${M.cap(some(bare.length))} reviewer ${bare.length === 1 ? "role has" : "roles have"} nobody in ${bare.length === 1 ? "it" : "them"}: ${[...new Map(bare.map((b) => [b.wf.id, b.wf])).values()].map((w) => link(M.hrefOf(w.id), `${w.name} workflow`)).join(", ")}.` : v.internal ? "Every required reviewer role has someone in it." : "The people behind the records you can see." });
    return `${top}<div class="who-wrap"><div class="who-map" data-on="${on}" data-cols="${cols.filter(Boolean).length}"><svg class="who-lines" aria-hidden="true"></svg>${cols.map((c, i) => (c ? `<div class="wm-col ${kind[i]}">${c}</div>` : "")).join("")}</div>
      <aside class="who-side" aria-label="Selected person"><div data-panel=""${on ? " hidden" : ""}>${rest}</div>${people.map((p) => `<div data-panel="${p.id}"${p.id === on ? "" : " hidden"}>${personPanel(ctx, p, people)}</div>`).join("")}${on ? '<button type="button" class="linkish" data-act="map-who" data-id="">Clear</button>' : ""}</aside></div>`;
  }
  G.on("map-who", (el, e, api) => { const q = api.ctx().q; api.setQ({ who: el.dataset.id === q.who ? "" : el.dataset.id }); });

  /* Subcontractors. The missing join comes first, in plain words. */
  const freeVendors = (v) => v.vendors.filter((x) => !v.subs.some((s) => s.vendor === x.id));
  const shares = (x, max) => `<ul class="shares">${x.shares.map((w) => `<li>${link(`#/tdl/${w.tdl}`, w.tdl)}<b>${w.pct}%</b><i style="width:${((w.pct / max) * 100).toFixed(1)}%"></i></li>`).join("")}</ul>`;
  const matchTool = (v, x) => (canMatch(v) ? (freeVendors(v).length ? `<button type="button" class="btn primary" data-act="match-open" data-id="${x.id}" id="match-${x.id}">Match a Vendor ID</button>` : '<span class="quiet">No Vendor ID is free. Every one on file already belongs to a subcontractor.</span>') : '<span class="quiet">Finance or a program admin can match it.</span>');
  const waiting = (v, x) => `${x.unmatchedSince ? `Open since ${date(x.unmatchedSince)}, ${plural(M.days(x.unmatchedSince, v.asOf), "day")}. ` : ""}${plural(x.chains.length, "purchase")} ${x.chains.length === 1 ? "uses" : "use"} this subcontractor.`;
  function vendorView(ctx) {
    const v = ctx.v, all = M.subcontractors(v), loose = v.internal ? all.filter((x) => !x.matched) : [], rest = all.filter((x) => !loose.includes(x)), max = Math.max(...all.flatMap((x) => x.shares.map((w) => w.pct)), 1);
    const free = freeVendors(v);
    const say = v.internal && loose.length ? U.clauses([{ tone: "bad", text: `${some(loose.length)} of ${some(all.length)} subcontractors ${loose.length === 1 ? "has" : "have"} no Vendor ID`, href: loose.length === 1 ? ctx.peek(loose[0].id) : here(ctx, {}) }]) : v.internal ? "Every subcontractor has a Vendor ID." : `${M.cap(some(all.length))} subcontractors support this task order.`;
    const tdls = new Set(all.flatMap((x) => x.tdls)).size;
    const top = opening(ctx, "vendors", { dates: `<span>${plural(all.length, "subcontractor")}</span>${fresh("live", v.asOf)}`, say, rest: `Between them they support ${tdls === v.tdls.length ? `all ${tdls}` : `${tdls} of ${v.tdls.length}`} TDLs.` });
    const head = (x) => `<div class="sub-id">${v.internal ? `<p>${status(x.matched ? "Matched" : "Unmatched")}</p>` : ""}<h2>${peekLink(ctx, x.id, x.name)}</h2><p class="quiet">${v.internal && x.matched ? `Vendor record ${peekLink(ctx, x.vendor, x.vendor)}` : ""}</p></div>`;
    const buys = (x) => { const open = x.chains.filter((c) => !M.isTerminal(c)).length; return `<p class="sub-buys">${x.chains.length ? `<b>${x.chains.length}</b> ${x.chains.length === 1 ? "purchase" : "purchases"}<br><span>${open ? `${open} still open` : "None open"}</span>` : "No purchases yet"}</p>`; };
    return `${top}${loose.map((x) => `<section class="sub sub-loose" data-key="${x.id}">${head(x)}<div class="sub-say"><p>${waiting(v, x)}</p>${free.length ? `<p>${free.length === 1 ? "One Vendor ID is free" : `${M.cap(some(free.length))} Vendor IDs are free`}: ${free.map((y) => peekLink(ctx, y.id, `${y.id} ${y.name}`)).join(", ")}.</p>` : ""}<div class="btns">${matchTool(v, x)}</div></div>${shares(x, max)}${buys(x)}</section>`).join("")}
      <div class="subs"><p class="subs-h"><span>Subcontractor</span><span>Share of the work on each TDL</span><span>Purchases</span></p>${rest.map((x) => `<section class="sub" data-key="${x.id}">${head(x)}${shares(x, max)}${buys(x)}</section>`).join("")}</div>
      <p class="map-about">Workshare is the percent of a TDL's work that subcontractor does. The bars share one scale, 0 to ${max} percent.</p>`;
  }
  G.on("match-open", (el, e, api) => {
    const v = api.ctx().v, x = v.subs.find((s) => s.id === el.dataset.id);
    if (!x || !canMatch(v)) return;
    api.dialog(`<form data-act="match" data-id="${x.id}"><h2>Match ${esc(x.name)}</h2><p>A Vendor ID belongs to one subcontractor. Only the free ones are listed.</p><label>Vendor record <select name="vendor" required id="vend"><option value="">Pick a vendor</option>${freeVendors(v).map((y) => `<option value="${y.id}">${y.id} ${esc(y.name)}</option>`).join("")}</select></label><div class="dlg-foot"><button class="btn primary">Match vendor</button><button type="button" class="btn" data-act="close">Cancel</button></div></form>`);
  });

  /* Documents. What government accepted, and the papers around it, side by side per TDL. */
  const AUDIENCE = { internal: "Program team only", government: "Program team and government", external: "Program team, government, and invited stakeholders" };
  const sees = (d) => (d.state === "Final" ? AUDIENCE[d.audience] : d.audience === "internal" ? "Draft. Program team only" : `Draft. Program team only until it is final, then ${d.audience === "government" ? "government too" : "government and invited stakeholders too"}`);
  function docLine(ctx, d, t) {
    const name = t && d.name.startsWith(`${t.name} `) ? M.cap(d.name.slice(t.name.length + 1)) : d.name;
    return `<li>${peekLink(ctx, d.id, name)}<span>${esc(sees(d))}</span></li>`;
  }
  function docView(ctx) {
    const v = ctx.v, whole = ctx.q.tdl === "whole" && v.documents.some((d) => !d.tdl), pick = whole || v.tdls.some((t) => t.id === ctx.q.tdl) ? ctx.q.tdl : "", list = v.tdls.filter((t) => !pick || t.id === pick), total = v.tdls.reduce((a, t) => a + M.accepted(v, t.id).length, 0), drafts = v.documents.filter((d) => d.state !== "Final").length;
    const parts = [{ text: `${some(total)} ${total === 1 ? "deliverable is" : "deliverables are"} accepted`, href: "#/work?scope=all&module=deliverable&state=Approved", tone: "good" }];
    const say = U.clauses(parts, `, and ${some(v.documents.length)} ${v.documents.length === 1 ? "document is" : "documents are"} ${v.internal ? "on file" : "shared with you"}.`);
    const top = opening(ctx, "documents", { dates: `<span>${v.tdls.length === 1 ? esc(v.tdls[0].name) : `${v.tdls.length} TDLs`}</span>${fresh("live", v.asOf)}`, say, rest: v.internal ? `${drafts ? `${M.cap(some(drafts))} ${drafts === 1 ? "is" : "are"} still in draft, so only the program team sees ${drafts === 1 ? "it" : "them"}. ` : ""}This prototype holds records about documents, not the files.` : "This prototype holds records about documents, not the files." });
    const wide = v.documents.filter((d) => !d.tdl);
    const accepted = (t) => {
      const l = M.accepted(v, t.id), line = (d) => `<li>${peekLink(ctx, d.id, d.title)}<span>Accepted ${date(d.approvedOn)}</span></li>`, cut = pick ? l.length : 3;
      return l.length ? `<ul class="docs">${l.slice(0, cut).map(line).join("")}</ul>${l.length > cut ? `<details class="more" data-keep="acc-${t.id}"><summary>Show ${l.length - cut} more</summary><ul class="docs">${l.slice(cut).map(line).join("")}</ul></details>` : ""}` : teach({ what: "Nothing accepted yet", who: "A deliverable lands here when government gives final approval.", good: "Good looks like one accepted report for every month of work." });
    };
    const papers = (t) => { const l = v.documents.filter((d) => d.tdl === t.id); return l.length ? `<ul class="docs">${l.map((d) => docLine(ctx, d, t)).join("")}</ul>` : teach({ what: "No documents yet", who: "The TDL lead adds the work plan, minutes, and notes.", good: "" }); };
    return `${top}${v.tdls.length > 1 ? `<div class="filters doc-f"><label>TDL <select data-q="tdl" id="doc-tdl">${U.opts([["", "All TDLs"], ...v.tdls.map((t) => [t.id, `${t.id} ${t.name}`]), ...(wide.length ? [["whole", "Whole task order"]] : [])], pick)}</select></label></div>` : ""}
      <div class="doc-rows">${list.map((t) => `<section class="doc-row" aria-label="${t.id}"><header><h2>${link(`#/tdl/${t.id}`, t.name)}</h2><p class="quiet">${t.id}</p></header><div><h3>Accepted deliverables <span class="n">${M.accepted(v, t.id).length}</span></h3>${accepted(t)}</div><div><h3>Documents <span class="n">${v.documents.filter((d) => d.tdl === t.id).length}</span></h3>${papers(t)}</div></section>`).join("")}
      ${wide.length && (!pick || whole) ? `<section class="doc-row" aria-label="Whole task order"><header><h2>Whole task order</h2><p class="quiet">Not tied to one TDL</p></header><div class="doc-wide"><h3>Documents <span class="n">${wide.length}</span></h3><ul class="docs">${wide.map((d) => docLine(ctx, d)).join("")}</ul></div></section>` : ""}</div>`;
  }

  const DRAW = { tdls: tdlView, people: peopleView, vendors: vendorView, documents: docView };
  G.screens.map = (ctx) => {
    let view = Object.prototype.hasOwnProperty.call(DRAW, ctx.q.view || "") ? ctx.q.view : "tdls";
    if (view === "vendors" && !ctx.v.subs.length) view = "tdls";
    return { title: `Map, ${VIEWS.find((x) => x[0] === view)[1]}`, html: `<div class="map map-${view}">${DRAW[view](ctx)}</div>` };
  };

  /* Records */
  const head = (title, line) => `<header class="rec-h"><h1 tabindex="-1">${esc(title)}</h1><p class="rec-st">${line}</p></header>`;
  const history = (v, r) => `<section id="audit"><h2>History</h2>${(r.audit || []).length ? `<ol class="feed">${r.audit.slice().reverse().map((a) => `<li><span class="muted">${shortDate(a.at)}</span><span>${U.who(v, a.actor)}: ${esc(M.cap(a.action))}${a.before !== a.after ? `. ${esc(a.before)} to ${esc(a.after)}` : ""}${a.note ? `<br><span class="quiet">${esc(a.note)}</span>` : ""}<br><span class="fresh">${esc(stampText(a.at))}</span></span></li>`).join("")}</ol>` : teach({ what: "No changes recorded", who: "Every change to this record is written here with a name and a time." })}</section>`;

  G.records.person = (ctx, id) => {
    const v = ctx.v, p = M.org(v).flatMap((g) => g.people).find((x) => x.id === id), first = p.name.split(" ")[0], me = id === v.person.id, name = (x) => link(`#/person/${x.id}`, x.name);
    const boss = v.people.find((x) => x.id === p.reportsTo), team = v.people.filter((x) => x.reportsTo === id), tiles = tilesOf(v).flatMap((g) => g.tiles);
    const tdlRow = (t) => `<li>${link(`#/tdl/${t.tdl.id}`, `${t.tdl.id} ${t.tdl.name}`)}${status(t.say.label)}<span class="quiet">${esc(t.say.why)}</span></li>`;
    const list = (ids) => `<ul class="led">${tiles.filter((t) => ids.includes(t.tdl.id)).map(tdlRow).join("")}</ul>`;
    const follows = v.tdls.filter((t) => p.follows.includes(t.id));
    const invite = (t) => (v.internal ? v.s.invites.find((i) => i.person === id && i.tdl === t.id) : null);
    let queue = "";
    if (v.internal) {
      const work = M.heldBy(v, id).map((w) => (w.state === "Scheduled" && !w.overdue ? { ...w, dueIn: M.days(v.asOf, w.due) } : w));
      const order = (w) => (w.overdue ? 0 : typeof w.dueIn === "number" ? 2 : 1);
      work.sort((a, b) => order(a) - order(b) || (b.overdue || 0) - (a.overdue || 0) || (a.dueIn ?? 0) - (b.dueIn ?? 0) || (b.age || 0) - (a.age || 0) || (a.id < b.id ? -1 : 1));
      const line = (w) => U.row({ ...U.count(w), key: w.id, href: ctx.peek(w.id), title: w.title, detail: `${esc(w.kind)} ${w.id}${w.tdl ? `, ${w.tdl}` : ""}`, side: status(w.state) });
      const now = work.filter((w) => order(w) < 2), later = work.filter((w) => order(w) === 2);
      queue = `<section><h2>In ${esc(first)}'s hands right now <span class="n">${work.length}</span></h2>${now.length ? `<ul>${now.map(line).join("")}</ul>` : `<p class="quiet">${work.length ? "Nothing is waiting on them today." : ""}</p>`}${later.length ? `<details class="more" data-keep="later"${now.length ? "" : " open"}><summary>${plural(later.length, "scheduled deliverable")} still to come</summary><ul>${later.map(line).join("")}</ul></details>` : ""}${work.length ? `<p class="map-about">${fresh("live", v.asOf)}</p>` : teach({ what: "Nothing here", who: `Records land here when ${first} is the one who has to act next.`, good: "An empty queue is a good queue." })}</section>`;
    } else if (me) queue = `<section><h2>Your work</h2><p>${link("#/work", "Open your queue")}</p></section>`;
    return { title: p.name, html: `${head(p.name, `<span>${esc(p.title)}</span><span class="muted">${esc(p.team)}</span>`)}
      ${facts([boss && ["Reports to", name(boss)], team.length && ["Manages", team.map(name).join(", ")], p.approves.length && ["Approves for", p.approves.map((c) => esc(v.customers.find((x) => x.id === c).name)).join(", ")], ["On the map", link(`#/map?view=people&who=${id}`, "See connections")]])}
      ${p.leads.length ? `<section><h2>Leads <span class="n">${p.leads.length}</span></h2>${list(p.leads)}</section>` : ""}
      ${follows.length ? `<section><h2>Follows <span class="n">${follows.length}</span></h2>${list(follows.map((t) => t.id))}${follows.map(invite).filter((i) => i && i.state !== "Active").map((i) => `<p class="quiet">Invited ${date(i.sent)}. ${esc(i.state)}.</p>`).join("")}</section>` : ""}
      ${p.seats.length ? `<section><h2>Reviews</h2><ul class="led">${p.seats.map((s) => `<li>${link(M.hrefOf(s.wf), s.name)}</li>`).join("")}</ul></section>` : ""}${queue}` };
  };

  G.records.subcontractor = (ctx, id) => {
    const v = ctx.v, x = M.subcontractors(v).find((s) => s.id === id), loose = v.internal && !x.matched;
    const work = (t) => v.deliverables.filter((d) => d.tdl === t), chains = x.chains.slice().sort((a, b) => M.isTerminal(a) - M.isTerminal(b) || M.age(v, b) - M.age(v, a));
    const share = (t) => { const w = x.shares.find((y) => y.tdl === t); return w ? `${w.pct}%` : "None set"; };
    return { title: x.name, html: `${head(x.name, `${v.internal ? status(x.matched ? "Matched" : "Unmatched") : ""}<span>Subcontractor</span><span class="muted nw">${id}</span>`)}
      ${loose ? `<div class="act"><p><b>No Vendor ID yet.</b> ${waiting(v, x)}</p><div class="btns">${matchTool(v, x)}</div></div>` : v.internal ? facts([["Vendor record", peekLink(ctx, x.vendor, `${x.vendor} ${x.vendorRecord.name}`)]]) : ""}
      <section><h2>TDLs they support <span class="n">${x.tdls.length}</span></h2><div class="scroll"><table class="simple"><thead><tr><th>TDL</th><th>Workshare</th><th>Deliverables on that TDL</th></tr></thead><tbody>${x.tdls.map((t) => `<tr><td>${link(`#/tdl/${t}`, `${t} ${v.tdls.find((y) => y.id === t).name}`)}</td><td>${share(t)}</td><td>${link(`#/work?scope=all&module=deliverable&tdl=${t}`, plural(work(t).length, "deliverable"))}</td></tr>`).join("")}</tbody></table></div></section>
      <section><h2>Purchases <span class="n">${chains.length}</span> ${fresh("live", v.asOf)}</h2>${chains.length ? `<ul>${chains.map((c) => U.row({ ...(M.isTerminal(c) ? { num: "", unit: "Closed" } : { ...U.count({ age: M.age(v, c) }), tone: M.isStuck(v, c) ? "bad" : "" }), key: c.id, href: ctx.peek(c.id), title: c.title, detail: `${c.id}, ${c.tdl}, ${money(c.amount)}`, side: `${M.isStuck(v, c) ? status("Stuck") : ""}${status(c.state)}` })).join("")}</ul>` : teach({ what: "No purchases yet", who: "A TDL lead starts one with a ROM." })}</section>${v.internal ? history(v, x) : ""}` };
  };

  G.records.vendor = (ctx, id) => {
    const v = ctx.v, x = M.get(v, id), sub = M.subcontractors(v).find((s) => s.vendor === id), loose = M.subcontractors(v).filter((s) => !s.matched);
    return { title: x.name, html: `${head(x.name, `${sub ? status("Matched") : status("Open", "Free")}<span>Vendor record</span><span class="muted nw">${id}</span>`)}
      ${sub ? `${facts([["Belongs to", peekLink(ctx, sub.id, `${sub.id} ${sub.name}`)], ["Purchases", String(sub.chains.length)], ["TDLs", sub.tdls.map((t) => link(`#/tdl/${t}`, t)).join(", ")]])}` : `<p>No subcontractor uses this Vendor ID.</p>${loose.length ? `<section><h2>Subcontractors with no Vendor ID</h2><ul class="led">${loose.map((s) => `<li>${peekLink(ctx, s.id, `${s.id} ${s.name}`)}</li>`).join("")}</ul></section>` : ""}`}
      <p class="map-about">A Vendor ID ties one subcontractor to one vendor record.</p>` };
  };

  G.records.document = (ctx, id) => {
    const v = ctx.v, d = M.get(v, id), wf = d.wf && v.workflows.find((w) => w.id === d.wf);
    return { title: d.name, html: `${head(d.name, `${status(d.state)}<span>${esc(d.type)}</span><span class="muted nw">${id}</span>`)}
      <p class="note">There is no file behind this record. The prototype tracks that a document exists, who owns it, and who can see it.</p>
      ${facts([["Who can see it", esc(sees(d))], ["TDL", d.tdl ? link(`#/tdl/${d.tdl}`, `${d.tdl} ${v.tdls.find((t) => t.id === d.tdl).name}`) : "Whole task order"], ["Owner", U.who(v, d.owner)], ["Updated", date(d.updated)], wf && ["Template for", link(M.hrefOf(wf.id), `${wf.name} workflow`)]])}
      ${history(v, d)}` };
  };

  /* One palette action, for the people who can take it. */
  G.command((ctx) => (canMatch(ctx.v) && freeVendors(ctx.v).length ? ctx.v.subs.filter((x) => !x.vendor).map((x) => ({ id: `match-${x.id}`, label: `Match a Vendor ID for ${x.name}`, hint: "Subcontractors", run: (api) => { const b = document.createElement("button"); b.dataset.id = x.id; G.hooks.on["match-open"](b, null, api); } })) : []));

  /* After each draw: chart reading, and the lines on the people map. */
  function wireCharts(main, ctx) {
    const legs = main.querySelector(".cyc") ? M.cycles(ctx.v) : [], spread = ctx.q.timing === "spread";
    main.querySelectorAll(".cyc").forEach((fig) => {
      const c = legs.find((x) => x.key === fig.dataset.cyc), last = c.months.length - 1, svg = fig.querySelector("svg"), hair = fig.querySelector(".cy-hair"), out = fig.querySelector(".cy-read"), step = (W - L - R) / c.months.length;
      let at = last;
      const show = (i, live) => {
        at = Math.max(0, Math.min(last, i));
        fig.classList.toggle("reading", live);
        fig.querySelectorAll(".cy-m").forEach((g) => g.classList.toggle("on", +g.dataset.i === at));
        hair.setAttribute("x1", L + step * (at + 0.5)); hair.setAttribute("x2", L + step * (at + 0.5));
        const text = readout(c.months[at], spread);
        if (out.textContent !== text) out.textContent = text;
      };
      svg.addEventListener("pointermove", (e) => { const b = svg.getBoundingClientRect(); show(Math.floor((((e.clientX - b.left) / b.width) * W - L) / step), true); });
      svg.addEventListener("pointerleave", () => show(last, document.activeElement === fig));
      fig.addEventListener("focus", () => show(at, true));
      fig.addEventListener("blur", () => show(last, false));
      fig.addEventListener("keydown", (e) => { const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: last }[e.key]; if (to === undefined) return; e.preventDefault(); show(to, true); });
      show(last, false);
    });
  }
  let watcher = null;
  function wirePeople(main, ctx) {
    if (watcher) { watcher.disconnect(); watcher = null; }
    const map = main.querySelector(".who-map");
    if (!map) return;
    const v = ctx.v, people = M.org(v).flatMap((g) => g.people), links = linksOf(v, people), svg = map.querySelector(".who-lines"), pinned = map.dataset.on, nodes = {}, panels = [...main.querySelectorAll("[data-panel]")];
    map.querySelectorAll("[data-node]").forEach((n) => { nodes[n.dataset.node] = n; });
    function draw() {
      const box = map.getBoundingClientRect(), at = (n) => { const b = n.getBoundingClientRect(); return { l: b.left - box.left, r: b.right - box.left, y: b.top - box.top + b.height / 2 }; };
      svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
      svg.innerHTML = links.filter(([a, b]) => nodes[a] && nodes[b]).map(([a, b, kind]) => {
        const p = at(nodes[a]), q = at(nodes[b]), same = q.l < p.r;
        const d = same ? `M${p.l + 2} ${p.y}C${p.l - 14} ${p.y} ${p.l - 14} ${q.y} ${q.l - 2} ${q.y}` : `M${p.r + 4} ${p.y}C${(p.r + q.l) / 2} ${p.y} ${(p.r + q.l) / 2} ${q.y} ${q.l - 4} ${q.y}`;
        return `<path class="wl wl-${kind}" data-a="${a}" data-b="${b}" d="${d}"/>`;
      }).join("");
    }
    function light(id) {
      const on = id ? reach(v, links, id) : null;
      map.classList.toggle("lit", !!on);
      Object.entries(nodes).forEach(([k, n]) => { n.classList.toggle("on", !!on && on.has(k)); n.classList.toggle("me", k === id); });
      svg.querySelectorAll(".wl").forEach((p) => p.classList.toggle("on", !!on && (p.dataset.a === id || p.dataset.b === id || (!!v.tdls.find((t) => t.id === id) && p.classList.contains("wl-approves") && on.has(p.dataset.a)))));
      const panel = panels.some((p) => p.dataset.panel === id) ? id : pinned;
      panels.forEach((p) => { p.hidden = p.dataset.panel !== panel; });
    }
    const nodeOf = (e) => { const n = e.target.closest("[data-node]"); return n && nodes[n.dataset.node] ? n.dataset.node : ""; };
    // A picked person stays lit under the mouse. The keyboard always shows what it is on.
    map.addEventListener("pointerover", (e) => { if (!pinned) light(nodeOf(e)); });
    map.addEventListener("pointerleave", () => { if (!pinned) light(""); });
    map.addEventListener("focusin", (e) => light(nodeOf(e) || pinned));
    map.addEventListener("focusout", (e) => { if (!map.contains(e.relatedTarget)) light(pinned); });
    draw(); light(pinned);
    watcher = new ResizeObserver(() => { draw(); light(pinned); });
    watcher.observe(map);
  }
  G.after((main, ctx) => { wireCharts(main, ctx); wirePeople(main, ctx); });
})(window);
