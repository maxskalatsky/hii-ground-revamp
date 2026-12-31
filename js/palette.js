// The command palette and the full search page. Everything here works from the keyboard alone.
(function (root) {
  "use strict";
  const G = root.Ground, M = root.GroundModel, U = root.GroundUI, { esc } = U;
  const NOUNS = { deliverable: "deliverables", tar: "travel requests", tr: "trip reports", chain: "purchases", invoice: "invoices" };
  const QUESTION = /^(?:who|what|whats|what's|why|when|where|which|how|is|are|am|does|do|did|has|have|tell me|explain|define|status of)\b|\?\s*$/i;

  /* Finding */
  // Travel requests and trip reports are always two groups, never one travel number.
  const groupOf = (h) => ({ TR: "Trip reports", TAR: "Travel requests", V: "Vendor IDs" }[h.id.split("-")[0]] || { Reconciliation: "Money breaks", Procurement: "Purchases", Admin: "Setup" }[h.group] || h.group);
  // A weak match has to start a word, so "late" does not bring back every template.
  const starts = (text) => { const words = text.toLowerCase().split(/[\s,]+/).filter(Boolean).map((w) => new RegExp(`(?:^|[^a-z0-9])${w.replace(/[^a-z0-9]/g, "\\$&")}`)); return (h) => h.score >= 50 || words.every((re) => re.test(h.hay)); };
  function find(ctx, text) {
    const bare = text.replace(/^(?:open|go to|go|show me|show|find|see)\s+(?:the\s+)?/i, "").trim() || text;
    const hits = M.search(ctx.index, text).concat(bare === text ? [] : M.search(ctx.index, bare)).filter((h, i, l) => l.findIndex((x) => x.i === h.i) === i).filter(starts(bare)).sort((a, b) => b.score - a.score || a.i - b.i);
    const t = bare.toLowerCase(), words = M.glossary(ctx.v).map((g) => { const all = [g.term, ...g.also].map((x) => x.toLowerCase()), score = all.includes(t) ? 46 : t.length > 1 && all.some((x) => x.startsWith(t)) ? 30 : 0; return { group: "Definitions", id: g.id, title: g.term, sub: g.text, href: M.hrefOf(g.id), score, i: 1e5 }; }).filter((x) => x.score);
    const by = new Map();
    hits.concat(words).forEach((h) => { const g = groupOf(h); if (!by.has(g)) by.set(g, []); by.get(g).push(h); });
    return { n: hits.length + words.length, groups: [...by].map(([name, items]) => ({ name, items, score: Math.max(...items.map((x) => x.score)) })) };
  }

  /* Doing */
  const waited = (w) => (w.overdue ? `${M.plural(w.overdue, "day")} past due` : w.age ? `Waiting ${M.plural(w.age, "day")}` : "Since today");
  const approvals = (v) => M.queue(v, { scope: "mine" }).filter((w) => w.canApprove);
  const approveItem = (w) => ({ id: `approve-${w.id}`, label: `Approve ${w.id}, ${w.title}`, hint: `${w.tdl || "Task order"}. ${waited(w)}`, tone: w.overdue ? "bad" : "", run: (api) => api.askApprove(w.type, [w.id]) });
  function actions(ctx, text) {
    const { v } = ctx, list = approvals(v), sets = new Map();
    list.forEach((w) => { const k = `${w.type}|${w.rec.step}|${w.rec.state}`; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(w); });
    const out = list.map(approveItem);
    [...sets].filter(([, l]) => l.length > 1).forEach(([k, l]) => { const type = l[0].type; out.push({ id: `all-${k}`, label: `Approve all ${l.length} ${NOUNS[type]} at ${v.internal ? M.workflowFor(v.s, type).steps[l[0].rec.step].name : "your step"}`, hint: "Shows the list first", run: (api) => api.askApprove(type, l.map((w) => w.id)) }); });
    G.hooks.commands.forEach((fn) => { (fn(ctx, text) || []).forEach((c) => out.push({ keys: "", ...c })); });
    const compact = ctx.density === "compact";
    out.push({ id: "density", label: compact ? "Use comfortable spacing" : "Use compact spacing", hint: "Saved for this persona", keys: "density compact comfortable dense room", run: (api) => { api.setDensity(compact ? "comfortable" : "compact"); api.toast(compact ? "Comfortable spacing is on." : "Compact spacing is on."); } });
    v.s.personas.filter((p) => p.id !== v.persona.id).forEach((p) => out.push({ id: `as-${p.id}`, label: `View as ${p.label}, ${U.nameOf(v, p.person)}`, hint: "Switch persona", keys: "switch persona role", run: (api) => api.setPersona(p.id) }));
    const ex = document.querySelector('#main [data-act="export"]');
    out.push(ex ? { id: "export", label: "Export this view", hint: "The rows and columns on screen", keys: "download csv save spreadsheet", run: () => ex.click() } : { id: "export", label: "Export work as a table", hint: "Opens the table, then downloads it", keys: "download csv save spreadsheet view", run: (api) => { root.addEventListener("hashchange", () => setTimeout(() => { const b = document.querySelector('#main [data-act="export"]'); if (b) b.click(); }, 60), { once: true }); api.go("#/work?scope=all&view=table"); } });
    out.push({ id: "reset", label: "Reset the demo", hint: "Asks before it clears anything", keys: "start over clear changes", run: (api) => G.hooks.on.reset(document.getElementById("reset"), null, api) });
    return out.filter((c, i) => out.findIndex((x) => x.id === c.id) === i);
  }
  function rate(c, text) {
    const t = text.toLowerCase(), label = c.label.toLowerCase(), words = t.split(/[\s,]+/).filter(Boolean), hay = `${label} ${c.hint || ""} ${c.keys || ""}`.toLowerCase(), starts = ` ${label}`;
    return label === t ? 92 : label.startsWith(t) ? 56 : words.every((w) => starts.includes(` ${w}`)) ? 47 : words.every((w) => ` ${hay}`.includes(` ${w}`)) ? 34 : 0;
  }

  const screenItem = (h) => ({ id: `go-${h.title}`, label: h.title, hint: h.module === h.title ? "" : `In ${h.module}`, href: h.href });
  const recordItem = (h) => ({ id: `rec-${h.id || h.title}${h.href}`, label: h.title, hint: h.sub, tag: h.group === "Definitions" ? "" : h.id, href: h.href });
  const askItem = (ctx, q, a) => ({ id: `ask-${q}`, label: q, ask: true, text: a && a.known ? a.text : a ? "The data in this view does not say. Open the helper to see what it can answer." : "", href: `#/ask?q=${encodeURIComponent(q)}` });

  function build(ctx, raw) {
    const text = raw.trim(), { v } = ctx;
    if (!text) {
      const all = M.queue(v, { scope: "mine" }).filter((w) => w.cls !== "later"), first = all.filter((w) => w.canApprove).slice(0, 4), rest = all.filter((w) => !w.canApprove).slice(0, Math.max(0, 6 - first.length));
      const waiting = first.map(approveItem).concat(rest.map((w) => ({ id: `do-${w.key}`, label: w.title, hint: w.kind, href: w.href })));
      if (all.length > waiting.length) waiting.push({ id: "all-mine", label: `See all ${all.length}`, hint: "In Work", href: "#/work" });
      return [{ name: "Waiting on you", items: waiting }, { name: "Go", items: v.nav.map((n) => ({ id: `go-${n}`, label: M.TAB_TITLES[n], hint: "", href: `#/${n}` })), inline: true }, { name: "Ask", items: (G.suggest ? G.suggest(v) : []).slice(0, 3).map((q) => askItem(ctx, q)) }].filter((g) => g.items.length);
    }
    const found = find(ctx, text), groups = [], shaped = QUESTION.test(text), acts = actions(ctx, text).map((c, i) => ({ ...c, score: rate(c, text), i })).filter((c) => c.score).sort((a, b) => b.score - a.score || a.i - b.i);
    if (acts.length) groups.push({ name: "Do", items: acts.slice(0, /^appr/i.test(text) ? 12 : 6), score: acts[0].score + 1 });
    const many = found.groups.length > 2;
    found.groups.forEach((g) => { const screens = g.name === "Screens"; groups.push({ name: screens ? "Go" : g.name, items: g.items.slice(0, many ? 4 : 8).map(screens ? screenItem : recordItem), score: g.score, more: g.items.length }); });
    const a = text.length > 2 && G.answer ? G.answer(v, text, { since: G.sinceLast(ctx) }) : null;
    if (shaped || (a && a.known)) groups.push({ name: "Ask the helper", items: [askItem(ctx, text, a)], score: shaped ? (a && a.known ? 95 : 48) : 45 });
    groups.sort((x, y) => y.score - x.score);
    if (found.n > 8) groups.push({ name: "", items: [{ id: "all", label: `See all ${found.n} results`, hint: "", href: `#/search?q=${encodeURIComponent(text)}` }] });
    if (!groups.length) groups.push({ name: "Nothing matches", items: [askItem(ctx, text, a)], score: 0 });
    return groups;
  }

  /* The dialog */
  const box = document.createElement("dialog");
  box.id = "palette"; box.setAttribute("aria-label", "Search, ask, or do");
  box.innerHTML = '<div class="pal-in"><input id="cmd" type="text" role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-autocomplete="list" aria-label="Search, ask, or do" placeholder="Search, ask, or do" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="200"><kbd>Esc</kbd></div><div id="cmd-list" class="pal-list" role="listbox" aria-label="Results"></div><p class="pal-foot"><span><kbd>Up</kbd> <kbd>Down</kbd> to move</span><span><kbd>Enter</kbd> to choose</span><span class="pal-try">Try a name, an ID, a dollar figure, or a question</span></p><p class="sr" role="status" id="cmd-n"></p>';
  document.body.appendChild(box);
  const input = box.querySelector("#cmd"), list = box.querySelector("#cmd-list"), say = box.querySelector("#cmd-n");
  let items = [], at = 0, last = null;

  function paint() {
    const groups = build(G.api.ctx(), input.value); items = groups.flatMap((g) => g.items); at = 0; last = input.value;
    let i = 0;
    list.innerHTML = groups.map((g, gi) => `<div role="group" class="pal-g${g.inline ? " pal-inline" : ""}"${g.name ? ` aria-labelledby="cmd-g${gi}"` : ' aria-label="More"'}>${g.name ? `<p id="cmd-g${gi}" class="pal-h">${esc(g.name)}${g.more > g.items.length ? ` <span>${g.items.length} of ${g.more}</span>` : ""}</p>` : ""}${g.items.map((x) => `<div role="option" id="cmd-o${i}" data-i="${i++}" aria-selected="false" class="pal-o"><span class="${x.ask && x.text ? "sr" : "pal-l"}">${esc(x.label)}</span>${x.tag ? `<span class="pal-id">${esc(x.tag)}</span>` : ""}${x.text ? `<span class="pal-t">${G.words(x.text)}</span>` : x.hint ? `<span class="pal-s${x.tone ? ` pal-${x.tone}` : ""}">${esc(x.hint)}</span>` : ""}</div>`).join("")}</div>`).join("");
    list.scrollTop = 0; mark(0);
    say.textContent = M.plural(items.length, "choice");
  }
  function mark(i, quiet) {
    const was = list.querySelector('[aria-selected="true"]'); if (was) was.setAttribute("aria-selected", "false");
    at = items.length ? (i + items.length) % items.length : 0;
    const el = document.getElementById(`cmd-o${at}`); if (!el) { input.removeAttribute("aria-activedescendant"); return; }
    el.setAttribute("aria-selected", "true"); input.setAttribute("aria-activedescendant", el.id);
    if (!quiet) { if (at === 0) list.scrollTop = 0; else el.scrollIntoView({ block: "nearest" }); }
  }
  function shut() { if (box.open) box.close(); }
  function choose() {
    if (input.value !== last) paint();
    const x = items[at]; if (!x) return;
    shut(); // Focus goes back first, so a dialog opened next returns there too.
    if (x.href) { if (location.hash === x.href) G.api.draw(); else G.api.go(x.href); } else x.run(G.api);
  }
  function openIt() {
    if (box.open || document.querySelector("dialog[open]")) return;
    input.value = ""; box.showModal(); paint(); input.focus();
  }
  G.on("palette", openIt);
  input.addEventListener("input", paint);
  list.addEventListener("mousedown", (e) => e.preventDefault());
  list.addEventListener("click", (e) => { const o = e.target.closest("[data-i]"); if (o) { mark(+o.dataset.i, true); choose(); } });
  list.addEventListener("mousemove", (e) => { const o = e.target.closest("[data-i]"); if (o && +o.dataset.i !== at) mark(+o.dataset.i, true); });
  box.addEventListener("mousedown", (e) => { if (e.target === box) shut(); });
  // Keys stop here, so nothing on the page behind also answers them.
  box.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.isComposing) return;
    const k = e.key, toggle = k.toLowerCase() === "k" && (e.ctrlKey || e.metaKey);
    const act = k === "Escape" || toggle ? shut : k === "ArrowDown" ? () => mark(at + 1) : k === "ArrowUp" ? () => mark(at - 1) : k === "Home" ? () => mark(0) : k === "End" ? () => mark(items.length - 1) : k === "Enter" ? choose : k === "Tab" ? () => mark(at + (e.shiftKey ? -1 : 1)) : null;
    if (act) { e.preventDefault(); act(); }
  });
  window.addEventListener("hashchange", shut);
  const typing = (el) => !!el && (el.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(?:checkbox|radio|button)$/.test(el.type));
  G.keys((e) => {
    const k = e.key && e.key.toLowerCase();
    if ((k === "k" && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) || (k === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target) && !document.querySelector("dialog[open]"))) { e.preventDefault(); openIt(); return true; }
    return false;
  });

  /* The full results page */
  G.screens.search = (ctx) => {
    const text = String(ctx.q.q || "").trim().slice(0, 200), r = text ? find(ctx, text) : { n: 0, groups: [] }, a = text.length > 2 ? G.answer(ctx.v, text, { since: G.sinceLast(ctx) }) : null;
    const groups = r.groups.sort((x, y) => y.score - x.score), LIMIT = 8;
    const hit = (h) => `<li><a data-hit href="${esc(h.href)}"><b>${esc(h.title)}</b><span>${esc(h.sub || "")}</span>${h.id && h.group !== "Definitions" ? `<span class="hit-id">${esc(h.id)}</span>` : ""}</a></li>`;
    const body = groups.map((g, i) => `<section class="hits" id="hits-${i}"><h2>${esc(g.name)} <span class="n">${g.items.length}</span></h2><div><ul>${g.items.slice(0, LIMIT).map(hit).join("")}</ul>${g.items.length > LIMIT ? `<details data-keep="hits-${esc(g.name)}"><summary>Show ${g.items.length - LIMIT} more</summary><ul>${g.items.slice(LIMIT).map(hit).join("")}</ul></details>` : ""}</div></section>`).join("");
    const html = `<div class="find"><h1 class="find-h" tabindex="-1">${!text ? "Search everything in this view" : r.n ? `${U.plural(r.n, "result")} for ${esc(text)}` : `Nothing matches ${esc(text)}`}</h1>
      <label class="ask-f"><span class="sr">Search</span><input type="search" id="find-q" data-q="q" value="${esc(text)}" placeholder="A name, an ID, a title, or a dollar figure" autocomplete="off" spellcheck="false"></label>
      ${a && a.known ? `<p class="find-a"><span>${G.words(a.text)}</span> <a href="#/ask?q=${encodeURIComponent(text)}" data-hit>See where this comes from</a> ${U.fresh("live", ctx.v.asOf)}</p>` : ""}
      ${body || U.teach(text ? { what: "Search looks through the records this view can open.", who: "Try fewer words, a TDL, a person, or an exact dollar figure.", good: "A record that belongs to another view will not show up here." } : { what: "Type to start.", who: "Names, IDs, titles, project codes, and dollar figures all work.", good: "Use the arrow keys to move through what comes back." })}</div>`;
    return { title: text ? `Search: ${text}` : "Search", html };
  };
  G.keys((e) => {
    if (!["ArrowDown", "ArrowUp"].includes(e.key) || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return false;
    const main = document.getElementById("main"), el = document.activeElement, q = document.getElementById("find-q");
    if (main.dataset.surface !== "search" || !q || !(el === q || el === document.body || el.matches("[data-hit], main h1"))) return false;
    const all = [q, ...main.querySelectorAll("[data-hit]")].filter((x) => x.offsetParent), i = all.indexOf(el), to = all[Math.max(0, Math.min(all.length - 1, i < 0 ? 1 : i + (e.key === "ArrowDown" ? 1 : -1)))];
    e.preventDefault(); to.focus(); return true;
  });
})(window);
