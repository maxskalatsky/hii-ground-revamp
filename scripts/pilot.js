// Drives the real page in a real browser: the scripted pilot, then a crawl of every screen as every persona.
// Needs Node, the playwright package, and Chromium or Chrome. Set CHROME_PATH to pick a browser.
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), { execSync } = require("child_process");
const root = path.join(__dirname, "..");
let pw;
try { pw = require("playwright"); } catch (e) { try { pw = require(path.join(execSync("npm root -g").toString().trim(), "playwright")); } catch (e2) { console.log("UNTESTED  Browser pilot: the playwright package is not installed (npm install -g playwright)"); process.exit(3); } }
const SEED = require(path.join(root, "data/seed.js"));
const SUB = "/hii-ground-revamp/", MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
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
  const as = (p) => page.selectOption("#persona", p), text = (s) => page.locator(s).innerText(), open = async (h) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(40); };
  const click = page.click.bind(page);
  page.click = async (...a) => { await click(...a); await page.waitForTimeout(60); }; // address changes land a tick later
  const save = async (click) => { const [d] = await Promise.all([page.waitForEvent("download"), click()]); return { name: d.suggestedFilename(), rows: fs.readFileSync(await d.path(), "utf8").replace(/^\ufeff/, "").trim().split("\r\n") }; };

  console.log("Scripted pilot");
  await page.goto(base); ok("Opens on Home with what needs you first", (await text("main h1")) === SEED.program.name && (await page.locator("#attention .wk").count()) > 0);
  ok("Home for the admin leads with the two empty TAR roles", /Unassigned role[\s\S]*Unassigned role/.test(await text("#attention")));
  await page.fill("#search", "T-107"); ok("Search in the header finds a TDL", /T-107/.test(await text("#results .hit >> nth=0")));
  await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter"); await page.waitForTimeout(60); ok("Arrow and Enter open the TDL", (await text("main h1")).startsWith("T-107"));
  await page.fill("#search", "$125,460"); ok("Search finds a dollar figure", /R-802/.test(await text("#results"))); await page.keyboard.press("Escape");
  ok("Two clicks reach a record: module, then item", await (async () => { await page.click("#nav a >> text=Deliverables"); await page.click("#t-deliverables tbody a >> nth=0"); return (await page.locator("#audit").count()) === 1; })());

  await page.click("#nav a >> text=Deliverables"); await page.click("#chip-yours");
  const mine = await page.locator("#t-deliverables tbody tr").count(); ok("Filter to Your Review shows this admin's items", mine === 3, `saw ${mine}`);
  await page.click("#pick-all"); await page.click("#bulk"); const listed = await page.locator("#dlg tbody tr").count(); ok("Bulk approve lists exactly what will change", listed === mine, `${listed} of ${mine}`);
  await page.click("#dlg .btn.primary"); await page.waitForTimeout(60); ok("Bulk approve clears them from Your Review", /Nothing is waiting on your review/.test(await text("main")));
  await page.reload(); ok("Approvals survive a reload", /3|1 change/.test(await text("#changes")) && /Nothing is waiting/.test(await text("main")));
  await page.click("#chip-late"); await page.fill("#f-find", "quarterly"); await page.waitForTimeout(250);
  const n = await page.locator("#t-deliverables tbody tr").count(), csv = await save(() => page.click('[data-act="export"]'));
  ok("Export matches the filtered view, row for row", csv.rows.length === n + 1 && csv.rows.slice(1).every((r) => /Quarterly/.test(r)), `${csv.rows.length - 1} rows, ${n} on screen`);
  await page.click("main summary >> text=Saved views"); await page.fill("#view-name", "Late quarterlies"); await page.click(".pop .btn.primary"); await open("#/deliverables"); await page.click("main summary >> text=Saved views"); await page.click(".views a"); await page.waitForTimeout(60);
  ok("A saved view brings its filters back", (await page.inputValue("#f-find")) === "quarterly" && (await page.locator("#t-deliverables tbody tr").count()) === n);

  await open("#/admin/workflows/WF-3"); ok("TARs workflow reads Not ready", (await text("#wf-ready")).trim() === "Not ready");
  await page.selectOption("#wf-0-assignee", "U-11"); ok("Filling one of two roles still reads Not ready", (await text("#wf-ready")).trim() === "Not ready"); await page.selectOption("#wf-1-assignee", "U-04"); ok("Filling both reads Ready", (await text("#wf-ready")).trim() === "Ready");
  await open("#/home"); ok("Home and Compliance follow", !/Unassigned role/.test(await text("#attention")) && /100%/.test(await text('[data-metric="compliance"]')));
  await as("finance"); await open("#/financial/recon/R-801"); await page.selectOption("#map-code", "P-103-M"); await page.click("#main .act .btn.primary"); await open("#/financial?tab=recon"); ok("Finance maps the unmapped money and the break closes", /Resolved/.test(await text('tr[data-id="R-801"]')));

  await as("gov"); await open("#/deliverables?f=yours"); const id = await page.locator("#t-deliverables tbody tr").first().getAttribute("data-id");
  await open(`#/deliverables/${id}`); ok("Government follows the approval chain on a record", /Program team review[\s\S]*Government approval/.test(await text(".trail"))); await page.click('#main [data-act="approve-ask"]'); await page.click("#dlg .btn.primary"); await page.waitForTimeout(60); ok("Government approves it", /Approved/.test(await text(".head-st")));
  const drafts = [...SEED.tars, ...SEED.trs].filter((r) => r.state === "Draft").map((r) => r.id);
  await open("#/travel"); const t1 = await text("main"), gx = await save(() => page.click('[data-act="export"]')); await open("#/travel?tab=reports"); const t2 = await text("main");
  ok("Government sees no travel drafts, on screen or in the export", !drafts.some((d) => t1.includes(d) || t2.includes(d) || gx.rows.join().includes(d)) && !/Draft/.test(t1 + t2)); await open(`#/travel/${drafts[0]}`); ok("A draft's own address shows nothing to government", /Not in this view/.test(await text("main h1")));
  await as("external"); await open("#/deliverables/D-1128"); await page.fill("#resp-RQ-1", "Yes <b>they</b> do"); await page.click(".qa .btn.primary"); ok("Stakeholder responds, and typed markup stays text", /Yes <b>they<\/b> do/.test(await text(".qa")));
  await open("#/home"); await page.click('[data-act="metric"] >> nth=1'); ok("A metric's definition is one click away", /Numerator[\s\S]*Denominator[\s\S]*Threshold/.test(await text("#dlg"))); await page.keyboard.press("Escape");
  await page.click("#reset"); await page.click('[data-act="reset-now"]'); ok("Reset brings the seed back", !(await page.locator("#reset").isVisible()));

  console.log("\nCrawl: every link, every persona, 1440 wide");
  let total = 0;
  for (const p of SEED.personas) {
    await as(p.id); await open("#/home");
    const r = await page.evaluate(async (persona) => {
      const M = window.GroundModel, seed = window.GROUND_SEED, v = M.view(M.create(seed, []), persona), idx = M.searchIndex(v);
      const seen = new Set(), queue = v.nav.map((x) => `#/${x}`).concat(["OY1", "BASE", "OY2"].map((x) => `#/financial?open=all&sel=${x}`), "#/financial?open=all", "#/deliverables?f=all", "#/deliverables?f=all&page=2", "#/search?q=T-107", "#/search?q=zzzz").filter((x) => v.internal || !x.includes("open=")), bad = { wide: [], text: [], money: [], dead: [], status: [], ids: [], names: [], control: [], fit: [] };
      const known = new Set(idx.map((e) => e.id).concat(v.requests.map((x) => x.id), v.actionItems.map((x) => x.id), v.announcements.map((x) => x.id), seed.unmapped.map((x) => v.internal ? x.id : ""))), hidden = seed.people.filter((x) => !v.people.some((y) => y.id === x.id)).map((x) => x.name), cash = new Map();
      while (queue.length) {
        const h = queue.shift(); if (seen.has(h)) continue; seen.add(h);
        if (location.hash !== h) await new Promise((f) => { window.addEventListener("hashchange", f, { once: true }); location.hash = h; }); // the page's own listener runs first
        const main = document.getElementById("main"), txt = main.innerText;
        if (document.documentElement.scrollWidth > 1440) bad.wide.push(h);
        if (/undefined|NaN|\[object|Invalid|[\u2012-\u2015]/.test(txt)) bad.text.push(h);
        if (main.querySelector("h1").textContent === "Not in this view") bad.dead.push(h);
        if (!document.getElementById("search").offsetParent) bad.control.push(h);
        main.querySelectorAll(".st").forEach((x) => { if (!x.textContent.trim()) bad.status.push(h); });
        (txt.match(/\b(?:T|D|TAR|TR|PC|DOC|INV|V|S|U|R|L|WF|RQ|IX)-\d{1,4}\b/g) || []).forEach((x) => { if (!known.has(x)) bad.ids.push(`${h} ${x}`); });
        hidden.forEach((x) => { if (txt.includes(x)) bad.names.push(`${h} ${x}`); });
        (txt.match(/\$[\d,]+/g) || []).forEach((x) => { if (!cash.has(x)) cash.set(x, M.search(idx, x).length > 0 || x === "$0"); if (!cash.get(x)) bad.money.push(`${h} ${x}`); });
        const t = main.querySelector("#t-codes"); if (t && t.offsetWidth > t.parentElement.clientWidth) bad.fit.push(`${h} ${t.offsetWidth} in ${t.parentElement.clientWidth}`);
        document.querySelectorAll("#main a[href^='#/'], #nav a").forEach((a) => { const x = a.getAttribute("href"); if (!seen.has(x)) queue.push(x); });
      }
      return { n: seen.size, bad, figures: cash.size };
    }, p.id);
    total += r.n;
    const line = (k, name) => ok(`${p.label}: ${name}`, !r.bad[k].length, [...new Set(r.bad[k])].slice(0, 4).join(" | "));
    console.log(`      ${p.label}: ${r.n} screens, ${r.figures} different dollar figures`);
    line("wide", "no sideways page scroll"); line("text", "no broken text or long dashes"); line("dead", "every link opens something"); line("control", "search is on every screen"); line("status", "every status has words"); line("ids", "every ID on screen is in this persona's data"); line("names", "no name outside this persona's view"); line("money", "every dollar figure on screen can be found by search"); line("fit", "project code table fits the window");
  }
  ok("No script errors", !errors.length, [...new Set(errors)].slice(0, 3).join(" | ")); ok("No calls to any outside address", !outside.length, outside[0]);
  console.log(`\nBrowser checks: ${passed} passed, ${failed} failed, ${total} screens crawled`);
  await browser.close(); server.close(); process.exit(failed ? 1 : 0);
})().catch((e) => { console.log(`FAIL  Pilot stopped: ${e.message}`); process.exit(1); });
