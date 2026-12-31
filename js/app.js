// The shell: addresses, drawing, the drawer, shared events, and browser storage. Owned by the integrator.
// Surfaces plug in through window.Ground. See docs/CONTRACTS-V2.md.
(function () {
  "use strict";
  const M = window.GroundModel, U = window.GroundUI, SEED = window.GROUND_SEED, G = window.Ground;
  const { esc, store, toast, dialog, closeDialog } = U;
  const $ = (s) => document.querySelector(s);

  let persona = store.get("persona", "admin");
  if (!SEED.personas.some((p) => p.id === persona)) persona = "admin";
  let state, view, index, route = { path: [], q: {} }, lastPath = null, lastOpen = "", lastAt = "";
  const sel = new Set(), kept = {};

  function refresh() { view = M.view(state, persona); index = M.searchIndex(view); }
  function load() {
    state = M.create(SEED, store.get("changes", []));
    refresh();
    if (state.skipped) toast(`${M.plural(state.skipped, "saved change")} could not be replayed, so the rest loaded without it.`);
  }

  /* Addresses. V1 links still work. */
  const OLD = [[/^home$/, "today"], [/^tdls$/, "map"], [/^tdls\/(.+)$/, "tdl/ID"], [/^people\/(.+)$/, "person/ID"], [/^(?:deliverables|travel|procurement|documents|financial\/(?:recon|codes|invoices))\/(.+)$/, "record/ID"], [/^deliverables$/, "work?scope=all&module=deliverable"], [/^travel$/, "work?scope=all&module=tar"], [/^procurement$/, "work?scope=all&module=chain"], [/^documents$/, "map?view=documents"], [/^financial$/, "money"], [/^admin\/workflows\/(.+)$/, "admin/ID"]];
  function read() {
    let raw = location.hash.replace(/^#\/?/, "");
    const bare = raw.split("?")[0], old = OLD.find(([re]) => re.test(bare));
    if (old) { raw = old[1].replace("ID", (old[0].exec(bare) || [])[1] || ""); history.replaceState(null, "", `#/${raw}`); }
    const cut = raw.indexOf("?"), path = cut < 0 ? raw : raw.slice(0, cut), qs = cut < 0 ? "" : raw.slice(cut + 1);
    route = { path: path.split("/").filter(Boolean), q: Object.fromEntries(new URLSearchParams(qs)) };
    if (!route.path.length) route.path = ["today"];
  }
  function build(q) {
    const all = { ...q };
    Object.keys(all).forEach((k) => { if (all[k] === "" || all[k] === null || all[k] === undefined) delete all[k]; });
    const qs = new URLSearchParams(all).toString();
    return `#/${route.path.join("/")}${qs ? `?${qs}` : ""}`;
  }
  function setQ(patch, replace) {
    const h = build({ ...route.q, ...patch });
    if (h === location.hash) draw();
    else if (replace) { history.replaceState(null, "", h); read(); draw(); }
    else location.hash = h;
  }
  const peek = (id) => build({ ...route.q, open: id });
  const densityNow = () => (store.get("density", {})[persona] === "compact" ? "compact" : "comfortable");
  const ctxOf = (mode) => ({ v: view, q: route.q, path: route.path, sel, index, mode, peek, density: densityNow() });

  function missing() {
    return { title: "Not in this view", html: `<div class="page-h"><h1 tabindex="-1">Not in this view</h1><p>There is no record or screen here for the ${esc(view.persona.label.toLowerCase())} view. The ID may be wrong, or it may belong to another view.</p></div><p><a class="btn" href="#/today">Go to Today</a></p>` };
  }
  function recordOf(id, mode) {
    const make = G.records[M.kindOf(id)];
    if (!make || !M.get(view, id)) return null;
    const r = make(ctxOf(mode), id);
    // Every record says how fresh it is, even when its own markup does not.
    const live = r.html.includes("data-fresh") ? "" : `<p class="rec-live">${U.fresh("live", view.asOf)}</p>`;
    return { ...r, html: `<article class="rec" data-record="${esc(id)}">${r.html}${live}</article>` };
  }
  function screen() {
    const [a, b] = route.path, ctx = ctxOf("page"), is = (kind) => M.kindOf(b) === kind && M.get(view, b);
    if ((a === "record" || a === "person") && b) return recordOf(b, "page") || missing();
    if (a === "tdl" && b) return is("tdl") ? G.screens.tdl(ctx, b) : missing();
    if (a === "search" || a === "ask") return G.screens[a](ctx);
    if (!view.nav.includes(a)) return missing();
    if (b) return a === "admin" && is("workflow") ? G.screens.workflow(ctx, b) : missing();
    return G.screens[a](ctx);
  }

  function chrome() {
    const home = { subcontractor: "map", vendor: "map", document: "map", recon: "money", code: "money", definition: "" }, kind = M.kindOf(route.path[1] || "");
    const here = route.path[0] === "record" ? (kind in home ? home[kind] : "work") : { tdl: "map", person: "map" }[route.path[0]] || route.path[0], n = M.workItems(view).length;
    $("#nav").innerHTML = view.nav.map((k) => `<a href="#/${k}"${k === here ? ' aria-current="page"' : ""}>${M.TAB_TITLES[k]}${k === "work" ? ` <span class="n">${n}</span>` : ""}</a>`).join("");
    $("#persona").innerHTML = state.personas.map((p) => `<option value="${p.id}"${p.id === persona ? " selected" : ""}>${esc(p.label)}, ${esc(U.nameOf(view, p.person))}</option>`).join("");
    $("#changes").textContent = state.log.length ? `${M.plural(state.log.length, "change")} saved in this browser only.` : "Changes save in this browser only.";
    $("#reset").hidden = !state.log.length;
    const d = densityNow();
    document.body.dataset.density = d;
    $("#density").textContent = d === "compact" ? "Use comfortable spacing" : "Use compact spacing";
  }

  /* Drawing. The page is rebuilt from the view each time, then focus, scroll, and open sections are put back. */
  function draw(nav) {
    const main = $("#main"), path = `${persona}/${route.path.join("/")}`, moved = path !== lastPath;
    const f = document.activeElement, keep = !moved && f && f.id && (main.contains(f) || $("#drawer").contains(f)) ? { id: f.id, a: f.selectionStart, b: f.selectionEnd } : null;
    const y = window.scrollY, box = main.querySelector(".scroll"), bx = !moved && box ? [box.scrollLeft, box.scrollTop] : null;
    const menus = moved || nav ? [] : [...main.querySelectorAll("details.menu[open]")].map((x) => x.id).filter(Boolean);
    if (moved) sel.clear();
    const out = screen(), mem = kept[path] || (kept[path] = {});
    document.title = `${out.title}, Ground prototype`;
    main.innerHTML = out.html;
    main.dataset.surface = route.path[0];
    main.querySelectorAll("details[data-keep]").forEach((d) => {
      if (d.dataset.keep in mem) d.open = mem[d.dataset.keep];
      d.addEventListener("toggle", () => { mem[d.dataset.keep] = d.open; });
    });
    menus.forEach((id) => { const d = document.getElementById(id); if (d) d.open = true; });
    chrome();
    drawer(moved);
    G.hooks.after.forEach((fn) => fn(main, ctxOf("page"), api));
    const nb = main.querySelector(".scroll");
    if (bx && nb) { nb.scrollLeft = bx[0]; nb.scrollTop = bx[1]; }
    if (!moved) window.scrollTo(0, y);
    if (keep) {
      const el = document.getElementById(keep.id);
      if (el) { el.focus({ preventScroll: true }); if (typeof keep.a === "number") { try { el.setSelectionRange(keep.a, keep.b); } catch (e) { /* not a text field */ } } }
    }
    if (moved) {
      window.scrollTo(0, 0);
      if (lastPath !== null && !route.q.open) { const h = main.querySelector("h1"); if (h) h.focus({ preventScroll: true }); }
    }
    // Jump to a section when the address first names it, not on every later change.
    if (route.q.at && (moved || (nav && route.q.at !== lastAt)) && !route.q.open) jump(route.q.at);
    lastAt = route.q.at || "";
    lastPath = path;
  }

  function jump(id) { const el = document.getElementById(id); if (!el) return; if (el.tagName === "DETAILS") el.open = true; el.scrollIntoView({ block: "start" }); }

  /* The drawer sits beside the page, so the list behind it stays usable. ?open=ID shows any record. */
  function drawer(moved) {
    const el = $("#drawer"), id = route.q.open || "", r = id ? recordOf(id, "drawer") : null;
    document.querySelectorAll("#main [data-key]").forEach((x) => x.classList.toggle("on", !!id && x.dataset.key === id));
    if (!id) {
      const was = lastOpen; lastOpen = "";
      el.classList.remove("on"); el.setAttribute("aria-hidden", "true");
      if (!was) return;
      el.innerHTML = "";
      const back = !moved && document.querySelector(`#main [data-key="${CSS.escape(was)}"] a, #main a[href$="open=${CSS.escape(was)}"]`);
      if (back) back.focus({ preventScroll: true });
      return;
    }
    const y = id === lastOpen ? el.scrollTop : 0;
    el.innerHTML = `<div class="dr-top">${r ? `<a class="btn" href="${M.hrefOf(id)}">Open full page</a>` : ""}<button type="button" class="btn" data-act="close-drawer" id="drawer-close">Close</button></div>${r ? r.html : `<h1 tabindex="-1">Not in this view</h1><p>There is no record ${esc(id)} here for this persona.</p>`}`;
    el.classList.add("on"); el.setAttribute("aria-hidden", "false"); el.scrollTop = y;
    if (id !== lastOpen) { const h = el.querySelector("h1"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
    lastOpen = id;
  }

  /* Changes. The model decides what is allowed. */
  function change(a, done) {
    const r = M.apply(state, { ...a, who: view.person.id });
    if (!r.ok) { toast(r.error); return false; }
    const saved = store.set("changes", state.log);
    sel.clear(); refresh(); closeDialog(); draw();
    toast(saved ? done : `${done} This browser blocks storage, so it lasts until you close the tab.`);
    return true;
  }
  function askApprove(type, ids) {
    const recs = ids.map((id) => M.find(state, type, id)), one = ids.length === 1;
    if (!recs.length || recs.some((r) => !r || !M.canReview(state, type, r, view.person.id))) { toast("One or more of these are not waiting on you."); return; }
    if (recs.some((r) => r.step !== recs[0].step || r.state !== recs[0].state)) { toast("Bulk approve needs records of one kind at the same step."); return; }
    const wf = M.workflowFor(state, type), i = recs[0].step, st = wf.steps[i], next = wf.steps[i + 1], to = next ? `${next.name}, ${next.type}` : type === "chain" ? "RIP approved" : "Approved";
    dialog(`<form data-act="approve" data-type="${type}" data-ids="${ids.join(",")}"><h2>Approve ${one ? recs[0].id : `${ids.length} records`}?</h2><p>This is everything that will change.</p>
      <div class="scroll dlg-list"><table class="simple"><thead><tr><th>ID</th><th>Record</th><th>TDL</th><th>Now</th><th>After</th></tr></thead><tbody>${recs.map((r) => `<tr><td class="nw">${r.id}</td><td>${esc(r.title)}</td><td>${r.tdl || "Task order"}</td><td>${esc(st.name)}</td><td>${esc(to)}</td></tr>`).join("")}</tbody></table></div>
      ${next && next.type === "government" ? `<p>Government will be able to see ${one ? "this record" : "these records"}.</p>` : ""}
      ${st.signature ? '<label>Type your full name to sign <input name="signature" required maxlength="80" id="sign" autocomplete="off"></label>' : ""}
      <div class="dlg-foot"><button class="btn primary"${st.signature ? "" : " autofocus"}>Approve${one ? "" : ` ${ids.length}`}</button><button type="button" class="btn" data-act="close">Cancel</button></div></form>`, true);
  }
  function setPersona(id) {
    if (!SEED.personas.some((p) => p.id === id)) return;
    persona = id; store.set("persona", id); sel.clear(); refresh();
    // Filters and open records may not exist for the next persona, so a switch starts the screen clean.
    history.replaceState(null, "", `#/${route.path.join("/")}`); read(); draw();
    toast(`Now viewing as ${view.persona.label}, ${view.person.name}.`);
  }
  function setDensity(d) { const all = store.get("density", {}); all[persona] = d; store.set("density", all); draw(); }

  const api = { ctx: () => ctxOf("page"), state: () => state, go: (h) => { location.hash = h; }, setQ, draw, change, askApprove, setPersona, setDensity, peek, dialog, closeDialog, toast, store, sel };
  G.api = api;

  /* Shared actions. Lanes add theirs with Ground.on, Ground.submit, and Ground.change. */
  G.on("close", () => closeDialog());
  G.on("close-drawer", () => setQ({ open: "" }));
  G.on("density", () => setDensity(densityNow() === "compact" ? "comfortable" : "compact"));
  G.on("sort", (el) => setQ({ sort: el.dataset.k, dir: el.dataset.dir, page: "" }, true));
  G.on("page", (el) => setQ({ page: el.dataset.p }, true));
  G.on("setq", (el) => setQ({ [el.dataset.k]: el.dataset.val, page: "" }));
  G.on("export", (el) => {
    const t = U.live[el.dataset.table];
    U.download(`${t.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${persona}-${view.asOf}.csv`, U.csvOf(el.dataset.table));
    toast(`Exported ${M.plural(t.rows.length, "row")} and ${M.plural(t.cols.length, "column")}.`);
  });
  const defList = (rows) => `<dl class="facts one">${rows.map(([k, x]) => `<div><dt>${esc(k)}</dt><dd>${esc(x)}</dd></div>`).join("")}</dl>`;
  G.on("metric", (el) => {
    const m = el.dataset.id === "mapping" ? M.mappingCoverage(view) : M.metrics(view).find((x) => x.id === el.dataset.id);
    dialog(`<h2>${esc(m.name)}: ${esc(m.display)}</h2><p>${esc(m.definition)}</p>${defList([["Numerator", m.numerator], ["Denominator", m.denominator], ["Period", m.period], ["Scope", m.scope], ["Source", m.source], ["Refresh", m.refresh], ["Owner", m.owner], ["Threshold", m.threshold], ["Right now", m.status]])}<div class="dlg-foot">${m.drill ? `<a class="btn primary" href="${m.drill}" data-act="close">${esc(m.drillText)}</a>` : ""}<button type="button" class="btn" data-act="close">Close</button></div>`);
  });
  G.on("defs", (el) => {
    const g = M.glossary(view), list = (el.dataset.ids || "").split(",").map((id) => g.find((x) => x.id === `DEF-${id}`)).filter(Boolean);
    dialog(`<h2>What these mean</h2>${defList(list.map((x) => [x.term, x.text]))}<div class="dlg-foot"><button type="button" class="btn" data-act="close" autofocus>Close</button></div>`);
  });
  G.on("approve-ask", (el) => askApprove(el.dataset.type, el.dataset.ids ? el.dataset.ids.split(",") : [el.dataset.id]));
  G.on("reject-ask", (el) => dialog(`<form data-act="reject" data-type="${el.dataset.type}" data-id="${el.dataset.id}"><h2>Send ${el.dataset.id} back?</h2><p>The reason goes on the record and to the person who fixes it.</p><label>Reason <textarea name="reason" rows="4" required maxlength="500" id="reason"></textarea></label><div class="dlg-foot"><button class="btn danger">Reject</button><button type="button" class="btn" data-act="close">Cancel</button></div></form>`));
  G.on("submit", (el) => change({ do: "submit", type: el.dataset.type, id: el.dataset.id }, `${el.dataset.id} submitted.`));
  G.on("advance", (el) => change({ do: "advanceChain", id: el.dataset.id }, `${el.dataset.id} moved forward.`));
  G.on("done-action", (el) => change({ do: "doneAction", id: el.dataset.id }, "Request done."));
  G.on("reset", () => dialog(`<h2>Reset the demo?</h2><p>This clears your ${M.plural(state.log.length, "change")}, layouts, saved views, and spacing from this browser. The seed data comes back.</p><div class="dlg-foot"><button type="button" class="btn danger" data-act="reset-now">Reset the demo</button><button type="button" class="btn" data-act="close">Cancel</button></div>`));
  G.on("reset-now", () => { store.clear(); store.set("persona", persona); closeDialog(); sel.clear(); load(); draw(); toast("Demo reset."); });
  G.submit("approve", (f, d) => { const ids = f.dataset.ids.split(","); change({ do: "approve", type: f.dataset.type, ids, signature: d.signature }, ids.length === 1 ? `${ids[0]} approved.` : `${ids.length} records approved.`); });
  G.submit("reject", (f, d) => change({ do: "reject", type: f.dataset.type, id: f.dataset.id, reason: d.reason }, `${f.dataset.id} sent back.`));
  G.submit("respond", (f, d) => change({ do: "respond", id: f.dataset.id, text: d.text }, "Response sent."));
  G.submit("match", (f, d) => change({ do: "matchSub", id: f.dataset.id, vendor: d.vendor }, "Vendor matched."));
  G.submit("map-money", (f, d) => change({ do: "mapMoney", id: f.dataset.id, code: d.code, note: d.note }, `Money mapped to ${d.code}.`));
  G.submit("resolve-break", (f, d) => change({ do: "resolveBreak", id: f.dataset.id, keep: d.keep, note: d.note }, `${f.dataset.id} settled.`));
  G.submit("note-break", (f, d) => change({ do: "noteBreak", id: f.dataset.id, note: d.note }, "Note saved."));
  G.change("col", (el) => {
    const all = store.get("columns", {});
    all[el.dataset.table] = [...document.querySelectorAll(`[data-act="col"][data-table="${el.dataset.table}"]`)].filter((x) => !x.checked).map((x) => x.dataset.k);
    store.set("columns", all); draw();
  });
  G.change("pick", (el) => { if (el.checked) sel.add(el.dataset.id); else sel.delete(el.dataset.id); draw(); });
  G.change("pick-all", (el) => { document.querySelectorAll('[data-act="pick"]').forEach((x) => { if (el.checked) sel.add(x.dataset.id); else sel.delete(x.dataset.id); }); draw(); });
  G.change("wf-set", (el) => { const patch = { [el.dataset.field]: el.type === "checkbox" ? el.checked : el.value || null }; if (!change({ do: "editStep", wf: el.dataset.wf, step: +el.dataset.step, patch }, "Workflow saved.")) draw(); });

  document.addEventListener("click", (e) => {
    document.querySelectorAll("details.menu[open]").forEach((d) => { if (!d.contains(e.target)) d.open = false; });
    // A link to the section already in the address still takes you there.
    const same = e.target.closest("a[href^='#/']");
    if (same && same.getAttribute("href") === location.hash && route.q.at) { e.preventDefault(); jump(route.q.at); }
    const el = e.target.closest("[data-act]");
    if (el && !el.matches("form, input, select, textarea") && G.hooks.on[el.dataset.act]) G.hooks.on[el.dataset.act](el, e, api);
  });
  document.addEventListener("submit", (e) => {
    const f = e.target.closest("form[data-act]"); if (!f) return;
    e.preventDefault();
    if (G.hooks.submit[f.dataset.act]) G.hooks.submit[f.dataset.act](f, Object.fromEntries(new FormData(f)), api);
  });
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.id === "persona") { setPersona(el.value); $("#persona").focus(); return; }
    if (el.dataset.q && el.type !== "search") { setQ({ [el.dataset.q]: el.value, page: "" }, el.type === "date"); return; }
    if (el.dataset.act && G.hooks.change[el.dataset.act]) G.hooks.change[el.dataset.act](el, e, api);
  });
  let typing;
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (!el.dataset.q || el.type !== "search") return;
    clearTimeout(typing);
    const at = route.path.join("/");
    typing = setTimeout(() => { if (route.path.join("/") === at) setQ({ [el.dataset.q]: el.value, page: "" }, true); }, 120);
  });
  document.addEventListener("keydown", (e) => {
    if (G.hooks.keys.some((fn) => fn(e, ctxOf("page"), api))) return;
    if (e.key === "Escape" && route.q.open && !$("#dlg").open) { e.preventDefault(); setQ({ open: "" }); }
  });
  window.addEventListener("hashchange", () => { closeDialog(); read(); draw(true); });
  // Another tab changed something. Pick it up so two tabs never disagree.
  window.addEventListener("storage", (e) => { if (!e.key || e.key === store.KEYS.changes) { load(); draw(); } });
  $("#dlg").addEventListener("click", (e) => { if (e.target.id === "dlg") closeDialog(); });

  load(); read(); draw();
})();
