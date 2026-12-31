// Drives the real page in a real browser: V1's scripted pilot, the V2 pilots, then a crawl of every screen.
// V1 assertions keep their names. Only where they look has moved, because V2 has different screens.
// Needs Node, the playwright package, and Chromium or Chrome. Set CHROME_PATH to pick a browser.
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), { execSync } = require("child_process");
const root = path.join(__dirname, "..");
let pw;
try { pw = require("playwright"); } catch (e) { try { pw = require(path.join(execSync("npm root -g").toString().trim(), "playwright")); } catch (e2) { console.log("UNTESTED  Browser pilot: the playwright package is not installed (npm install -g playwright)"); process.exit(3); } }
const SEED = require(path.join(root, "data/seed.js")), M = require(path.join(root, "js/orient.js"));
const SUB = "/hii-ground-revamp/", MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
// Serves the repo under a sub path, the way GitHub Pages does.
const server = http.createServer((q, r) => {
  const rel = decodeURIComponent(q.url.split("?")[0]).replace(SUB, "") || "index.html", f = path.join(root, rel);
  if (!q.url.startsWith(SUB) || !f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); r.end(fs.readFileSync(f));
});
let failed = 0, passed = 0;
const ok = (name, good, why) => { if (good) { passed += 1; console.log(`pass  ${name}`); } else { failed += 1; console.log(`FAIL  ${name}${why ? `\n      ${why}` : ""}`); } };

