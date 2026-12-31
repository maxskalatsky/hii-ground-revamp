// Admin as readiness: what is left, each path with its breaks showing, and the workflow editor.
(function (root) {
  "use strict";
  const G = root.Ground, M = root.GroundModel, U = root.GroundUI, { esc, status, plural, opts } = U;
  const isAdmin = (v) => v.persona.id === "admin", live = (v) => U.fresh("live", v.asOf);
  const inside = (v) => v.people.filter((p) => !["gov", "external"].includes(p.persona));
  const waitingAt = (v, w, i) => v[M.TYPES[w.type]].filter((r) => r.step === i && !M.isTerminal(r)).sort((a, b) => (a.since < b.since ? -1 : 1));
  const oldest = (v, l) => { const n = Math.max(...l.map((r) => M.age(v, r))); return n ? `oldest ${plural(n, "day")}` : "since today"; };
  const isEmpty = (s) => s.type !== "government" && !s.assignee && s.required, isSkipped = (s) => s.type !== "government" && !s.assignee && !s.required;
  // The other seat's holder cannot take this one, so the list says so instead of failing later.
  function picker(v, w, i, field, id, label, none) {
    const s = w.steps[i], other = field === "assignee" ? s.backup : s.assignee;
    return `<select data-act="wf-set" data-wf="${w.id}" data-step="${i}" data-field="${field}" id="${id}" class="field"${label ? ` aria-label="${esc(label)}"` : ""}>${opts([["", none]], s[field])}${inside(v).map((p) => `<option value="${p.id}"${p.id === s[field] ? " selected" : ""}${p.id === other || (field === "assignee" && !p) ? " disabled" : ""}>${esc(p.name)}${p.id === other ? `, already the ${field === "assignee" ? "backup" : "reviewer"}` : ""}</option>`).join("")}</select>`;
  }

  /* Each check in words. The number comes from the list under it, so the two cannot disagree. */
  const LEFT = {
    roles: (n) => [`${M.word(n)} reviewer ${n === 1 ? "role is" : "roles are"} empty`, "Records stop at an empty role. Pick someone and they move again."],
    backups: (n) => [`${M.word(n)} ${n === 1 ? "role has" : "roles have"} no backup`, "If the reviewer is out, nobody else can act."],
    gov: (n) => [`${M.word(n)} ${n === 1 ? "customer has" : "customers have"} no verified approver`, "Government steps follow the customer, so each one needs a name."],
    templates: (n) => [`${M.word(n)} ${n === 1 ? "workflow has" : "workflows have"} no template`, "People start from the template, so a missing one means guesswork."],
    mapping: (n) => [`${M.word(n)} billed ${n === 1 ? "line has" : "lines have"} no project code`, "Until it has a code, that money belongs to no category."],
    import: (n) => [`${M.word(n)} import ${n === 1 ? "row is" : "rows are"} held back`, "Until it is fixed, that deliverable is missing from every count."],
    training: () => ["nobody owns training", "Name one person, so new users know who to ask."],
  };
  const say = (c) => LEFT[c.id](c.list.length)[0];

  function drill(ctx, c) {
    const v = ctx.v, edit = isAdmin(v);
    if (c.id === "roles" || c.id === "backups") {
      const list = c.id === "roles" ? M.openRoles(v.s) : M.missingBackups(v.s), field = c.id === "roles" ? "assignee" : "backup";
      return list.map(({ wf, step, index }) => {
        const held = waitingAt(v, wf, index), was = c.id === "roles" && step.lastHolder ? `${U.nameOf(v, step.lastHolder)} held it until ${U.shortDate(step.unassignedSince)}` : "";
        const facts = c.id === "roles" ? [held.length ? `${plural(held.length, "record")} waiting, ${oldest(v, held)}` : "Nothing waiting yet", was] : [step.assignee ? `${U.nameOf(v, step.assignee)} is the only reviewer` : "No reviewer either"];
        const id = `fix-${wf.id}-${index}-${field}`;
        return `<li><div><a href="#/admin/${wf.id}?step=${index}">${esc(step.name)}</a> <span class="muted">on ${esc(wf.name)}</span><span class="row-d">${esc(facts.filter(Boolean).join(". "))}</span></div>${edit && step.type !== "government" ? picker(v, wf, index, field, id, `${c.id === "roles" ? "Reviewer" : "Backup"} for ${step.name} on ${wf.name}`, c.id === "roles" ? "Pick a reviewer" : "Pick a backup") : status(c.id === "roles" ? "Unassigned" : "Open", c.id === "roles" ? "Nobody in it" : "No backup")}</li>`;
      }).join("");
    }
    return c.list.map((x) => { const id = x.href && x.href.split("/").pop(), rec = id && M.get(v, id), cut = !x.href && x.text.indexOf(". "); return `<li><div>${x.href ? `<a href="${rec ? ctx.peek(id) : x.href}">${esc(x.text)}</a>` : cut > 0 ? `<b>${esc(x.text.slice(0, cut))}</b><span class="row-d">${esc(x.text.slice(cut + 2))}</span>` : esc(x.text)}${rec && M.kindOf(id) === "recon" ? `<span class="row-d">${U.nameOf(v, rec.owner)} owns it, open ${plural(M.days(rec.firstSeen, v.asOf), "day")}</span>` : ""}</div>${rec ? `<a class="btn" href="${ctx.peek(id)}">Open it</a>` : status("Open", "Held back")}</li>`; }).join("");
  }

  /* A path drawn from its setup. An empty required role breaks the line, and what follows cannot be reached. */
  function path(v, w) {
    let cut = false;
    return w.steps.map((s, i) => {
      const gov = s.type === "government", gone = isEmpty(s) || (gov && s.assignee !== "customer" && !s.assignee), held = waitingAt(v, w, i), was = cut; if (gone) cut = true;
      const who = gone ? status("Unassigned", "Nobody in it") : isSkipped(s) ? "Skipped, not required" : gov && s.assignee === "customer" ? `<a href="#/map?view=people">Each customer's approver</a>` : U.who(v, s.assignee);
      return { name: s.name, side: gov ? "Government" : "Internal", government: gov, mark: gone ? "stop" : isSkipped(s) ? "skip" : was ? "cut" : "set", who, when: held.length ? `${plural(held.length, "record")} waiting` : was && !gone ? "Nothing new can get here" : "" };
    });
  }

  G.screens.admin = (ctx) => {
    const { v } = ctx, all = M.readiness(v), bad = all.filter((c) => !c.ok), good = all.filter((c) => c.ok), broken = v.workflows.filter((w) => !M.workflowReady(v.s, w)), edit = isAdmin(v);
    const lead = bad.length ? `${M.cap(M.word(good.length))} of ${M.word(all.length)} checks pass.` : `All ${M.word(all.length)} checks pass.`;
    const rest = bad.length ? `Still open: ${U.clauses(bad.map((c) => ({ text: say(c), href: `#/admin?at=check-${c.id}`, tone: ["roles", "mapping"].includes(c.id) ? "bad" : "warn" }))).replace(/>([A-Z])/, (m, a) => `>${a.toLowerCase()}`)}` : "Every role is filled, every dollar has a code, and nothing is held back.";
    const hero = U.hero({ verdict: bad.length ? "Not ready" : "Ready", context: live(v), lead, rest });
    const small = bad.filter((c) => c.list.length < 2), pair = small.length > 1 && small.length % 2 === 0;
    const openPart = bad.filter((c) => !pair || !small.includes(c)).concat(pair ? small : []).map((c) => { const [, why] = LEFT[c.id](c.list.length); return `<section class="gap${pair && small.includes(c) ? " gap-half" : ""}" id="check-${c.id}" data-check="${c.id}"><header><span class="gap-n">${c.list.length}</span><div><h2>${esc(M.cap(say(c)).replace(/^\S+ /, (x) => (c.id === "training" ? x : ""))).replace(/^./, (x) => x.toUpperCase())}</h2><p>${esc(why)}</p><p class="gap-r">${status("Open", "Not passing")}<span>${esc(c.name)}: ${esc(c.result)}</span></p></div></header><ul>${drill(ctx, c)}</ul></section>`; }).join("");
    const pass = good.length ? `<section class="passing" aria-label="Checks that pass"><h2>Passing <span class="n">${good.length}</span></h2><ul>${good.map((c) => `<li id="check-${c.id}" data-check="${c.id}">${status("Pass")}<span><b>${esc(c.name)}</b>: ${esc(c.result)}</span></li>`).join("")}</ul></section>` : "";
    const flows = `<ul class="flows">${v.workflows.map((w) => { const ready = M.workflowReady(v.s, w), n = v[M.TYPES[w.type]].filter((r) => r.step !== null && r.step !== undefined && !M.isTerminal(r)).length; return `<li${ready ? "" : ' class="flow-bad"'}><div><h3><a href="#/admin/${w.id}">${esc(w.name)}</a></h3>${status(ready ? "Ready" : "Not ready")}<span class="row-d">${n ? `${plural(n, "record")} in review` : "Nothing in review"}</span></div>${U.trail(path(v, w), `Path for ${w.name}`)}</li>`; }).join("")}</ul>`;
    const R = v.rules, rules = [["Late", "Past its due date and not approved yet", "late"], ["Due soon", `${R.dueSoonDays} days or fewer to the due date`, "soon"], ["Stuck purchase", `More than ${R.stuckDays} days in one state`, "stuck"], ["At risk", `${R.lateForAtRisk} or more late deliverables on one TDL`, "health"], ["Watch", `Anything late, an open money break, a stuck purchase, a travel request with no reviewer, or burn above ${R.burnWatch} percent`, "health"], ["Cycle time target", `${R.cycleTargetDays} days or fewer from first submission to approval`, "cycle"], ["On time target", `${R.onTimeTarget} percent or higher`, "ontime"], ["Metric period", `The last ${R.trailingDays} days`, "cycle"], ["Old open item", `More than ${R.openItemAgeLimit} days open`, "open"]];
    const invites = `<ul class="invites">${v.invites.map((i) => `<li><span>${U.who(v, i.person)}</span><span>${U.tdlLink(v, i.tdl)}</span><span>${status(i.state)}</span><span class="muted">${i.accepted ? `Accepted ${U.shortDate(i.accepted)}` : `Sent ${U.shortDate(i.sent)}, ${plural(M.days(i.sent, v.asOf), "day")} ago`}</span></li>`).join("")}</ul>`;
    const html = `<div class="adm">${hero}
      ${edit ? "" : `<p class="adm-read">You can read everything here. Only a program admin can change it.</p>`}
      ${openPart ? `<div class="gaps">${openPart}</div>` : ""}${pass}
      ${U.sec({ id: "workflows", title: "Workflows", n: v.workflows.length, summary: broken.length ? `${M.cap(M.word(broken.length))} ${broken.length === 1 ? "path is" : "paths are"} broken` : "Every path is whole", fresh: live(v), body: flows })}
      ${U.sec({ id: "access", title: "Outside invites", n: v.invites.length, summary: "One person, one TDL", body: `${invites}<p class="quiet adm-note">Nothing is sent from this prototype. Who does what, and who can see what, lives on <a href="#/map?view=people">the people map</a>.</p>` })}
      ${U.sec({ id: "rules", title: "Rules", n: rules.length, summary: "The limits behind every flag", body: `<dl class="rules">${rules.map(([a, b, d]) => `<div><dt><a href="${ctx.peek(`DEF-${d}`)}">${esc(a)}</a></dt><dd>${esc(b)}</dd></div>`).join("")}</dl><p class="quiet adm-note">These are set with the program. They cannot be changed here.</p>` })}</div>`;
    return { title: "Admin", html };
  };

  /* The editor. The path is the page: every step stands under its own point on the line. */
  const OPTIONS = [["required", "Required", "A record cannot skip this step."], ["signature", "Needs a signature", "The reviewer types their full name to approve."], ["editInPlace", "Can edit in place", "The reviewer can fix small things without sending it back. Saved, but it does not change routing yet."], ["actEarly", "Can act early if urgent", "The next reviewer can start before this one finishes. Saved, but it does not change routing yet."], ["pinned", "Pinned to one person", "Only the reviewer can act. The backup cannot."]];
  const chosen = {}; // The step someone is on stays open while they work, even once it is fixed.

  G.screens.workflow = (ctx, id) => {
    const { v, q } = ctx, w = M.get(v, id), edit = isAdmin(v), ready = M.workflowReady(v.s, w), gone = M.openRoles(v.s).filter((r) => r.wf.id === id), steps = path(v, w);
    if (/^\d+$/.test(q.step || "") && w.steps[+q.step]) chosen[id] = +q.step;
    if (!(chosen[id] in w.steps)) chosen[id] = gone.length ? gone[0].index : 0;
    const on = chosen[id], stuck = gone.reduce((a, r) => a + waitingAt(v, w, r.index).length, 0), moving = w.steps.reduce((a, s, i) => a + waitingAt(v, w, i).length, 0);
    const lead = gone.length ? `${M.cap(M.join(gone.map((r) => r.step.name)))} ${gone.length === 1 ? "has" : "have"} nobody in ${gone.length === 1 ? "it" : "them"}${stuck ? `, so ${M.word(stuck)} ${stuck === 1 ? "record" : "records"} cannot move` : ""}.` : `Every ${w.steps.some(isSkipped) ? "required " : ""}step on ${w.name} has someone in it.`;
    const rest = gone.length ? "" : moving ? `${M.cap(M.word(moving))} ${moving === 1 ? "record is" : "records are"} in review right now.` : "Nothing is in review right now.";
    const cols = w.steps.map((s, i) => {
      const p = steps[i], gov = s.type === "government", held = waitingAt(v, w, i), open = i === on, at = `data-wf="${w.id}" data-step="${i}"`;
      const people = gov ? `<div class="wf-gov"><p class="wf-k">Reviewer</p>${s.assignee === "customer" ? `<p>Follows the customer. This cannot be changed here.</p><ul>${v.s.customers.map((c) => `<li>${U.who(v, c.approver)} <span class="muted">${esc(c.name)}</span></li>`).join("")}</ul>` : `<p>${U.who(v, s.assignee)}${s.backup ? `, with ${U.who(v, s.backup)} as backup` : ""}</p><p class="muted">One approver reviews every invoice. This cannot be changed here.</p>`}</div>`
        : edit ? `<label class="wf-k" for="wf-${i}-assignee">Reviewer</label>${picker(v, w, i, "assignee", `wf-${i}-assignee`, "", "Nobody yet")}${s.lastHolder && !s.assignee ? `<p class="wf-h">${esc(U.nameOf(v, s.lastHolder))} held it until ${U.shortDate(s.unassignedSince)}.</p>` : ""}<label class="wf-k" for="wf-${i}-backup">Backup</label>${picker(v, w, i, "backup", `wf-${i}-backup`, "", "No backup")}${s.pinned && s.backup ? '<p class="wf-h">Pinned, so the backup cannot act.</p>' : ""}`
        : `<p class="wf-k">Reviewer</p><p>${isEmpty(s) ? status("Unassigned", "Nobody in it") : s.assignee ? U.who(v, s.assignee) : "Nobody, and it is skipped"}</p><p class="wf-k">Backup</p><p>${s.backup ? U.who(v, s.backup) : "No backup"}</p>`;
      const list = OPTIONS.filter(([k]) => !gov || !["pinned"].includes(k)), lit = list.filter(([k]) => s[k]).map((x) => x[1].toLowerCase());
      const checks = edit ? list.map(([k, l, d]) => `<label class="wf-o"><input type="checkbox" data-act="wf-set" ${at} data-field="${k}" id="wf-${i}-${k}"${s[k] ? " checked" : ""}${gov && k === "required" ? " disabled" : ""}><span><b>${l}</b><small>${gov && k === "required" ? "A government step is always required." : d}</small></span></label>`).join("")
        : list.map(([k, l, d]) => `<p class="wf-o"><span><b>${l}: ${s[k] ? "on" : "off"}</b><small>${d}</small></span></p>`).join("");
      const waiting = held.length ? `<p class="wf-k">Waiting here <span class="n">${held.length}</span></p><ul class="wf-w">${held.slice(0, open ? 5 : 2).map((r) => `<li data-key="${r.id}"><a href="${ctx.peek(r.id)}">${esc(r.title)}</a><span class="muted">${r.id}, ${U.dayText(M.age(v, r))}</span></li>`).join("")}</ul>${held.length > (open ? 5 : 2) ? `<p class="wf-h">and ${M.word(held.length - (open ? 5 : 2))} more</p>` : ""}` : `<p class="wf-k">Waiting here</p><p class="muted">${p.mark === "cut" ? "Nothing new can get here" : "Nothing"}</p>`;
      return `<li class="wf-step wf-${p.mark}${open ? " wf-on" : ""}"><button type="button" class="wf-pt" data-act="wf-open" data-step="${i}" id="wf-pt-${i}" aria-pressed="${open}"><span class="wf-dot${gov ? " tr-gov" : ""}" aria-hidden="true">${i + 1}</span><span class="wf-name">${esc(s.name)}</span><span class="wf-side">${gov ? "Government step" : "Internal step"}</span></button>
        <div class="wf-state">${isEmpty(s) ? status("Unassigned", `Nobody in it for ${U.dayText(M.days(s.unassignedSince || v.asOf, v.asOf)).replace("today", "less than a day")}`) : isSkipped(s) ? status("Draft", "Skipped, not required") : p.mark === "cut" ? status("Scheduled", "Cut off by the break") : status("Ready", "Has a reviewer")}</div>
        <div class="wf-body"><div class="wf-who">${people}</div><details class="wf-opts"${open ? " open" : ""}><summary>${open ? "How it works" : `Options <span class="n">${lit.length ? `${lit.length} on` : "none on"}</span>`}</summary>${checks}</details><div class="wf-wait">${waiting}</div></div></li>`;
    }).join("");
    const past = (w.audit || []).slice().reverse(), log = past.length ? `<ul class="feed">${past.map((a) => `<li><span class="muted">${U.shortDate(a.at)}</span><span>${U.who(v, a.actor)} ${esc(M.verb(a.action))}${a.before !== a.after ? `<span class="row-d">From ${esc(a.before)} to ${esc(a.after)}</span>` : ""}${a.note ? `<span class="row-d">${esc(a.note)}</span>` : ""}</span></li>`).join("")}</ul>` : U.teach({ what: "No setup change yet.", who: "When a program admin changes a step, it is written here with their name and the date." });
    const others = v.workflows.map((x) => ({ id: x.id, name: x.name, href: `#/admin/${x.id}` }));
    const html = `<div class="wf"><section class="hero"><div><p class="verdict"><span id="wf-ready">${status(ready ? "Ready" : "Not ready")}</span><span>${esc(w.name)} workflow, ${w.id}, used in ${esc(w.serves)}</span>${live(v)}</p><h1 class="say" tabindex="-1">${esc(lead)}</h1>${rest ? `<p class="say-2">${esc(rest)}</p>` : ""}</div></section>
      <ol class="wf-path" style="grid-template-columns:${w.steps.map((s, i) => (i === on ? "minmax(0,1.55fr)" : "minmax(0,1fr)")).join(" ")}" aria-label="Steps on ${esc(w.name)}">${cols}</ol>
      <p class="quiet adm-note">${edit ? "Changes save in this browser as you make them." : "You can read this. Only a program admin can change it."}</p>
      <section class="wf-log" id="audit"><h2>What changed here</h2>${log}</section>
      <nav class="wf-more" aria-label="Other workflows"><a href="#/admin?at=workflows">All workflows</a>${others.filter((x) => x.id !== id).map((x) => `<a href="${x.href}">${esc(x.name)}</a>`).join("")}</nav></div>`;
    return { title: `${w.name} workflow`, html };
  };
  G.on("wf-open", (el, e, api) => { api.setQ({ step: el.dataset.step }, true); });
})(window);
