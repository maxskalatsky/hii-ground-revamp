// Routing, events, and browser storage. Loads the seed, replays saved changes, draws the screen.
(function () {
  "use strict";
  const M = window.GroundModel, U = window.GroundUI, S = window.GroundScreens, SEED = window.GROUND_SEED;
  const { esc, store, toast, dialog, closeDialog } = U;
  const $ = (s) => document.querySelector(s);

  let persona = store.get("persona", "admin");
  if (!SEED.personas.some((p) => p.id === persona)) persona = "admin";
  let state, view, index;
  const sel = new Set();
  let route = { path: [], q: {} }, lastPath = null;

  function refresh() { view = M.view(state, persona); index = M.searchIndex(view); }
  function load() {
    state = M.create(SEED, store.get("changes", []));
    refresh();
    if (state.skipped) toast(`${M.plural(state.skipped, "saved change")} could not be replayed, so the rest loaded without it.`);
  }

  /* Routing. Filters live in the address, so back, refresh, and saved views all work. */
  function read() {
    const raw = location.hash.replace(/^#\/?/, ""), cut = raw.indexOf("?");
    const path = cut < 0 ? raw : raw.slice(0, cut), qs = cut < 0 ? "" : raw.slice(cut + 1);
    route = { path: path.split("/").filter(Boolean), q: Object.fromEntries(new URLSearchParams(qs)) };
  }
  function setQ(patch, replace) {
    const q = { ...route.q, ...patch };
    Object.keys(q).forEach((k) => { if (q[k] === "" || q[k] === null || q[k] === undefined) delete q[k]; });
    const qs = new URLSearchParams(q).toString(), h = `#/${route.path.join("/") || "home"}${qs ? `?${qs}` : ""}`;
    if (h === location.hash) draw();
    else if (replace) { history.replaceState(null, "", h); read(); draw(); }
    else location.hash = h;
  }
  const LISTS = { work: "work", tdls: "tdls", deliverables: "deliverables", travel: "travel", procurement: "procurement", financial: "financial", documents: "documents", admin: "admin" };
  const DETAILS = { tdls: "tdlDetail", deliverables: "deliverableDetail", travel: "travelDetail", procurement: "chainDetail", documents: "documentDetail", "financial/recon": "reconDetail", "financial/codes": "codeDetail", "financial/invoices": "invoiceDetail", "admin/workflows": "workflowDetail" };
  function screen() {
    const [a, b, c] = route.path, ctx = { v: view, q: route.q, sel, index };
    if (!a || a === "home") return S.home(ctx);
    if (a === "search") return S.searchPage(ctx);
    if (a === "people" && b) return S.personPage(ctx, b);
    if (!view.nav.includes(a)) return S.missing(ctx);
    if (!b) return S[LISTS[a]](ctx);
    if (c && DETAILS[`${a}/${b}`]) return S[DETAILS[`${a}/${b}`]](ctx, c);
    if (!c && DETAILS[a]) return S[DETAILS[a]](ctx, b);
    return S.missing(ctx);
  }

  function chrome() {
    const here = route.path[0] || "home", n = M.workItems(view).length;
    $("#nav").innerHTML = view.nav.map((k) => `<a href="#/${k}"${k === here ? ' aria-current="page"' : ""}>${M.TAB_TITLES[k]}${k === "work" ? ` <span class="n">${n}</span>` : ""}</a>`).join("");
    $("#persona").innerHTML = state.personas.map((p) => `<option value="${p.id}"${p.id === persona ? " selected" : ""}>${esc(p.label)}, ${esc(state.people.find((x) => x.id === p.person).name)}</option>`).join("");
    $("#changes").textContent = state.log.length ? `${M.plural(state.log.length, "change")} saved in this browser only.` : "Changes you make are saved in this browser only.";
    $("#reset").hidden = !state.log.length;
  }

  const menuName = (x) => x.textContent.replace(/[\d()]/g, "").trim();
  function draw(shut) {
    const main = $("#main"), path = `${persona}/${route.path.join("/")}`, moved = path !== lastPath;
    const f = document.activeElement, keep = !moved && f && f.id && main.contains(f) ? { id: f.id, a: f.selectionStart, b: f.selectionEnd } : null;
    const old = main.querySelector(".scroll"), pos = !moved && old ? [old.scrollLeft, old.scrollTop] : null;
    const open = moved || shut ? [] : [...main.querySelectorAll("details[open] > summary")].map(menuName);
    if (moved) sel.clear();
    const out = screen();
    document.title = `${out.title}, HII Ground revamp prototype`;
    document.body.classList.toggle("fill", !!out.fill);
    main.innerHTML = out.html;
    chrome();
    main.querySelectorAll("details > summary").forEach((x) => { if (open.includes(menuName(x))) x.parentElement.open = true; });
    const now = main.querySelector(".scroll");
    if (pos && now) { now.scrollLeft = pos[0]; now.scrollTop = pos[1]; }
    if (keep) {
      const el = document.getElementById(keep.id);
      if (el) { el.focus({ preventScroll: true }); if (typeof keep.a === "number") { try { el.setSelectionRange(keep.a, keep.b); } catch (e) { /* not a text field */ } } }
    } else if (moved && lastPath !== null) {
      window.scrollTo(0, 0);
      const h = main.querySelector("h1"); if (h) h.focus({ preventScroll: true });
    }
    lastPath = path;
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
    const recs = ids.map((id) => M.find(state, type, id)), wf = M.workflowFor(state, type), i = recs[0].step;
    const st = wf.steps[i], next = wf.steps[i + 1], one = ids.length === 1;
    const to = next ? `${next.name}, ${next.type}` : type === "chain" ? "RIP approved" : "Approved";
    dialog(`<form data-act="approve" data-type="${type}" data-ids="${ids.join(",")}"><h2>Approve ${one ? recs[0].id : `${ids.length} records`}?</h2><p>This is everything that will change.</p>
      <div class="scroll dlg-list"><table class="simple"><thead><tr><th>ID</th><th>Record</th><th>TDL</th><th>Now</th><th>After</th></tr></thead><tbody>${recs.map((r) => `<tr><td class="nw">${r.id}</td><td>${esc(r.title)}</td><td>${r.tdl || "Task order"}</td><td>${esc(st.name)}</td><td>${esc(to)}</td></tr>`).join("")}</tbody></table></div>
      ${next && next.type === "government" ? `<p>Government will be able to see ${one ? "this record" : "these records"}.</p>` : ""}
      ${st.signature ? '<label>Type your full name to sign <input name="signature" required maxlength="80" id="sign" autocomplete="off"></label>' : ""}
      <div class="dlg-foot"><button class="btn primary">Approve${one ? "" : ` ${ids.length}`}</button><button type="button" class="btn" data-act="close">Cancel</button></div></form>`, true);
  }
  const closeRow = '<div class="dlg-foot"><button type="button" class="btn" data-act="close">Close</button></div>';
  const defList = (rows) => `<dl class="facts one">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`;

  const CLICK = {
    close: () => closeDialog(),
    jump: (el, e) => { e.preventDefault(); const t = document.getElementById(el.dataset.to); if (t) { t.scrollIntoView({ block: "start" }); t.focus({ preventScroll: true }); } },
    sort: (el) => setQ({ sort: el.dataset.k, dir: el.dataset.dir, page: "" }, true),
    page: (el) => setQ({ page: el.dataset.p }, true),
    filter: (el) => setQ({ f: el.dataset.f, page: "" }),
    setq: (el) => setQ({ [el.dataset.k]: el.dataset.val, page: "" }, el.dataset.k === "open"),
    clear: () => setQ({ find: "", tdl: "", from: "", to: "", lens: "", cat: "", pm: "", page: "" }),
    expand: (el) => {
      const all = state.categories.map((c) => c.id).concat("U", state.codes.filter((c) => !c.money).map((c) => c.id));
      const implied = route.q.open === "all" || (!route.q.open && route.path[0] === "tdls");
      const set = new Set(implied ? all : String(route.q.open || "").split(".").filter((x) => x && x !== "none"));
      if (set.has(el.dataset.k)) set.delete(el.dataset.k); else set.add(el.dataset.k);
      setQ({ open: [...set].join(".") || "none" }, true);
    },
    export: (el) => {
      const t = U.live[el.dataset.table];
      U.download(`${t.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${persona}-${view.asOf}.csv`, U.csvOf(el.dataset.table));
      toast(`Exported ${M.plural(t.rows.length, "row")} and ${M.plural(t.cols.length, "column")}.`);
    },
    metric: (el) => dialog(S.metricDialog(M.metrics(view).find((m) => m.id === el.dataset.id))),
    "col-defs": () => dialog(`<h2>What the columns mean</h2>${defList(S.COLUMN_DEFS)}${closeRow}`),
    "health-def": () => dialog(`<h2>How health is set</h2><p>Health is worked out from the records. Nobody types it in.</p>${defList([["At risk", `${view.rules.lateForAtRisk} or more late deliverables`], ["Watch", `Any late deliverable, open reconciliation break, or burn above ${view.rules.burnWatch} percent`], ["On track", "None of those"]])}${closeRow}`),
    bulk: () => { if (sel.size) askApprove("deliverable", [...sel]); },
    "approve-ask": (el) => askApprove(el.dataset.type, [el.dataset.id]),
    "reject-ask": (el) => dialog(`<form data-act="reject" data-type="${el.dataset.type}" data-id="${el.dataset.id}"><h2>Send ${el.dataset.id} back?</h2><p>The reason goes on the record and to the person who fixes it.</p><label>Reason <textarea name="reason" rows="4" required maxlength="500" id="reason"></textarea></label><div class="dlg-foot"><button class="btn danger">Reject</button><button type="button" class="btn" data-act="close">Cancel</button></div></form>`),
    submit: (el) => change({ do: "submit", type: el.dataset.type, id: el.dataset.id }, `${el.dataset.id} submitted.`),
    advance: (el) => change({ do: "advanceChain", id: el.dataset.id }, `${el.dataset.id} moved forward.`),
    "done-action": (el) => change({ do: "doneAction", id: el.dataset.id }, "Action item done."),
    "match-ask": (el) => {
      const sub = state.subs.find((x) => x.id === el.dataset.id), used = new Set(state.subs.map((x) => x.vendor));
      dialog(`<form data-act="match" data-id="${sub.id}"><h2>Match ${esc(sub.name)}</h2><p>Each Vendor ID belongs to one subcontractor. Only free ones are listed.</p><label>Vendor record <select name="vendor" required id="vend"><option value="">Pick a vendor</option>${state.vendors.filter((x) => !used.has(x.id)).map((x) => `<option value="${x.id}">${x.id} ${esc(x.name)}</option>`).join("")}</select></label><div class="dlg-foot"><button class="btn primary">Match vendor</button><button type="button" class="btn" data-act="close">Cancel</button></div></form>`);
    },
    "open-view": (el) => {
      const x = (store.get("views", {})[persona] || [])[+el.dataset.i];
      if (!x || !Array.isArray(x.hidden)) return;
      const c = store.get("columns", {}); c.deliverables = x.hidden; store.set("columns", c);
      if (location.hash === `#/deliverables?${x.query}`) draw();
    },
    "drop-view": (el) => { const all = store.get("views", {}); (all[persona] || []).splice(+el.dataset.i, 1); store.set("views", all); draw(); },
    reset: () => dialog(`<h2>Reset the demo?</h2><p>This clears your ${M.plural(state.log.length, "change")}, saved views, and column choices from this browser. The seed data comes back.</p><div class="dlg-foot"><button type="button" class="btn danger" data-act="reset-now">Reset the demo</button><button type="button" class="btn" data-act="close">Cancel</button></div>`),
    "reset-now": () => { store.clear(); store.set("persona", persona); closeDialog(); sel.clear(); load(); draw(); toast("Demo reset."); },
  };
  const SUBMIT = {
    approve: (f, d) => { const ids = f.dataset.ids.split(","); change({ do: "approve", type: f.dataset.type, ids, signature: d.signature }, ids.length === 1 ? `${ids[0]} approved.` : `${ids.length} records approved.`); },
    reject: (f, d) => change({ do: "reject", type: f.dataset.type, id: f.dataset.id, reason: d.reason }, `${f.dataset.id} sent back.`),
    respond: (f, d) => change({ do: "respond", id: f.dataset.id, text: d.text }, "Response sent."),
    match: (f, d) => change({ do: "matchSub", id: f.dataset.id, vendor: d.vendor }, "Vendor matched."),
    "map-money": (f, d) => change({ do: "mapMoney", id: f.dataset.id, code: d.code, note: d.note }, `Money mapped to ${d.code}.`),
    "resolve-break": (f, d) => change({ do: "resolveBreak", id: f.dataset.id, keep: d.keep, note: d.note }, `${f.dataset.id} settled.`),
    "note-break": (f, d) => change({ do: "noteBreak", id: f.dataset.id, note: d.note }, "Note saved."),
    "save-view": (f, d) => {
      const name = d.name.trim(); if (!name) return;
      const q = new URLSearchParams({ ...route.q, f: S.filterDeliverables(view, route.q).f.id }); q.delete("page");
      const hidden = [...document.querySelectorAll('[data-act="col"][data-table="deliverables"]')].filter((x) => !x.checked).map((x) => x.dataset.k);
      const all = store.get("views", {});
      all[persona] = (all[persona] || []).filter((x) => x.name !== name).concat({ name, query: q.toString(), hidden });
      store.set("views", all); draw(); toast(`Saved the view "${name}" in this browser.`);
    },
  };

  document.addEventListener("click", (e) => {
    document.querySelectorAll("details.menu[open]").forEach((d) => { if (!d.contains(e.target)) d.open = false; });
    if (!e.target.closest(".searchbox")) closeResults();
    const el = e.target.closest("[data-act]");
    if (el && !el.matches("form, input, select") && CLICK[el.dataset.act]) CLICK[el.dataset.act](el, e);
  });
  document.addEventListener("submit", (e) => {
    const f = e.target.closest("form[data-act]"); if (!f) return;
    e.preventDefault(); SUBMIT[f.dataset.act](f, Object.fromEntries(new FormData(f)));
  });
  document.addEventListener("change", (e) => {
    const el = e.target, a = el.dataset.act;
    if (el.id === "persona") {
      persona = el.value; store.set("persona", persona); sel.clear(); refresh();
      // Filters may name things the next persona cannot use, so a switch starts the screen clean.
      history.replaceState(null, "", `#/${route.path.join("/") || "home"}`); read(); draw();
      toast(`Now viewing as ${view.persona.label}, ${view.person.name}.`); $("#persona").focus();
    } else if (el.dataset.q && el.type !== "search") setQ({ [el.dataset.q]: el.value, page: "" }, el.type === "date");
    else if (a === "pick" || a === "pick-all") {
      const boxes = a === "pick" ? [el] : [...document.querySelectorAll('[data-act="pick"]')];
      boxes.forEach((x) => { if (el.checked) sel.add(x.dataset.id); else sel.delete(x.dataset.id); }); draw();
    } else if (a === "col") {
      const all = store.get("columns", {});
      all[el.dataset.table] = [...document.querySelectorAll(`[data-act="col"][data-table="${el.dataset.table}"]`)].filter((x) => !x.checked).map((x) => x.dataset.k);
      store.set("columns", all); draw();
    } else if (a === "wf-person" || a === "wf-opt") {
      const patch = { [el.dataset.field]: a === "wf-opt" ? el.checked : el.value || null };
      if (!change({ do: "editStep", wf: el.dataset.wf, step: +el.dataset.step, patch }, "Workflow saved.")) draw();
    }
  });
  let typing;
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.dataset.q && el.type === "search") { clearTimeout(typing); const at = route.path.join("/"); typing = setTimeout(() => { if (route.path.join("/") === at) setQ({ [el.dataset.q]: el.value, page: "" }, true); }, 120); }
  });

  /* Header search */
  const box = $("#search"), list = $("#results");
  let at = -1, shown = [];
  function closeResults() { list.hidden = true; list.innerHTML = ""; shown = []; at = -1; box.setAttribute("aria-expanded", "false"); box.removeAttribute("aria-activedescendant"); }
  function openResults() {
    const text = box.value.trim();
    if (!text) { closeResults(); return; }
    const hits = M.search(index, text), all = `#/search?q=${encodeURIComponent(text)}`;
    shown = []; at = -1;
    let html = "";
    M.groupHits(hits).slice(0, 6).forEach((g) => {
      html += `<div role="group" aria-label="${esc(g.group)}"><p class="res-g">${esc(g.group)} <span class="n">${g.items.length}</span></p>`;
      g.items.slice(0, 4).forEach((h) => { html += S.hitRow(h, shown.length, "opt"); shown.push(h.href); });
      html += "</div>";
    });
    if (hits.length) { html += `<a class="res-all" id="opt-${shown.length}" role="option" href="${all}">See all ${M.plural(hits.length, "result")}</a>`; shown.push(all); }
    list.innerHTML = html || '<p class="res-none">Nothing in this view matches.</p>';
    list.hidden = false; box.setAttribute("aria-expanded", "true"); box.removeAttribute("aria-activedescendant");
    $("#search-count").textContent = M.plural(hits.length, "result");
  }
  function mark(i) {
    if (!shown.length) return;
    at = (i + shown.length) % shown.length;
    list.querySelectorAll("[role=option]").forEach((o) => { o.classList.toggle("on", o.id === `opt-${at}`); o.setAttribute("aria-selected", String(o.id === `opt-${at}`)); });
    document.getElementById(`opt-${at}`).scrollIntoView({ block: "nearest" }); box.setAttribute("aria-activedescendant", `opt-${at}`);
  }
  box.addEventListener("input", openResults);
  box.addEventListener("focus", () => { if (list.hidden) openResults(); });
  box.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (list.hidden) openResults(); mark(e.key === "ArrowDown" ? at + 1 : at < 0 ? -1 : at - 1); }
    else if (e.key === "Escape") closeResults();
    else if (e.key === "Enter") { e.preventDefault(); const text = box.value.trim(); if (!text) return; const go = at >= 0 ? shown[at] : `#/search?q=${encodeURIComponent(text)}`; closeResults(); location.hash = go; }
  });
  list.addEventListener("click", (e) => { if (e.target.closest("a")) closeResults(); });
  document.addEventListener("keydown", (e) => {
    if ((e.target.matches && e.target.matches("input, textarea, select")) || $("#dlg").open) return;
    if (e.key === "/") { e.preventDefault(); box.focus(); box.select(); }
    if (route.path[0] === "search" && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      const hits = [...document.querySelectorAll("[data-hit]")]; if (!hits.length) return;
      e.preventDefault(); const i = hits.indexOf(document.activeElement);
      hits[Math.max(0, Math.min(hits.length - 1, e.key === "ArrowDown" ? i + 1 : i - 1))].focus();
    }
  });

  window.addEventListener("hashchange", () => { closeDialog(); read(); draw(true); });
  // Another tab changed something. Pick it up so two tabs never disagree.
  window.addEventListener("storage", (e) => { if (!e.key || e.key === store.KEYS.changes) { load(); draw(); } });
  $("#dlg").addEventListener("click", (e) => { if (e.target.id === "dlg") closeDialog(); });

  load(); read(); draw();
})();