(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}${SUB}`;
  const exe = [process.env.CHROME_PATH, pw.chromium.executablePath(), "/usr/bin/google-chrome", "/usr/bin/chromium"].find((x) => x && fs.existsSync(x));
  if (!exe) { console.log("UNTESTED  Browser pilot: no Chromium or Chrome found, set CHROME_PATH"); process.exit(3); }
  const browser = await pw.chromium.launch({ executablePath: exe });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), page = await ctx.newPage();
  const errors = [], outside = [];
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("request", (r) => { if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  page.setDefaultTimeout(5000);
  const rest = () => page.waitForTimeout(90), key = async (k) => { await page.keyboard.press(k); await rest(); };
  const as = async (p) => { await page.selectOption("#persona", p); await rest(); }, text = (s) => page.locator(s).first().innerText(), n = (s) => page.locator(s).count();
  const open = async (h) => { await page.evaluate((x) => { location.hash = x; }, h); await rest(); };
  const click = page.click.bind(page); page.click = async (...a) => { await click(...a); await rest(); }; // address changes land a tick later
  const save = async (go) => { const [d] = await Promise.all([page.waitForEvent("download"), go()]); return { name: d.suggestedFilename(), rows: fs.readFileSync(await d.path(), "utf8").replace(/^\ufeff/, "").trim().split("\r\n") }; };
  const reset = async () => { if (await page.locator("#reset").isVisible()) { await page.click("#reset"); await page.click('[data-act="reset-now"]'); } };
  const stage = async (name, fn) => { console.log(`\n${name}`); try { await fn(); } catch (e) { ok(`${name}: runs to the end`, false, e.message.split("\n").slice(0, 3).join(" ")); await page.keyboard.press("Escape"); } };

  await stage("V1 pilot, carried", async () => {
    await page.goto(base); await rest();
    ok("Opens on Home with what needs you first", /need|waiting/i.test(await text("main h1")) && (await n('[data-mod="needs"] .row')) > 0);
    ok("Home for the admin leads with the two empty TAR roles", /two reviewer roles are empty/i.test(await text("main h1")));
    await page.click("#search"); await page.fill("#cmd", "T-107"); await rest(); ok("Search in the header finds a TDL", /T-107/.test(await text("#palette [role=option] >> nth=0")));
    await key("Enter"); ok("Arrow and Enter open the TDL", /T-107/.test(await text("main")) && page.url().includes("#/tdl/T-107"));
    await page.click("#search"); await page.fill("#cmd", "$125,460"); await rest(); ok("Search finds a dollar figure", /R-802/.test(await text("#palette"))); await key("Escape");
    await page.click("#nav a >> text=Work"); await page.click("#queue .row a >> nth=0"); ok("Two clicks reach a record: module, then item", (await n("#drawer.on .rec")) === 1); await key("Escape");
    await open("#/work?scope=mine&module=deliverable&kind=approvals&view=list"); const mine = await n("#queue .row"); ok("Filter to Your Review shows this admin's items", mine === 3, `saw ${mine}`);
    await page.click("#pick-all"); await page.click("#bulk"); const listed = await n("#dlg tbody tr"); ok("Bulk approve lists exactly what will change", listed === mine, `${listed} of ${mine}`);
    await page.click("#dlg .btn.primary"); ok("Bulk approve clears them from Your Review", (await n("#queue .row")) === 0);
    await page.reload(); await rest(); ok("Approvals survive a reload", /1 change saved/.test(await text("#changes")) && (await n("#queue .row")) === 0);
    await open("#/work?scope=all&module=deliverable&flag=late&view=table"); await page.fill("#f-find", "quarterly"); await page.waitForTimeout(350);
    const rows = await n("#t-work tbody tr"), csv = await save(() => click('[data-act="export"]'));
    ok("Export matches the filtered view, row for row", rows > 0 && csv.rows.length === rows + 1 && csv.rows.slice(1).every((r) => /Quarterly/.test(r)), `${csv.rows.length - 1} rows, ${rows} on screen`);
    await page.click("#views > summary"); await page.fill("#view-name", "Late quarterlies"); await key("Enter"); await open("#/work"); await page.click("#views > summary"); await page.click('#views a:has-text("Late quarterlies")');
    ok("A saved view brings its filters back", (await page.inputValue("#f-find")) === "quarterly" && (await n("#t-work tbody tr")) === rows);
    await open("#/admin/WF-3"); ok("TARs workflow reads Not ready", (await text("#wf-ready")).trim() === "Not ready");
    await page.selectOption("#wf-0-assignee", "U-11"); await rest(); ok("Filling one of two roles still reads Not ready", (await text("#wf-ready")).trim() === "Not ready"); await page.selectOption("#wf-1-assignee", "U-04"); await rest(); ok("Filling both reads Ready", (await text("#wf-ready")).trim() === "Ready");
    await open("#/today"); ok("Home and Compliance follow", !/roles? (?:is|are) empty/.test(await text("main h1")) && /100%/.test(await text('[data-mod="metrics"]')));
    await as("finance"); await open("#/record/R-801"); await page.selectOption("#map-code", "P-103-M"); await page.click('form[data-act="map-money"] .btn.primary'); await open("#/money"); ok("Finance maps the unmapped money and the break closes", !(await n('[data-break="R-801"]')) || /Resolved/.test(await text('[data-break="R-801"]')));
    await as("gov"); await open("#/work?scope=mine&module=deliverable"); const id = await page.locator("#queue .row").first().getAttribute("data-key");
    await open(`#/record/${id}`); ok("Government follows the approval chain on a record", /Program team review[\s\S]*Government approval/.test(await text(".trail"))); await page.click('main [data-act="approve-ask"]'); await page.click("#dlg .btn.primary"); ok("Government approves it", /Approved/.test(await text(".rec-st")));
    const drafts = [...SEED.tars, ...SEED.trs].filter((r) => r.state === "Draft").map((r) => r.id);
    await open("#/work?scope=all&module=tar&view=table"); const t1 = await text("main"), gx = await save(() => click('[data-act="export"]')); await open("#/work?scope=all&module=tr&view=table"); const t2 = await text("main");
    ok("Government sees no travel drafts, on screen or in the export", !drafts.some((d) => t1.includes(d) || t2.includes(d) || gx.rows.join().includes(d)) && !/Draft/.test(t1 + t2)); await open(`#/record/${drafts[0]}`); ok("A draft's own address shows nothing to government", /Not in this view/.test(await text("main h1")));
    await as("external"); await open(`#/record/${SEED.requests[0].record}`); await page.fill("#resp-RQ-1", "Yes <b>they</b> do"); await page.click('form[data-act="respond"] .btn.primary'); ok("Stakeholder responds, and typed markup stays text", /Yes <b>they<\/b> do/.test(await text("main")));
    await as("admin"); await open("#/today"); await page.click('[data-act="metric"][data-id="cycle"]'); ok("A metric's definition is one click away", /Numerator[\s\S]*Denominator[\s\S]*Threshold/.test(await text("#dlg"))); await key("Escape");
    await reset(); ok("Reset brings the seed back", !(await page.locator("#reset").isVisible()));
  });

  await stage("V2: Today tells the truth", async () => {
    for (const p of SEED.personas) {
      await as(p.id); await open("#/today");
      const parts = await page.$$eval("main .hero [data-part]", (l) => l.map((a) => ({ n: +a.dataset.n, key: a.dataset.part, href: a.getAttribute("href") }))), wrong = [];
      for (const x of parts.filter((y) => y.key !== "rest")) { await open(x.href); const got = await n("#queue .row"); if (got !== x.n) wrong.push(`${x.key} says ${x.n}, queue shows ${got}`); }
      ok(`${p.label}: each clause opens a queue with that many items`, parts.length > 0 && !wrong.length, wrong.join(" | "));
    }
    await as("admin"); await open("#/today");
    const fold = await page.evaluate(() => ["[data-mod=needs]", "[data-mod=changed]", ".hero h1"].map((s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top : 9999; }));
    ok("Health, needs, and changes all start above the fold at 1440 by 900", fold.every((y) => y < 800), fold.join(", "));
    await page.click('[data-act="caught-up"]'); ok("Caught up clears What changed", /caught up/i.test(await text('[data-mod="changed"]'))); await page.reload(); await rest(); ok("Caught up survives a reload", /caught up/i.test(await text('[data-mod="changed"]')));
  });

  await stage("V2: modular canvas", async () => {
    const order = () => page.$$eval("#canvas [data-mod]", (l) => l.filter((e) => e.offsetParent).map((e) => e.dataset.mod)), width = (id) => page.$eval(`[data-mod="${id}"]`, (e) => Math.round(e.getBoundingClientRect().width));
    for (const p of SEED.personas) {
      await as(p.id); await open("#/today"); const first = await order(), h1 = await text("main h1");
      await page.click('[data-act="arrange"]');
      await page.click(`[data-act="mod-hide"][data-id="${first[0]}"]`); const hid = await order();
      const last = hid[hid.length - 1], solo = hid.length < 2; if (!solo) await page.click(`[data-act="mod-earlier"][data-id="${last}"]`); const moved = await order();
      const w0 = await width(moved[0]), sizes = await page.$$eval(`[data-act="mod-size"][data-id="${moved[0]}"]`, (l) => l.map((b) => +b.dataset.size)); let w1 = w0; for (const s of sizes) { await page.click(`[data-act="mod-size"][data-id="${moved[0]}"][data-size="${s}"]`); w1 = await width(moved[0]); if (w1 !== w0) break; }
      const want = await order(); await page.reload(); await rest(); const kept = await order();
      ok(`${p.label}: hide, reorder, and resize survive a reload`, !hid.includes(first[0]) && (solo || hid.join() !== moved.join()) && w1 !== w0 && kept.join() === want.join() && (await width(moved[0])) === w1, `${first} / ${hid} / ${moved} / ${kept} ${w0} ${w1}`);
      ok(`${p.label}: exceptions still show with a module hidden`, (await text("main h1")) === h1);
      if (!(await page.locator('[data-act="layout-reset"]').isVisible())) await page.click('[data-act="arrange"]');
      await page.click('[data-act="layout-reset"]'); await page.reload(); await rest(); ok(`${p.label}: reset brings the default layout back`, (await order()).join() === first.join());
    }
    await as("admin"); await open("#/today"); await page.click('[data-act="arrange"]');
    for (const id of await order()) await page.click(`[data-act="mod-hide"][data-id="${id}"]`);
    ok("With every module hidden, Today still says what is wrong", /approvals are waiting[\s\S]*roles are empty[\s\S]*breaks are open/.test(await text("main h1")));
    await page.click('[data-act="layout-reset"]');
    const a = await order(), g = await page.locator(`[data-mod="${a[0]}"] .mod-grip`).boundingBox(), t = await page.locator(`[data-mod="${a[1]}"]`).boundingBox();
    await page.mouse.move(g.x + 5, g.y + 5); await page.mouse.down(); await page.mouse.move(g.x + 40, g.y + 40, { steps: 4 }); await page.mouse.move(t.x + t.width * 0.8, t.y + t.height * 0.7, { steps: 12 }); await page.mouse.up(); await page.waitForTimeout(350);
    ok("Dragging a module changes the order", (await order()).join() !== a.join(), a.join()); await page.click('[data-act="layout-reset"]'); await reset();
  });

  await stage("V2: map to transaction", async () => {
    await as("admin"); await open("#/today"); await reset(); await open("#/map");
    const v = M.view(M.create(SEED, []), "admin"), tiles = await page.$$eval("[data-tile]", (l) => l.map((e) => ({ id: e.dataset.tile, late: +e.querySelector('[data-count="late"]').textContent, tars: +e.querySelector('[data-count="tars"]').textContent, trs: +e.querySelector('[data-count="trs"]').textContent })));
    ok("Every TDL has one tile", tiles.length === SEED.tdls.length && new Set(tiles.map((x) => x.id)).size === tiles.length);
    const wrong = []; for (const x of tiles) { await open(`#/work?scope=all&module=deliverable&flag=late&tdl=${x.id}&view=table`); const got = await n("#t-work tbody tr"); if (got !== x.late) wrong.push(`${x.id} ${x.late} vs ${got}`); }
    ok("Tile late counts equal the queue, TDL by TDL", !wrong.length, wrong.join(" | "));
    ok("Travel requests and trip reports are counted apart", tiles.every((x) => { const m = M.tile(v, v.tdls.find((y) => y.id === x.id)); return m.live.tars === x.tars && m.live.trs === x.trs; }));
    ok("The map says how old its snapshot is", /Jan 12/.test(await (async () => { await open("#/map"); return text("main"); })()));
    await page.click('[data-tile="T-107"] a[href="#/tdl/T-107"] >> nth=0'); ok("Tile opens the TDL story", page.url().includes("#/tdl/T-107"));
    const secs = await page.$$eval("main details.sec", (l) => l.map((e) => e.id)); ok("The story is one scroll, money first, no tabs", ["money", "deliverables", "travel", "procurement", "people", "documents"].every((x) => secs.includes(x)) && secs[0] === "money", secs.join());
    const story = await page.evaluate(() => [document.querySelector("#deliverables summary .n").textContent, document.querySelector('#travel [data-count="tars"]').textContent, document.querySelector('#travel [data-count="trs"]').textContent].map((x) => parseInt(x, 10)));
    const own = (l) => l.filter((r) => r.tdl === "T-107").length; ok("Story counts equal the module counts", story[0] === own(SEED.deliverables) && story[1] === own(SEED.tars) && story[2] === own(SEED.trs), story.join());
    await as("gov"); await open("#/map"); await page.click('[data-tile="T-107"] a[href="#/tdl/T-107"] >> nth=0'); await page.click('#deliverables a[href*="open=D-1130"] >> nth=0'); ok("A row in the story opens the record beside it", (await page.locator("#drawer .rec").getAttribute("data-record")) === "D-1130");
    const late0 = await page.evaluate(() => window.GroundModel.queue(window.Ground.api.ctx().v, { scope: "all", module: "deliverable", flag: "late", tdl: "T-107" }).length);
    await page.click('#drawer [data-act="approve-ask"]'); await page.click("#dlg .btn.primary"); ok("Approving there updates the record in place", /Approved/.test(await text("#drawer .rec-st"))); await key("Escape");
    await open("#/map"); ok("The tile follows: one fewer late", +(await text('[data-tile="T-107"] [data-count="late"]')) === late0 - 1); await reset();
  });

  await stage("V2: command palette, keyboard only", async () => {
    await as("admin"); await open("#/today"); await page.evaluate(() => document.activeElement.blur());
    const go = async (q, k) => { await key(k || "Control+k"); await page.keyboard.type(q); await page.waitForTimeout(160); };
    const typedOnly = async () => page.evaluate(() => document.activeElement && document.activeElement.id === "cmd");
    await go("range timing"); ok("Opens on Ctrl K with the cursor in it", await typedOnly()); await key("Enter"); ok("Finds a TDL by name", page.url().includes("#/tdl/T-104"));
    await go("celeste", "/"); await key("Enter"); ok("Finds a person, opened with slash", page.url().includes("U-14"));
    await go("D-1130"); await key("Enter"); ok("Finds a deliverable", page.url().includes("D-1130"));
    await go("open money"); await key("Enter"); ok("Opens Money", /#\/money/.test(page.url()));
    const before = await page.evaluate(() => window.GroundModel.queue(window.Ground.api.ctx().v, { kind: "approvals" }).length);
    await go("approve"); const pickIt = await page.$$eval("#palette [role=option]", (l) => l.findIndex((e) => /approve/i.test(e.textContent) && /\bD-\d+/.test(e.textContent))); for (let i = 0; i < pickIt; i += 1) await key("ArrowDown"); await key("Enter");
    ok("Approve opens the same confirmation", (await n("#dlg[open] tbody tr")) >= 1); await key("Enter"); const after = await page.evaluate(() => window.GroundModel.queue(window.Ground.api.ctx().v, { kind: "approvals" }).length); ok("Approves a deliverable with no mouse", after === before - 1, `${before} to ${after}`);
    await go("compact"); await key("Enter"); ok("Changes spacing", (await page.getAttribute("body", "data-density")) === "compact"); await page.reload(); await rest(); ok("Spacing is remembered for this persona", (await page.getAttribute("body", "data-density")) === "compact"); await as("lead"); ok("And only for this persona", (await page.getAttribute("body", "data-density")) === "comfortable"); await as("admin"); await page.click("#density");
    await go("why is funded off"); await page.waitForTimeout(100); ok("A question gets a helper answer or a way to ask", /ask|funded/i.test(await text("#palette"))); await key("Escape"); ok("Escape closes it", !(await n("#palette[open]"))); await reset();
  });

  await stage("V2: helper cites or stays quiet", async () => {
    for (const [p, q, id] of [["admin", "why is funded off", "R-802"], ["admin", "who approves TARs", "WF-3"], ["lead", "what is late for T-107", "D-1129"], ["gov", "what is waiting on me", "D-1130"]]) {
      await as(p); await open(`#/ask?q=${encodeURIComponent(q)}`); const cites = await page.$$eval("[data-cite]", (l) => l.map((a) => [a.dataset.cite, a.getAttribute("href")]));
      const hit = cites.find((c) => c[0] === id); ok(`${p} asks "${q}" and the answer cites ${id}`, !!hit, cites.join(" ")); if (hit) { await page.click(`[data-cite="${id}"] >> nth=0`); ok(`That citation opens ${id}`, page.url().includes(id) && !/Not in this view/.test(await text("main"))); }
    }
    await as("admin"); await open("#/ask?q=what%20is%20the%20weather"); ok("Says so when the data does not say", (await n("[data-cite]")) === 0 && /does not say|cannot|do not know|no answer/i.test(await text("#answer"))); ok("The helper is labeled a prototype", /prototype/i.test(await text("main")));
  });

  console.log("\nConsolidation, counted by clicking");
  const counts = {};
  await stage("Consolidation counts", async () => {
    await as("admin"); await reset(); await open("#/today"); counts.nav = await n("#nav a");
    let c = 0; const tap = async (s) => { await page.click(s); c += 1; };
    await tap('[data-mod="needs"] [data-act="approve-ask"] >> nth=0'); await tap("#dlg .btn.primary"); counts.approve = c; ok("Approve from Today works in place", /change saved/.test(await text("#changes"))); await reset();
    c = 0; await open("#/today"); await tap('[data-mod="map"] a[href="#/tdl/T-107"] >> nth=0'); ok("One TDL's money is on the first screen of its story", await page.evaluate(() => document.querySelector("#money").getBoundingClientRect().top < 800)); counts.tdlMoney = c;
    c = 0; await open("#/today"); await tap("#nav a >> text=Money"); await tap('[data-break="R-802"] a >> nth=0'); counts.breaks = c; ok("Money to a break", (await page.locator("#drawer .rec").getAttribute("data-record")) === "R-802"); await key("Escape");
    ok("Fewer places and no more clicks than V1", counts.nav < 9 && counts.approve < 3 && counts.tdlMoney < 3 && counts.breaks < 3, JSON.stringify(counts));
    console.log(`      Nav items: V1 9, V2 ${counts.nav}\n      Today to an approved deliverable: V1 3 clicks, V2 ${counts.approve}\n      Today to a TDL's money: V1 3 clicks, V2 ${counts.tdlMoney}\n      Today to a break through Money: V1 3 clicks, V2 ${counts.breaks}`);
  });

  console.log("\nCrawl: every link, every persona, 1440 wide");
  let total = 0;
  for (const p of SEED.personas) {
    await as(p.id); await open("#/today");
    const r = await page.evaluate(async (persona) => {
      const M = window.GroundModel, seed = window.GROUND_SEED, v = M.view(M.create(seed, []), persona), idx = M.searchIndex(v), CAP = 2500;
      const seen = new Set(), opened = new Set(), deep = new Set(), queue = v.nav.map((x) => `#/${x}`).concat(v.internal ? ["exercised", "OY1", "BASE", "OY2"].map((x) => `#/money?x=all&sel=${x}`) : [], ["list", "board", "table"].map((x) => `#/work?scope=all&view=${x}`), ["tdls", "people", "vendors", "documents"].map((x) => `#/map?view=${x}`), "#/search?q=T-107", "#/search?q=zzzz", "#/ask?q=what+is+late"), bad = { wide: [], text: [], money: [], dead: [], status: [], ids: [], names: [], control: [], fit: [], fresh: [], h1: [] };
      const known = new Set(idx.map((e) => e.id).concat(v.requests.map((x) => x.id), v.actionItems.map((x) => x.id), v.announcements.map((x) => x.id), M.glossary(v).map((x) => x.id), seed.unmapped.map((x) => (v.internal ? x.id : "")))), hidden = seed.people.filter((x) => !v.people.some((y) => y.id === x.id)).map((x) => x.name), cash = new Map();
      const add = (h) => { const cut = h.indexOf("?"), q = new URLSearchParams(cut < 0 ? "" : h.slice(cut + 1)), id = q.get("open"); if (id) { if (opened.has(id)) { q.delete("open"); } else { opened.add(id); queue.push(h); return; } } const x = q.get("x"); if ([...q.keys()].length > 3 || (x && x !== "all" && x.includes("."))) { deep.add(h); return; } const rest = q.toString(), clean = `${cut < 0 ? h : h.slice(0, cut)}${rest ? `?${rest}` : ""}`; if (!seen.has(clean)) queue.push(clean); };
      while (queue.length && seen.size < CAP) {
        const h = queue.shift(); if (seen.has(h)) continue; seen.add(h);
        if (location.hash !== h) await new Promise((f) => { window.addEventListener("hashchange", f, { once: true }); location.hash = h; }); // the page's own listener runs first
        document.querySelectorAll("#main details").forEach((d) => { d.open = true; });
        const main = document.getElementById("main"), dr = document.getElementById("drawer"), txt = `${main.innerText}\n${dr.classList.contains("on") ? dr.innerText : ""}`;
        if (document.documentElement.scrollWidth > 1440) bad.wide.push(h);
        if (/undefined|NaN|\[object|Invalid|[\u2012-\u2015]/.test(txt)) bad.text.push(h);
        if (/Not in this view/.test(txt)) bad.dead.push(h);
        if (main.querySelectorAll("h1").length !== 1) bad.h1.push(h);
        if (!document.getElementById("search").offsetParent) bad.control.push(h);
        document.querySelectorAll("#main .st, #drawer .st").forEach((x) => { if (!x.textContent.trim()) bad.status.push(h); });
        (txt.match(/\b(?:T|D|TAR|TR|PC|DOC|INV|V|S|U|R|L|WF|RQ|IX)-\d{1,4}\b/g) || []).forEach((x) => { if (!known.has(x)) bad.ids.push(`${h} ${x}`); });
        hidden.forEach((x) => { if (txt.includes(x)) bad.names.push(`${h} ${x}`); });
        (txt.match(/\$[\d,]+/g) || []).forEach((x) => { if (!cash.has(x)) cash.set(x, M.search(idx, x).length > 0 || x === "$0"); if (!cash.get(x)) bad.money.push(`${h} ${x}`); });
        // Every dollar figure sits in a block that says how fresh it is.
        const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT); let node;
        while ((node = walk.nextNode())) { if (!/\$\d/.test(node.data) || !node.parentElement.offsetParent) continue; let e = node.parentElement; while (e && e !== main && !e.querySelector("[data-fresh]")) e = e.parentElement; if (e === main && !main.querySelector(".hero [data-fresh], .rec [data-fresh]")) bad.fresh.push(`${h} ${node.data.trim().slice(0, 30)}`); }
        const t = main.querySelector("#t-codes"); if (t && t.offsetWidth > t.parentElement.clientWidth + 1) bad.fit.push(`${h} ${t.offsetWidth} in ${t.parentElement.clientWidth}`);
        document.querySelectorAll("#main a[href^='#/'], #drawer a[href^='#/'], #nav a").forEach((a) => add(a.getAttribute("href")));
      }
      return { n: seen.size, deep: deep.size, drawers: opened.size, bad, figures: cash.size, capped: seen.size >= CAP };
    }, p.id);
    total += r.n;
    const line = (k, name) => ok(`${p.label}: ${name}`, !r.bad[k].length, [...new Set(r.bad[k])].slice(0, 4).join(" | "));
    console.log(`      ${p.label}: ${r.n} screens, ${r.drawers} records in the drawer, ${r.figures} different dollar figures. ${r.deep} links that stack four or more filters were not followed.`);
    line("wide", "no sideways page scroll"); line("text", "no broken text or long dashes"); line("dead", "every link opens something"); line("control", "search is on every screen"); line("status", "every status has words"); line("ids", "every ID on screen is in this persona's data"); line("names", "no name outside this persona's view"); line("money", "every dollar figure on screen can be found by search"); line("fit", "project code table fits the window"); line("fresh", "every dollar figure says how fresh it is"); line("h1", "every screen has one main heading");
    ok(`${p.label}: the crawl reached the end`, !r.capped);
  }
  ok("No script errors", !errors.length, [...new Set(errors)].slice(0, 3).join(" | ")); ok("No calls to any outside address", !outside.length, outside[0]);
  console.log(`\nBrowser checks: ${passed} passed, ${failed} failed, ${total} screens crawled`);
  await browser.close(); server.close(); process.exit(failed ? 1 : 0);
})().catch((e) => { console.log(`FAIL  Pilot stopped: ${e.message}`); process.exit(1); });
