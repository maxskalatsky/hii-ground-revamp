// Shared pieces: text safety, formats, status labels, the approval trail, tables, dialogs, export.
(function (root) {
  "use strict";
  const M = root.GroundModel;

  const esc = (x) => String(x === null || x === undefined ? "" : x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const date = (d) => (d ? `${MON[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}, ${d.slice(0, 4)}` : "");
  const shortDate = (d) => (d ? `${MON[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}` : "");
  const stampText = (d) => (d ? `${date(d)}, ${d.slice(11, 16)}` : "");
  const money = (n) => (n === null || n === undefined ? "" : `${n < 0 ? "-" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`);
  const pct = (n) => (n === null || n === undefined ? "n/a" : `${n.toFixed(1)}%`);
  const plural = M.plural;

  /* Status: shape plus words, so color is never the only signal */
  const SHAPES = {
    done: '<path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    active: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 2.5a5.5 5.5 0 010 11z" fill="currentColor"/>',
    sent: '<path d="M8 13V4M4 7.5L8 3.5l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    idle: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/>',
    draft: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="2.6 2.2"/>',
    bad: '<path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    warn: '<path d="M8 2l6.5 11.5h-13z" fill="currentColor"/>',
    clock: '<circle cx="8" cy="8" r="5.8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 4.8V8l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  };
  const STATUS = {
    Approved: ["done", "good"], "On track": ["done", "good"], Ready: ["done", "good"], Resolved: ["done", "good"], Active: ["done", "good"], Final: ["done", "good"], Pass: ["done", "good"], Matched: ["done", "good"], Invoiced: ["done", "good"], Answered: ["done", "good"], Agrees: ["done", "good"],
    "In Review": ["active", "info"], "RIP approved": ["active", "info"], "PO issued": ["active", "info"], "In progress": ["active", "info"],
    Submitted: ["sent", "info"], "RIP submitted": ["sent", "info"], "ROM submitted": ["sent", "info"], "Sent, waiting for reply": ["sent", "info"],
    Scheduled: ["idle", "quiet"], Draft: ["draft", "quiet"],
    Rejected: ["bad", "bad"], "RIP rejected": ["bad", "bad"], "Not ready": ["bad", "bad"], Fail: ["bad", "bad"], Unmatched: ["bad", "bad"], Unassigned: ["bad", "bad"],
    Late: ["warn", "bad"], "At risk": ["warn", "bad"], Stuck: ["warn", "bad"], Differs: ["warn", "bad"], Watch: ["clock", "warn"], "Due soon": ["clock", "warn"], Open: ["clock", "warn"],
  };
  function status(label, text) {
    const [shape, tone] = STATUS[label] || ["idle", "quiet"];
    return `<span class="st st-${tone}"><svg viewBox="0 0 16 16" aria-hidden="true">${SHAPES[shape]}</svg>${esc(text || label)}</span>`;
  }

  /* The approval trail: who had it, who has it now, how long, who is next */
  function trail(steps, label) {
    return `<ol class="trail" aria-label="${esc(label || "Approval steps")}">${steps.map((s) => `
      <li class="tr-${s.mark}${s.current ? " tr-now" : ""}"${s.current ? ' aria-current="step"' : ""}>
        <span class="tr-node ${s.government ? "tr-gov" : ""}" aria-hidden="true">${s.mark === "done" ? `<svg viewBox="0 0 16 16">${SHAPES.done}</svg>` : s.mark === "bad" ? `<svg viewBox="0 0 16 16">${SHAPES.bad}</svg>` : ""}</span>
        <span class="tr-name">${esc(s.name)}</span>
        ${s.side ? `<span class="tr-side">${esc(s.side)}</span>` : ""}
        <span class="tr-who">${s.who || ""}</span>
        <span class="tr-when">${s.when || ""}</span>
      </li>`).join("")}</ol>`;
  }

  /* Browser only storage. If it is blocked, everything still works until the tab closes. */
  const KEYS = { persona: "hiiGround.v1.persona", changes: "hiiGround.v1.changes", views: "hiiGround.v1.views", columns: "hiiGround.v1.columns" };
  const memory = {};
  const store = {
    KEYS,
    get(k, fallback) {
      let raw = memory[k];
      try { const x = root.localStorage.getItem(KEYS[k]); raw = x === null ? undefined : x; } catch (e) { /* storage blocked, use memory */ }
      if (raw === undefined) return fallback;
      try {
        const box = JSON.parse(raw);
        const right = box && box.v === 1 && box.data !== null && typeof box.data === typeof fallback && Array.isArray(box.data) === Array.isArray(fallback);
        return right ? box.data : fallback;
      } catch (e) { return fallback; }
    },
    set(k, data) {
      const raw = JSON.stringify({ v: 1, data });
      memory[k] = raw;
      try { root.localStorage.setItem(KEYS[k], raw); return true; } catch (e) { return false; }
    },
    clear() {
      Object.keys(KEYS).forEach((k) => { delete memory[k]; try { root.localStorage.removeItem(KEYS[k]); } catch (e) { /* storage blocked */ } });
    },
  };

  /* Tables: sort, columns, frozen first column, paging, export of exactly what is filtered */
  const live = {};
  const PAGE = 50;
  function hiddenCols(id, cols) {
    const saved = store.get("columns", {})[id];
    return new Set(Array.isArray(saved) ? saved : cols.filter((c) => c.off).map((c) => c.k));
  }
  function table(o) {
    const q = o.q || {};
    const hidden = hiddenCols(o.id, o.cols);
    const force = new Set(o.show || []);
    const cols = o.cols.filter((c) => c.freeze || force.has(c.k) || !hidden.has(c.k));
    let rows = o.rows.slice();
    const sortCol = o.fixed ? null : o.cols.find((c) => c.k === (q.sort || o.sort));
    const dir = (q.sort ? q.dir : o.dir) === "desc" ? -1 : 1;
    if (sortCol) {
      const val = sortCol.s || sortCol.v;
      rows = rows.map((r, i) => [val(r), i, r]).sort((a, b) => {
        const ea = a[0] === null || a[0] === undefined || a[0] === "", eb = b[0] === null || b[0] === undefined || b[0] === "";
        if (ea || eb) return ea && eb ? a[1] - b[1] : ea ? 1 : -1;
        const n = typeof a[0] === "number" && typeof b[0] === "number" ? a[0] - b[0] : String(a[0]).localeCompare(String(b[0]), "en", { numeric: true });
        return n * dir || a[1] - b[1];
      }).map((x) => x[2]);
    }
    live[o.id] = { rows, cols, name: o.name };
    const pages = o.fixed ? 1 : Math.max(1, Math.ceil(rows.length / PAGE));
    const page = Math.min(pages, Math.max(1, parseInt(q.page, 10) || 1));
    const shown = o.fixed ? rows : rows.slice((page - 1) * PAGE, page * PAGE);
    const sel = o.select;
    const picks = sel ? shown.filter(sel.can) : [];
    const head = cols.map((c, i) => {
      const on = sortCol && sortCol.k === c.k;
      const cls = [c.num ? "num" : "", c.freeze ? "fz" : "", c.freeze && sel ? "fz2" : ""].join(" ").trim();
      const text = esc(c.label);
      return `<th scope="col" class="${cls}"${on ? ` aria-sort="${dir === 1 ? "ascending" : "descending"}"` : ""}>${o.fixed ? text : `<button type="button" data-act="sort" data-k="${c.k}" data-dir="${on && dir === 1 ? "desc" : "asc"}" id="sort-${o.id}-${i}">${text}<span aria-hidden="true">${on ? (dir === 1 ? " &#9650;" : " &#9660;") : ""}</span></button>`}</th>`;
    }).join("");
    const body = shown.map((r) => `<tr class="${o.rowClass ? o.rowClass(r) : ""}"${o.rowId ? ` data-id="${esc(o.rowId(r))}"` : ""}>${sel ? `<td class="pick fz">${sel.can(r) ? `<input type="checkbox" data-act="pick" data-id="${esc(r.id)}" id="pick-${esc(r.id)}" aria-label="Select ${esc(r.id)}"${sel.set.has(r.id) ? " checked" : ""}>` : ""}</td>` : ""}${cols.map((c) => `<td class="${c.num ? "num " : ""}${c.freeze ? `fz${sel ? " fz2" : ""}` : ""}${c.wrap ? " wrap" : ""}">${c.h ? c.h(r) : esc(c.v(r))}</td>`).join("")}</tr>`).join("");
    const tools = `<div class="tools">
      <span class="count" role="status">${o.countText || plural(rows.length, o.noun || "record")}</span>
      ${o.extraTools || ""}
      <details class="menu"><summary>Columns</summary><div class="pop"><p>Shown in the table and in the export.</p>${o.cols.map((c) => `<label><input type="checkbox" data-act="col" data-table="${o.id}" data-k="${c.k}" id="col-${o.id}-${c.k}"${cols.includes(c) ? " checked" : ""}${c.freeze || force.has(c.k) ? " disabled" : ""}> ${esc(c.label)}</label>`).join("")}</div></details>
      <button type="button" class="btn" data-act="export" data-table="${o.id}">Export this view</button></div>`;
    if (!rows.length) return `${tools}<div class="empty"><p>${esc(o.empty || "Nothing matches these filters.")}</p></div>`;
    return `${tools}<div class="scroll" tabindex="0" role="region" aria-label="${esc(o.name)}"><table class="grid${sel ? " has-pick" : ""}" id="t-${o.id}"><thead><tr>${sel ? `<th class="pick fz" scope="col">${picks.length ? `<input type="checkbox" data-act="pick-all" id="pick-all" aria-label="Select everything on this page waiting on you"${picks.every((r) => sel.set.has(r.id)) ? " checked" : ""}>` : '<span class="sr">Select</span>'}</th>` : ""}${head}</tr></thead><tbody>${body}</tbody></table></div>
      ${pages > 1 ? `<nav class="pager" aria-label="Pages"><button type="button" class="btn" data-act="page" data-p="${page - 1}"${page === 1 ? " disabled" : ""}>Previous</button><span>Page ${page} of ${pages}, rows ${(page - 1) * PAGE + 1} to ${Math.min(rows.length, page * PAGE)}</span><button type="button" class="btn" data-act="page" data-p="${page + 1}"${page === pages ? " disabled" : ""}>Next</button></nav>` : ""}`;
  }
  function csvOf(id) {
    const t = live[id];
    const cell = (x) => {
      let y = x === null || x === undefined ? "" : typeof x === "number" ? String(Math.round(x * 100) / 100) : String(x);
      // Text that starts like a formula gets a quote mark so a spreadsheet will not run it.
      if (typeof x !== "number" && /^[=+\-@\t\r]/.test(y)) y = `'${y}`;
      return /[",\n\r]/.test(y) ? `"${y.replace(/"/g, '""')}"` : y;
    };
    return [t.cols.map((c) => cell(c.label)).join(","), ...t.rows.map((r) => t.cols.map((c) => cell(c.v(r))).join(","))].join("\r\n") + "\r\n";
  }
  function download(name, text) {
    const url = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /* Dialog and toast */
  function dialog(html, wide) {
    const d = document.getElementById("dlg");
    d.className = wide ? "wide" : "";
    d.innerHTML = html;
    if (!d.open) d.showModal();
  }
  function closeDialog() { const d = document.getElementById("dlg"); if (d.open) d.close(); d.innerHTML = ""; }
  let toastTimer;
  function toast(text) {
    const t = document.getElementById("toast");
    t.textContent = text; t.classList.add("on");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), 5000);
  }

  root.GroundUI = { esc, date, shortDate, stampText, money, pct, plural, status, trail, store, table, live, csvOf, download, dialog, closeDialog, toast, hiddenCols };
})(window);
