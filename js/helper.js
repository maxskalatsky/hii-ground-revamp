// The helper. answer(v, question) is pure: one persona's view in, plain words and citations out.
// It follows rules over the data. A model could sit behind this one function later, held to the same checks.
// Three promises: no citation means no answer, nothing outside the view, and a word it cannot place means it does not guess.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && typeof require !== "undefined";
  const M = node ? require("./orient.js") : root.GroundModel;
  const { word, cap, join, dateText, days, plural } = M;
  const money = (n) => `${n < 0 ? "-" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
  const some = (n, one, many) => `${n === 0 ? "no" : word(n)} ${n === 1 ? one : many || `${one}s`}`;
  const be = (n) => (n === 1 ? "is" : "are");
  const TYPES = Object.keys(M.TYPES);
  const NOUN = { deliverable: ["deliverable", "deliverables"], tar: ["travel request", "travel requests"], tr: ["trip report", "trip reports"], chain: ["purchase", "purchases"], invoice: ["invoice", "invoices"] };
  const TYPEDEF = { deliverable: "DEF-cdrl", tar: "DEF-tar", tr: "DEF-tr", chain: "DEF-rip", invoice: "DEF-billed" };

  /* Reading the question. Phrases become one marker word. Anything left that is not known stops the answer. */
  const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const PHRASES = [
    [/\b(?:how many|number of|count of|count)\b/g, "howmany"], [/\bhow much\b/g, "howmuch"], [/\bhow long\b/g, "howlong"],
    [/\bon time(?: rate| percentage| percent)?\b/g, "ontime"], [/\b(?:avg |average )?(?:cycle|turnaround) times?\b/g, "cycle"], [/\bopen items?\b/g, "openitems"], [/\bcompliance(?: rate)?\b/g, "compliance"],
    [/\b(?:due soon|coming due|coming up|due next|upcoming|almost due|nearly due|about to be due)\b/g, "soon"], [/\b(?:past due|over due|overdue|behind schedule|behind|running late|past the due date)\b/g, "late"],
    [/\bat risk\b/g, "atrisk"], [/\bon track\b/g, "ontrack"], [/\bon watch\b|\bwatch\b/g, "watch"], [/\bhow (?:are we|is it|is everything|are things|am i|is the program) (?:doing|going)\b|\b(?:is )?everything (?:ok|okay|fine|good|alright)\b|\bam i (?:ok|okay)\b|\bare we okay\b|\bhealth\b/g, "health"],
    [/\b(?:waiting|wait|waits|pending|sitting) (?:on|for|with) me\b|\b(?:needs?|wants?) (?:from )?(?:me|my attention)\b|\bon my (?:plate|desk|list)\b|\bmy (?:queue|work|list|tasks|to do list|to dos)\b|\bassigned to me\b|\b(?:do|should|must|can) i (?:need to |have to )?(?=do\b|approve\b|review\b|work on\b|act on\b|start\b|answer\b|submit\b)|\bwhat (?:do i need|needs doing)\b|\bblocked on me\b|\bstuck (?:on|with) me\b/g, "mine"],
    [/\b(?:sent back|sent it back|kicked back|returned|bounced)\b/g, "rejected"], [/\b(?:in review|under review|being reviewed)\b/g, "inreview"], [/\b(?:sign off on|signs off on|sign off|signs off|signed off|signing off)\b/g, "approve"],
    [/\bnot (?:yet )?(?:been )?(?:approved|finished|done|closed|complete|completed)(?: yet)?\b|\bunapproved\b|\bunfinished\b|\bstill open\b/g, "open"], [/\bnot (?:yet )?(?:been )?submitted(?: yet)?\b|\bunsubmitted\b/g, "unsent"],
    [/\bvendor (?:ids?|numbers?|match(?:es)?)\b/g, "vendorid"], [/\bunmatched\b|\bnot matched\b/g, "not vendorid"],
    [/\bunmapped(?: money| dollars| lines?| charges?| cost)?\b|\bnot mapped\b|\b(?:no|without a|without|missing a|missing) (?:project )?codes?\b/g, "unmapped"], [/\bmapping(?: coverage)?\b/g, "unmapped"],
    [/\b(?:money|reconciliation|recon) (?:breaks?|queue|issues?|problems?)\b|\breconciliations?\b|\bbreaks?\b|\bmismatch(?:es|ed)?\b|\bdiscrepanc(?:y|ies)\b|\b(?:do|does|are|is)? ?not (?:match|matching|agree|agreeing|tie|right|equal|line up|the same)\b|\bdisagrees?\b|\bdiffers?\b|\bdifferent\b|\bout of balance\b|\boff\b(?! (?:on|track))|\bwrong\b/g, "break"],
    [/\b(?:opening balances?|carry(?: ?over| forward)?|closeout)\b/g, "carry"],
    [/\bestimates? at completion\b/g, "eac"], [/\bestimates? to complete\b/g, "etc"], [/\b(?:open )?commitments?\b|\bcommitted\b/g, "commitments"], [/\b(?:percent )?burn(?: rate)?\b|\bburned\b/g, "burn"],
    [/\b(?:travel|trip) (?:requests?|authorizations?|authorisations?|approvals?)\b|\btravel authorization requests?\b|\btars?\b/g, "tar"], [/\btrip reports?\b|\btrs\b|\btr\b/g, "tr"], [/\b(?:travel|trips?|travels|travell?ing)\b/g, "travel"], [/\btravell?ers?\b/g, "travel"],
    [/\bpurchase orders?\b|\bpos?\b/g, "po"], [/\brips?\b/g, "rip"], [/\broms?\b/g, "rom"], [/\bprocurement timing\b/g, "chain howlong"], [/\bprocurement (?:chains?|items?)\b|\bprocurements?\b|\bpurchas(?:e|es|ing)\b|\bchains?\b|\bbuys?\b/g, "chain"],
    [/\b(?:draft )?invoices?\b/g, "invoice"], [/\bdeliverables?\b|\bcdrls?\b/g, "deliverable"],
    [/\bnot ready\b|\bunready\b|\bready\b|\breadiness\b/g, "ready"], [/\b(?:no|without a|without|missing a|missing) back ?ups?\b/g, "nobackup"], [/\bback ?ups?\b/g, "backup"],
    [/\b(?:empty|unassigned|unfilled|vacant|open) (?:reviewer )?(?:roles?|steps?|seats?|reviewers?)\b|\b(?:no|without a|without|missing a|missing) (?:reviewers?|approvers?|owners?|holders?)\b|\b(?:nobody|no one|noone) (?:holds?|has|owns?|is holding|is in|reviews?|approves?)\b|\bunowned\b|\bunassigned\b|\bempty\b/g, "empty"], [/\b(?:roles?|steps?|seats?) (?:is|are) (?:empty|unassigned|open|vacant)\b/g, "empty"],
    [/\bbase year\b/g, "sel_base"], [/\b(?:option year (?:1|one)|oy ?1)\b/g, "sel_oy1"], [/\b(?:option year (?:2|two)|oy ?2)\b/g, "sel_oy2"], [/\btask order\b|\bwhole program\b|\bprogram wide\b|\boverall\b/g, "all"],
    [/\bsince (?:my |the )?last (?:visit|time|login)\b|\bsince i was (?:last )?here\b|\b(?:is|are) new\b|\bwhat(?:s)? new\b|\bnews\b/g, "changed"], [/\bprogram office\b/g, "team_program"],
    [/\bstands? for\b/g, "mean"], [/\btraining owner\b|\bowns? training\b|\btraining lead\b|\bruns? training\b/g, "training"], [/\bas of\b|\bhow (?:fresh|current|old) is (?:the|this) data\b|\bup to date\b|\bis (?:the|this) data (?:current|fresh|live)\b|\bsnapshot (?:and|vs|versus|or) live\b|\brefreshed\b/g, "asof"],
    [/\bwork ?shares?\b/g, "share"], [/\bsub ?contractors?\b|\bsubs?\b|\bvendors?\b|\bsuppliers?\b/g, "subs"], [/\bwork ?flows?\b/g, "workflow"], [/\btdls?\b|\btask(?:ings?| orders)\b/g, "tdls"],
  ];
  const WORDS = {};
  const say = (canon, list) => list.split(" ").forEach((w) => { WORDS[w] = canon; });
  say("", "a an the is are was were be been being am do does did done of for on in at to from by with and or me i you we our us it its that this these those there here any some each every have get got give show tell see find list please can could would now right currently current today still so far already about status state name named called thing things item items record records going happening stand stands program also just then than them they their his her he she if exactly everything anything something hello hi hey thanks ok okay most first top doing do make sure know want like need needs look up out per under inside within view tool ground details detail info information kind total figure number big over into latest one ones there waiting pending set go keep take takes took data use uses using");
  say("who", "who whom whose person"); say("what", "what whats which"); say("when", "when date dates"); say("why", "why reason because"); say("how", "how"); say("where", "where");
  say("late", "late tardy delinquent"); say("soon", "soon"); say("due", "due deadline deadlines"); say("stuck", "stuck stalled stalling blocked blocking jammed frozen paused held"); say("my", "my mine");
  say("approve", "approve approves approver approvers approval approvals approving review reviews reviewer reviewers reviewing consent consents accept accepts sign signs"); say("approved", "approved accepted finished complete completed closed"); say("rejected", "rejected"); say("submitted", "submitted"); say("draft", "draft drafts"); say("scheduled", "scheduled"); say("open", "open active outstanding unresolved");
  say("submit", "submit submits"); say("lead", "lead leads leader leading leaders runs run manages manage charge"); say("hold", "holds hold has holding holder owns own owner owners"); say("backup", "backup cover covers"); say("next", "next"); say("changed", "changed change changes moved happened update updates updated"); say("history", "history"); say("report", "reports report boss manager");
  say("funded", "funded funding obligated"); say("ceiling", "ceiling ceilings"); say("negotiated", "negotiated"); say("exercised", "exercised"); say("billed", "billed spent spend spending"); say("invoiced", "invoiced"); say("money", "money dollars dollar financial financials"); say("amount", "amount cost costs price worth value estimate estimated"); say("code", "code codes");
  say("remain", "left remaining remains remainder"); say("not", "not no without never none nothing nobody except missing lack lacks"); say("mean", "mean means meaning define definition explain defined"); say("people", "people team teams staff everyone"); say("customer", "customer customers"); say("subs", "supports support"); say("document", "document documents doc docs file files template templates plan plans minutes notes contract"); say("roles", "roles role steps step seats seat"); say("answer", "question questions answer respond reply"); say("oldest", "oldest longest"); say("title", "title");
  say("team_finance", "finance"); say("team_gov", "government gov"); say("team_delivery", "delivery"); say("team_stake", "stakeholder stakeholders external"); say("all", "all whole entire"); say("start", "start starts begin begins"); say("end", "end ends"); say("invites", "invite invites invited"); say("imports", "import imports exception exceptions"); say("live", "live snapshot"); say("on", "actually");
  const QUIET = new Set(["", "who", "what", "when", "why", "how", "where", "howmany", "howmuch", "howlong", "all", "title", "on"]);
  const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const flat = (x) => ` ${String(x).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

  function read(v, question) {
    const P = { ids: [], lost: false, tdls: [], people: [], subs: [], customers: [], docs: [], cats: [], place: null, head: null, month: null, within: null, since: null, amount: null, left: [], k: new Set(), sig: new Set() };
    let raw = String(question === null || question === undefined ? "" : question).slice(0, 300).replace(/<[^>]*>/g, " ").replace(/[\u2018\u2019]/g, "'");
    raw = raw.replace(/\$\s?\d[\d,]*(?:\.\d+)?\s?(?:[km]\b)?/gi, (m) => { P.amount = m.replace(/\s/g, ""); return " "; });
    raw = raw.replace(/\b(TAR|TR|PC|INV|DOC|DEF|WF|D|R|P|U|S|V|T)(?:-|(?=\d)|\s(?=\d{3}))([a-z0-9]+(?:-[a-z0-9]+)*)\b/gi, (m, p, n) => {
      if (!/\d/.test(n) && p.toUpperCase() !== "DEF") return m;
      const id = p.toUpperCase() === "DEF" ? `DEF-${n.toLowerCase()}` : `${p}-${n}`.toUpperCase();
      if (!M.get(v, id)) P.lost = true; else if (M.kindOf(id) === "tdl") P.tdls.push(id); else if (M.kindOf(id) === "person") P.people.push(id); else P.ids.push(id);
      return " ";
    });
    let t = flat(raw.toLowerCase().replace(/won't/g, "will not").replace(/can't|cannot/g, "can not").replace(/n't\b/g, " not").replace(/'(?:s|re|ve|ll|m|d)\b/g, " ").replace(/%/g, " percent ").replace(/s'(?=\s)/g, "s "));
    P.text = t.trim();
    const take = (phrase) => { const f = flat(phrase); if (f.trim() && t.includes(f)) { t = t.replace(f, " "); return true; } return false; };
    // Names from the view, longest first. A name this view cannot see stays unknown, so nothing is given away.
    const pair = (name) => { const w = flat(name).trim().split(" "); return [w.join(" "), ...w.slice(1).map((x, i) => `${w[i]} ${x}`)]; };
    v.documents.forEach((d) => { if (take(d.name)) P.docs.push(d.id); });
    v.tdls.forEach((x) => { if (pair(x.name).some(take)) P.tdls.push(x.id); });
    v.customers.forEach((x) => { if (pair(x.name).some(take)) P.customers.push(x.id); });
    v.subs.forEach((x) => { if (take(x.name) || take(x.name.split(" ")[0])) P.subs.push(x.id); });
    v.people.forEach((p) => { const w = p.name.split(" "); if (take(p.name) || take(w[0]) || take(w[w.length - 1])) P.people.push(p.id); });
    [...new Set([...v.tars, ...v.trs].map((r) => r.title.split(", ")[1]).filter(Boolean))].forEach((x) => { if (take(x)) P.place = x; });
    [...new Set(TYPES.filter((x) => !["tr", "invoice"].includes(x)).flatMap((x) => v[M.TYPES[x]].map((r) => r.title.split(",")[0])))].sort((a, b) => b.length - a.length).forEach((x) => { if (!P.head && (take(x) || take(`${x}s`))) P.head = x; });
    if (v.internal) v.s.categories.forEach((c) => { if (take(c.name)) P.cats.push(c.id); });
    t = t.replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?: (20\d\d))?\b/g, (m, a, y) => { if (!MONTHS.some((x) => m.startsWith(x))) return m; P.month = { n: MONTHS.indexOf(a) + 1, y: y || null }; return " "; });
    t = t.replace(/\b(?:in |within |over |for )?(?:the )?(next|past|last) (\d+|one|two|three|four|five|six|seven|eight|nine|ten) (day|week)s?\b|\b(within|in) (\d+|one|two|three|four|five|six|seven|eight|nine|ten) (day|week)s?\b/g, (m, dir, a, u, dir2, b, u2) => { const n = +(NUM[a || b] || a || b) * ((u || u2) === "week" ? 7 : 1); if (["past", "last"].includes(dir)) P.since = n; else P.within = n; return " "; });
    t = t.replace(/\b(?:this|the next|next) week\b/g, () => { P.within = 7; P.since = 7; return " "; }).replace(/\bsince yesterday\b|\byesterday\b/g, () => { P.since = 1; return " "; }).replace(/\blast week\b|\bthe week\b/g, () => { P.since = 7; return " "; });
    t = t.replace(/\btoday\b/, () => { if (/\b(?:chang|new|news|moved|happened|updated)/.test(t)) P.since = 0; else if (/\bdue\b/.test(t)) P.within = 0; return " "; });
    PHRASES.forEach(([re, to]) => { t = t.replace(re, ` ${to} `); });
    const made = new Set(PHRASES.flatMap((x) => x[1].split(" ")));
    t.split(" ").filter(Boolean).forEach((w) => { if (made.has(w)) P.k.add(w); else if (Object.prototype.hasOwnProperty.call(WORDS, w)) { if (WORDS[w]) P.k.add(WORDS[w]); } else P.left.push(w); });
    P.tdls = [...new Set(P.tdls)]; P.people = [...new Set(P.people)];
    P.k.forEach((w) => { if (!QUIET.has(w)) P.sig.add(w); });
    [["ids", P.ids.length], ["tdl", P.tdls.length], ["person", P.people.length], ["sub", P.subs.length], ["cust", P.customers.length], ["doc", P.docs.length], ["cat", P.cats.length], ["place", P.place], ["head", P.head], ["month", P.month], ["within", P.within !== null && P.since === null], ["since", P.since !== null], ["amount", P.amount]].forEach(([k, on]) => { if (on) P.sig.add(`@${k}`); });
    return P;
  }

  /* Small pieces of answers */
  const nm = (v, id) => (v.people.find((p) => p.id === id) || { name: "the program team" }).name;
  const tdlText = (v, id) => `${id} ${v.tdls.find((t) => t.id === id).name}`;
  const typeOf = (r) => M.kindOf(r.id);
  const sayState = (r) => (typeOf(r) === "chain" ? `is at ${r.state}` : { Rejected: "was sent back", Draft: "is a draft", "In Review": "is in review" }[r.state] || `is ${r.state.toLowerCase()}`);
  function holderOf(v, r) {
    const type = typeOf(r);
    if (M.isTerminal(r)) return { done: true };
    if (v.internal) { const h = M.holder(v.s, type, r); return { person: h.person, role: h.role, wf: h.wf ? h.wf.id : null, empty: !h.person }; }
    const p = M.isGovStep(v.s, type, r) ? M.stepPerson(v.s, M.workflowFor(v.s, type).steps[r.step], r.tdl) : null;
    return p && v.people.some((x) => x.id === p) ? { person: p, role: "government review" } : p ? { gov: true } : { team: true };
  }
  function holdText(v, r) {
    const h = holderOf(v, r), n = M.age(v, r), long = r.state === "Scheduled" ? "" : n === 0 ? ", since today" : `, ${plural(n, "day")} so far`;
    if (h.done) return "It is finished, so nobody has to act.";
    if (h.empty) return `Nobody can move it, because the ${h.role} is empty${long}.`;
    if (h.team) return "It is with the program team.";
    if (h.gov) return "It is with a government approver.";
    return r.step === null || r.step === undefined ? `${nm(v, h.person)} has it${long}.` : `${nm(v, h.person)} has it at ${h.role}${long}.`;
  }
  const holdCite = (v, r) => { const h = holderOf(v, r); return h.person || (h.empty ? h.wf : null); };
  const dueText = (v, r) => (!r.due || M.isTerminal(r) ? "" : M.isLate(v, r) ? `, ${plural(days(r.due, v.asOf), "day")} past its ${dateText(r.due)} due date` : `, due ${dateText(r.due)}`);
  const flagCite = (v, r) => (typeOf(r) === "deliverable" && M.isLate(v, r) ? "DEF-late" : typeOf(r) === "chain" && M.isStuck(v, r) ? "DEF-stuck" : null);
  const statusText = (v, r) => `${r.id}, ${r.title}, ${sayState(r)}${dueText(v, r)}${typeOf(r) === "chain" && M.isStuck(v, r) ? `, stuck past the ${v.rules.stuckDays} day limit` : ""}.`;
  const nowIs = (r) => (M.isTerminal(r) ? "" : ` It ${sayState(r)}${/^was/.test(sayState(r)) ? "" : " now"}.`);
  const lastOf = (r, test) => (r.audit || []).filter(test || (() => true)).slice(-1)[0];
  const out = (text, cites) => ({ text, cites });

  /* One record */
  function aboutRecord(v, r, P) {
    const k = P.k, type = typeOf(r), base = [r.id, r.tdl];
    if (k.has("why") && k.has("rejected")) { const x = r.rejections.slice(-1)[0]; return x ? out(`${r.id} was sent back at ${x.step} on ${dateText(x.at)}. The reason given: ${x.reason}`, base) : null; }
    if (k.has("due") && !r.due) return null;
    if (k.has("due")) return out(`${r.id} ${M.isTerminal(r) ? "was" : "is"} due ${dateText(r.due)}. It ${sayState(r)}${r.approvedOn ? `, on ${dateText(r.approvedOn)}` : ""}.`, base.concat(flagCite(v, r)));
    if (k.has("howmuch") || k.has("amount") || k.has("money")) { const [n, what] = { chain: [r.amount, "is priced at"], tar: [r.estimate, "is estimated at"], tr: [r.actual, "cost"], invoice: [r.amount, "is for"] }[type] || []; return n ? out(`${r.id}, ${r.title}, ${what} ${money(n)}. It ${sayState(r)}.`, base) : null; }
    if (k.has("changed") || k.has("history")) { const a = lastOf(r); return a ? out(`The last change to ${r.id} was on ${dateText(a.at)}: ${nm(v, a.actor)} ${M.verb(a.action)}.${nowIs(r)}`, base.concat(v.people.some((p) => p.id === a.actor) ? a.actor : null)) : null; }
    if (k.has("who") || k.has("when")) {
      const find = k.has("submitted") ? /submitted$/i : k.has("approved") ? /^(Approved at|Final approval|RIP approved)/ : k.has("rejected") ? /^Rejected/ : null;
      if (find) { const a = lastOf(r, (x) => find.test(x.action)); return a ? out(`${nm(v, a.actor) === "the program team" ? "The program team" : nm(v, a.actor)} ${M.verb(a.action)} on ${dateText(a.at)}.${nowIs(r)}`, base.concat(v.people.some((p) => p.id === a.actor) ? a.actor : null)) : null; }
    }
    if ((k.has("next") || (k.has("who") && k.has("approve"))) && !M.isTerminal(r)) {
      const wf = v.internal && M.workflowFor(v.s, type), h = holderOf(v, r);
      if (!wf) return out(`${statusText(v, r)} ${holdText(v, r)}`, base.concat(holdCite(v, r)));
      const from = r.step === null || r.step === undefined ? (type === "chain" && !["ROM submitted"].includes(r.state) ? wf.steps.length : 0) : r.step + 1;
      const rest = wf.steps.slice(from).map((s) => { const p = M.stepPerson(v.s, s, r.tdl); return `${s.name} (${p ? nm(v, p) : "empty, nobody assigned"})`; });
      return out(`${holdText(v, r)} ${rest.length ? `After that: ${join(rest)}.` : r.step === null || r.step === undefined ? "Its approvals are done." : "That is the last approval."}`, base.concat(h.person, wf.id));
    }
    const back = r.state === "Rejected" && r.rejections.length ? ` The reason given at ${r.rejections.slice(-1)[0].step}: ${r.rejections.slice(-1)[0].reason}` : "";
    return out(`${statusText(v, r)} ${holdText(v, r)}${back}`.trim(), base.concat(holdCite(v, r), flagCite(v, r)));
  }
  function aboutBreak(v, b) {
    const x = M.breakValues(v.s, b);
    if (b.status === "Resolved") return out(`${b.id}, ${b.title}, was settled on ${dateText(b.resolvedOn)}. The note says: ${b.note}`, [b.id, b.tdl, b.owner]);
    const src = (y) => low(y.split(",")[0]), what = b.kind === "funding" ? " funded" : "", gap = b.kind === "unmapped" ? `One billed line of ${money(x.delta)} has no project code` : `For ${b.scope}, the ${src(b.sourceA)} shows ${money(x.a)}${what} and the ${src(b.sourceB)} shows ${money(x.b)}, a difference of ${money(Math.abs(x.delta))}`;
    return out(`${gap}. ${nm(v, b.owner)} owns it as ${b.id}, open ${plural(days(b.firstSeen, v.asOf), "day")}.${b.note ? ` Last note: ${b.note.split(". ")[0].replace(/\.$/, "")}.` : ""}`, [b.id, b.tdl, b.owner, b.kind === "unmapped" ? "DEF-unmapped" : "DEF-break"]);
  }
  const low = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  function aboutWorkflow(v, w) {
    const gone = M.openRoles(v.s).filter((r) => r.wf.id === w.id), held = (i) => v[M.TYPES[w.type]].filter((r) => r.step === i && !M.isTerminal(r)).length, n = gone.reduce((a, r) => a + held(r.index), 0);
    if (!gone.length) return out(`Yes, ${w.name} is ready. Every required step has someone in it.`, [w.id, "DEF-compliance"]);
    return out(`No, ${w.name} is not ready. ${cap(join(gone.map((r) => r.step.name)))} ${gone.length === 1 ? "is" : "are"} empty${n ? `, and ${some(n, "record is", "records are")} waiting there` : ""}.`, [w.id, "DEF-compliance"]);
  }
  function aboutWorkflows(v, list) { return list.length === 1 ? aboutWorkflow(v, list[0]) : null; }
  function aboutCode(v, c, P) {
    const sel = selOf(P), m = M.addUp(v.s, M.leavesUnder(v.s, c), sel);
    return out(`This project code, ${c.name}, belongs to ${tdlText(v, c.tdl)} and ${nm(v, c.pm)} manages it. ${M.SELECTIONS[sel].label}, ${m.funded ? `${money(m.funded)} is funded and ${money(m.billed)} is billed` : "nothing is funded yet"}, per the ${dateText(v.program.ledgerAsOf)} ledger.`, [c.id, c.tdl, c.pm]);
  }
  const aboutDoc = (v, d) => out(`${d.name} is a ${d.state === "Final" ? "final" : "draft"} ${d.type.toLowerCase()} document${d.tdl ? ` for ${tdlText(v, d.tdl)}` : ""}, updated ${dateText(d.updated)}. ${nm(v, d.owner) === "the program team" ? "The program team" : nm(v, d.owner)} owns it.`, [d.id, d.tdl, v.people.some((p) => p.id === d.owner) ? d.owner : null]);
  function aboutSub(v, id) {
    const x = M.subcontractors(v).find((y) => y.id === id), share = x.shares.map((w) => `${w.pct} percent of ${w.tdl}`), open = x.chains.filter((c) => !M.isTerminal(c)).length;
    return out(`${x.name} ${x.tdls.length ? `works on ${join(x.tdls)}` : "has no work in this view"}${share.length ? `, with a workshare of ${join(share)}` : ""}. ${cap(some(open, "purchase is", "purchases are"))} open with them.${v.internal ? (x.matched ? ` Their Vendor ID is ${x.vendor}.` : " They have no Vendor ID yet, so their purchases do not join to a vendor.") : ""}`, [x.id, ...x.tdls, v.internal ? x.vendor : null]);
  }

  /* One person */
  function aboutPerson(v, id, P) {
    const p = v.people.find((x) => x.id === id), k = P.k, leads = v.tdls.filter((t) => t.lead === id).map((t) => t.id), first = p.name;
    const boards = v.customers.filter((c) => c.approver === id), seats = v.workflows.flatMap((w) => w.steps.filter((s) => s.assignee === id).map((s) => ({ w: w.id, text: `${s.name} on ${w.name}` })));
    const held = M.queue(v, { scope: "all" }).filter((w) => w.owner === id && !w.done), knows = v.internal || id === v.person.id || boards.length;
    if (k.has("lead")) return leads.length ? out(`${first} leads ${join(leads.map((t) => tdlText(v, t)))}.`, [id, ...leads]) : out(`${first} does not lead a TDL in this view.`, [id]);
    if (k.has("report")) { if (!v.internal) return null; const boss = v.people.find((x) => x.id === p.reportsTo), under = v.people.filter((x) => x.reportsTo === id); return out(`${boss ? `${first} reports to ${boss.name}.` : `No manager is recorded for ${first}.`}${under.length ? ` ${cap(some(under.length, "person reports", "people report"))} to ${first}: ${join(under.map((x) => x.name))}.` : ""}`, [id, boss && boss.id, ...under.map((x) => x.id)]); }
    if (k.has("late") || k.has("soon")) return null;
    if (k.has("approve")) {
      const now = held.filter((w) => w.rec && w.rec.step !== null && w.rec.step !== undefined), what = seats.map((s) => s.text).concat(boards.map((c) => `government approvals for ${c.name}`));
      if (!what.length && !now.length) return knows ? out(`${first} has no approval step in this view.`, [id]) : null;
      return out(`${what.length ? `${first} handles ${join(what)}. ` : ""}${cap(some(now.length, "record is", "records are"))} waiting there now.`, [id, ...new Set(seats.map((s) => s.w)), ...now.slice(0, 6).map((w) => w.id)]);
    }
    if ((k.has("hold") && !k.has("who")) || k.has("howmany")) return !knows ? null : out(held.length ? `${first} holds ${some(held.length, "open record")}${held.length > 6 ? ", and the first six are cited" : ""}.` : `${first} holds no open record in this view.`, [id, ...held.slice(0, 6).map((w) => w.id)]);
    const facts = [leads.length ? `leads ${join(leads)}` : "", seats.length ? `reviews at ${join(seats.map((s) => s.text))}` : "", boards.length ? `approves for ${join(boards.map((c) => c.name))}` : ""].filter(Boolean);
    return out(`${p.name} is ${p.title === "Stakeholder" ? "a stakeholder" : p.title === "Program admin" ? "the program admin" : `${/^(TDL lead|Government approver|Invoice analyst)$/.test(p.title) ? (/^[AEIOU]/.test(p.title) ? "an " : "a ") : ""}${/^TDL/.test(p.title) ? p.title : low(p.title)}`}${/team|office/i.test(p.team) ? ` in the ${p.team.toLowerCase()}` : ` on the ${p.team.toLowerCase()} team`}.${facts.length ? ` ${p.name.split(" ")[0]} ${join(facts)}.` : ""}${knows && held.length ? ` ${cap(some(held.length, "open record is", "open records are"))} with ${p.name.split(" ")[0]} now.` : ""}`, [id, ...leads, ...new Set(seats.map((s) => s.w))]);
  }

  /* Health */
  const healthOf = (v, id) => (v.internal ? M.health(v, v.tdls.find((t) => t.id === id)).label : M.tdlSentence(v, id).verdict);
  const HEALTH = { "At risk": "at risk", Watch: "on watch", "On track": "on track" };
  function aboutTdl(v, id, full) {
    const t = v.tdls.find((x) => x.id === id), h = M.tdlSentence(v, id), burn = v.internal ? M.tdlMoney(v, id).burn : 0, hot = burn > v.rules.burnWatch;
    const why = `${h.parts.length ? h.lead : hot ? "" : h.lead}${hot ? ` Burn is above the ${v.rules.burnWatch} percent watch line.` : ""}`.trim();
    const bad = h.parts.filter((p) => p.key !== "soon" || h.parts.length === 1).flatMap((p) => p.keys);
    return out(full ? `${tdlText(v, id)} is led by ${nm(v, t.lead)} for ${v.customers.find((c) => c.id === t.customer).name}. It is ${HEALTH[healthOf(v, id)]}${v.internal ? "" : " in this view"}. ${why}` : `${tdlText(v, id)} is ${HEALTH[healthOf(v, id)]}${v.internal ? "" : " in this view"}. ${why}`, [id, full ? t.lead : null, "DEF-health", ...bad]);
  }
  function overall(v) {
    const h = M.sentence(v), ids = [...h.parts, ...h.others].flatMap((p) => p.keys).map((x) => (/^(?:role|backup)-(WF-\d+)/.exec(x) || [])[1] || (v.requests.find((q) => q.id === x) || {}).record || x);
    return out(`${h.lead} ${h.rest}`, ["DEF-health", ...new Set(ids)].slice(0, 9));
  }

  /* Money */
  const selOf = (P) => (P.k.has("sel_base") ? "BASE" : P.k.has("sel_oy1") ? "OY1" : P.k.has("sel_oy2") ? "OY2" : "exercised");
  const bareMoney = (P) => P.k.has("howmuch") && P.tdls.length === 1 && P.sig.size === 1;
  const TERMS = ["funded", "ceiling", "billed", "invoiced", "etc", "eac", "delta", "burn", "commitments"];
  function moneyAnswer(v, P) {
    if (v.persona.id === "external") return null;
    const k = P.k, sel = selOf(P), id = P.tdls[0], when = sel === "exercised" ? "for the exercised years" : `for ${sel === "BASE" ? "the " : ""}${low(M.SELECTIONS[sel].label).replace(", not exercised", "")}`;
    let term = TERMS.find((x) => k.has(x)) || (k.has("negotiated") || k.has("exercised") ? "ceiling" : null);
    if (term === "invoiced" && (id || P.cats.length || !v.internal && sel !== "exercised")) term = "billed";
    const D = term ? [`DEF-${term === "invoiced" ? "billed" : term}`] : ["DEF-funded", "DEF-billed"], src = v.internal ? `, per the ${dateText(v.program.ledgerAsOf)} ledger` : "";
    const split = v.recon.filter((b) => ["exercised", "OY1"].includes(sel) && b.kind === "funding" && b.status !== "Resolved" && (!id || b.tdl === id));
    if (!v.internal) {
      if (sel !== "exercised" || P.cats.length || !["funded", "ceiling", "invoiced", null].includes(term)) return null;
      if (id) { const m = M.tdlMoney(v, id); return out(term === "ceiling" ? `${tdlText(v, id)} has an exercised ceiling of ${money(m.ceiling)}.` : `${tdlText(v, id)} has ${money(m.funded)} funded against an exercised ceiling of ${money(m.ceiling)}.`, [id, term === "ceiling" ? "DEF-ceiling" : "DEF-funded"]); }
      return term === "ceiling" ? out(`The negotiated ceiling is ${money(v.money.negotiated)}, and ${money(v.money.exercised)} of it is exercised.`, ["DEF-ceiling"]) : term === "invoiced" ? out(`${money(v.money.invoiced)} has been invoiced to date.`, ["DEF-billed", ...v.invoices.filter((i) => i.state === "Approved").slice(-1).map((i) => i.id)]) : out(`${money(v.money.contract)} is funded, per the ${dateText(v.program.contractFileAsOf)} contract file.`, ["DEF-funded"]);
    }
    let m, whose;
    if (P.cats.length) { const c = M.moneyTable(v.s, sel).cats.find((x) => x.cat.id === P.cats[0]); if (id) return null; m = c.m; whose = c.cat.name; }
    else if (id) { m = M.tdlMoney(v, id, sel); whose = tdlText(v, id); }
    else { m = M.moneyTable(v.s, sel).total; whose = "The task order"; }
    const cites = [id, ...D];
    if (term === "invoiced") return out(`${money(v.money.invoiced)} has been invoiced to date, as of ${dateText(v.program.invoicesAsOf)}.${v.money.pending ? "" : " The cost ledger shows the same amount billed."}`, ["DEF-billed", ...v.invoices.filter((i) => i.state === "Approved").slice(-1).map((i) => i.id)]);
    if (term === "ceiling" && !id && !P.cats.length && sel === "exercised") return out(`The negotiated ceiling is ${money(v.money.negotiated)}, and ${money(v.money.exercised)} of it is exercised.`, D);
    if (term === "funded" && !id && !P.cats.length && sel === "exercised" && v.money.delta) return out(`The contract file says ${money(v.money.contract)} and the cost ledger says ${money(v.money.ledger)}, a difference of ${money(Math.abs(v.money.delta))}. The two sources should agree, and the break is open.`, [...D, ...split.map((b) => b.id)]);
    if (term === "burn") return m.burn === null ? out(`Nothing is funded ${when}, so there is no burn to work out.`, cites) : out(`${whose} has burned ${m.burn.toFixed(1)}% of its funding ${when}: ${money(m.billed)} billed out of ${money(m.funded)} funded${src}.`, cites);
    if (term === "delta") return out(`${whose} has a delta of ${money(m.delta)} ${when}: a ceiling of ${money(m.ceiling)} and an EAC of ${money(m.eac)}.${m.delta < 0 ? " That is over the ceiling." : ""}`, [...cites, "DEF-eac"]);
    const loose = !id && !P.cats.length && ["billed", "eac"].includes(term) ? M.moneyTable(v.s, sel).unmapped.lines : [];
    const note = split.length && [null, "funded"].includes(term) && !P.cats.length ? ` ${split.length === 1 ? `Break ${split[0].id} is open` : `${cap(word(split.length))} breaks are open`} because the contract file shows a different funded amount.` : loose.length ? ` That includes ${money(M.moneyTable(v.s, sel).unmapped.m.billed)} with no project code.` : "";
    if (!term) return out(m.funded ? `${whose} has ${money(m.funded)} funded and ${money(m.billed)} billed ${when}${src}.${note}` : `${whose} has nothing funded ${when}.`, [...cites, ...split.map((b) => b.id)]);
    const label = { funded: "funded", ceiling: "of ceiling", billed: "billed", etc: "still expected to be spent", eac: "expected in total at completion", commitments: "in open commitments" }[term];
    return out(m[term] ? `${whose} has ${money(m[term])} ${label} ${when}${src}.${note}` : `${whose} has nothing ${label} ${when}.`, [...cites, ...(term === "funded" ? split.map((b) => b.id) : loose.map((u) => v.recon.find((b) => b.ref === u.id).id))]);
  }

  /* Lists and counts over records */
  function typesOf(P) {
    const k = P.k, l = [];
    if (k.has("deliverable")) l.push("deliverable");
    if (k.has("tar")) l.push("tar"); if (k.has("tr")) l.push("tr"); if (k.has("travel") && !l.some((x) => ["tar", "tr"].includes(x))) l.push("tar", "tr");
    if (["chain", "rip", "rom", "po"].some((x) => k.has(x)) || P.subs.length) l.push("chain");
    if (k.has("invoice")) l.push("invoice");
    return l;
  }
  function listAnswer(v, P) {
    const k = P.k, asked = typesOf(P), queued = k.has("approve"), late = k.has("late"), soon = k.has("soon") || P.within !== null || (k.has("due") && !P.month), stuck = k.has("stuck"), who = P.k.has("my") ? v.person.id : P.people[0];
    let types = asked.length ? asked : late || soon || (k.has("due") && P.month) ? ["deliverable"] : stuck ? ["chain"] : P.head ? TYPES.filter((x) => v[M.TYPES[x]].some((r) => r.title.split(",")[0] === P.head)) : P.place ? ["tar", "tr"] : who || k.has("rejected") || k.has("inreview") || k.has("draft") || k.has("approved") || k.has("submitted") || k.has("open") || k.has("oldest") ? TYPES : [];
    if (!types.length || (late && soon) || k.has("howlong") || k.has("why") || (k.has("when") && !soon && !P.month)) return null;
    if ((late || soon) && !types.includes("deliverable")) return out(`Only deliverables have due dates here, so ${NOUN[types[0]][1]} are never counted as late or due soon.`, ["DEF-late", TYPEDEF[types[0]]]);
    if (stuck && types.every((x) => x === "deliverable" || x === "invoice")) return null;
    // Travel waits on empty seats instead of a day limit, so stuck travel means nobody can review it.
    const emptyOnly = k.has("empty") || (stuck && types.some((x) => ["tar", "tr"].includes(x)));
    if (emptyOnly && !v.internal) return null;
    if (late || soon) types = ["deliverable"];
    types = types.filter((x) => v[M.TYPES[x]].length || v.internal);
    if (!types.length) return null;
    const states = new Set();
    [["approved", ["Approved", "Invoiced"]], ["rejected", ["Rejected", "RIP rejected"]], ["submitted", ["Submitted", "ROM submitted", "RIP submitted"]], ["inreview", ["In Review"]], ["draft", ["Draft"]], ["scheduled", ["Scheduled"]], ["unsent", ["Draft", "Scheduled", "Rejected"]]].forEach(([w, l]) => { if (k.has(w)) l.forEach((s) => states.add(s)); });
    if (types.length === 1 && types[0] === "chain") { const only = (re) => { const now = states.size ? [...states] : ["ROM submitted", "RIP submitted", "RIP approved", "RIP rejected", "PO issued"]; states.clear(); now.concat(k.has("approved") ? ["RIP approved"] : []).filter((s) => re.test(s)).forEach((s) => states.add(s)); }; if (k.has("rom")) only(/^ROM/); if (k.has("rip")) only(/^RIP/); if (k.has("po")) only(/^PO/); if (k.has("rom") || k.has("rip") || k.has("po")) { if (!states.size) return null; } if (k.has("approved") && !k.has("rip")) return null; }
    const from = (r) => (P.month ? (k.has("due") ? r.due && +r.due.slice(5, 7) === P.month.n && (!P.month.y || r.due.startsWith(P.month.y)) : new RegExp(`${MONTHS[P.month.n - 1]}[a-z]* ${P.month.y || "\\d{4}"}`, "i").test(r.title)) : true);
    const mineHeld = (r) => { const h = holderOf(v, r); return h.person === who; }, leads = who && v.tdls.some((t) => t.lead === who), byLead = who && (k.has("lead") || states.has("Approved") || !v.internal);
    if (byLead && !v.internal && k.has("hold")) return null;
    if (byLead && !leads && !(who === v.person.id && !states.has("Approved"))) return null;
    const custTdls = P.customers.length ? v.tdls.filter((t) => P.customers.includes(t.customer)).map((t) => t.id) : null;
    const window = P.within !== null ? P.within : v.rules.dueSoonDays;
    const pick = (type) => v[M.TYPES[type]].filter((r) => (!P.tdls.length || P.tdls.includes(r.tdl)) && (!custTdls || custTdls.includes(r.tdl)) && (!P.subs.length || P.subs.includes(r.sub)) && (!states.size || states.has(r.state)) && (!k.has("open") || !M.isTerminal(r)) && (!queued || (r.step !== null && r.step !== undefined && !M.isTerminal(r)))
      && (!P.head || r.title.split(",")[0] === P.head) && (!P.place || r.title.includes(P.place)) && from(r) && (!late || M.isLate(v, r)) && (!soon || (!M.isTerminal(r) && r.due >= v.asOf && days(v.asOf, r.due) <= window)) && (!stuck || type !== "chain" || M.isStuck(v, r)) && (!emptyOnly || !!holderOf(v, r).empty)
      && (!who || (k.has("travel") ? (r.travelers || [r.traveler]).includes(who) : byLead && leads ? v.tdls.find((t) => t.id === r.tdl && t.lead === who) : mineHeld(r))));
    const got = types.map((type) => ({ type, list: pick(type) })), all = got.flatMap((g) => g.list), n = all.length;
    all.sort((a, b) => (late || soon ? (a.due < b.due ? -1 : a.due > b.due ? 1 : 0) : 0));
    const kindDef = late ? "DEF-late" : soon ? "DEF-soon" : stuck && types.includes("chain") ? "DEF-stuck" : null;
    const scope = `${P.tdls.length ? ` for ${join(P.tdls)}` : ""}${P.customers.length ? ` for ${join(P.customers.map((c) => v.customers.find((x) => x.id === c).name))}` : ""}${P.subs.length ? ` with ${join(P.subs.map((x) => v.subs.find((y) => y.id === x).name))}` : ""}${P.place ? ` for ${P.place}` : ""}${who ? (k.has("travel") ? `, with ${nm(v, who)} traveling` : byLead && leads ? ` on TDLs ${nm(v, who)} leads` : ` with ${who === v.person.id ? "you" : nm(v, who)}`) : ""}`;
    const sayS = { Rejected: "sent back", "In Review": "in review", Approved: "approved", Submitted: "submitted and not yet reviewed", Draft: "in draft", Scheduled: "scheduled" };
    const verb = k.has("rejected") ? (n === 1 ? "was" : "were") : be(n), how = late ? "late" : soon ? (k.has("due") || P.within !== null ? `due ${window ? `in the next ${plural(window, "day")}` : "today"}` : `due within ${plural(window, "day")}`) : emptyOnly ? "waiting on an empty role" : queued ? "waiting for approval" : stuck ? `stuck past the ${v.rules.stuckDays} day limit` : P.month && k.has("due") ? `due in ${FULL[P.month.n - 1]}${P.month.y ? ` ${P.month.y}` : ""}` : states.size ? (k.has("unsent") ? "not submitted" : types.length === 1 && types[0] === "chain" ? `at ${[...states].join(" or ")}` : k.has("approved") ? "approved" : k.has("rejected") ? "sent back" : k.has("submitted") ? sayS.Submitted : sayS[[...states][0]]) : k.has("open") ? "open" : "";
    if (k.has("oldest")) { const o = all.filter((r) => !M.isTerminal(r) && r.state !== "Scheduled").sort((a, b) => (late ? (a.due < b.due ? -1 : 1) : M.age(v, b) - M.age(v, a)))[0]; return o ? out(late ? `${statusText(v, o)} That is the longest overdue. ${holdText(v, o)}` : `${o.id}, ${o.title}, has waited longest in one state: ${plural(M.age(v, o), "day")}. ${holdText(v, o)}`, [o.id, o.tdl, holdCite(v, o)]) : null; }
    // A single named record deserves its own answer.
    if (n === 1 && (P.head || P.month) && !k.has("howmany")) return aboutRecord(v, all[0], P);
    const tail = [kindDef, ...P.tdls, ...P.subs, who];
    const parts = got.filter((g) => asked.length || g.list.length).map((g) => `${some(g.list.length, NOUN[g.type][0], NOUN[g.type][1])}${P.head ? ` named ${P.head}` : ""}`);
    if (!n) return out(`${cap(join(types.map((x) => `no ${NOUN[x][0]}`)).replace(" and no", " and no"))}${P.head ? ` named ${P.head}` : ""} is ${how || "listed"}${scope} in this view.`, [...tail, ...types.map((x) => TYPEDEF[x])]);
    if (k.has("who") && !who) {
      const by = new Map(); all.forEach((r) => { const h = holderOf(v, r), key = h.person || (h.empty ? "nobody" : h.done ? "done" : "the program team"); by.set(key, (by.get(key) || 0) + 1); });
      if (by.has("done")) return null;
      const l = [...by].sort((a, b) => b[1] - a[1]).map(([p, c]) => `${v.people.some((x) => x.id === p) ? nm(v, p) : p} (${c})`);
      return out(`${cap(join(parts))} ${verb} ${how || "listed"}${scope}. They sit with ${join(l)}.`, [kindDef, ...[...by.keys()].filter((p) => v.people.some((x) => x.id === p)), ...all.map((r) => r.id)]);
    }
    const cut = late || soon || n <= 8 ? all : all.slice().sort((a, b) => M.isTerminal(a) - M.isTerminal(b) || (a.since < b.since ? 1 : -1)).slice(0, 8), f = all[0];
    const extra = late ? ` The longest overdue is ${f.id}, ${plural(days(f.due, v.asOf), "day")} past due.` : soon ? ` The next is ${f.id}, due ${dateText(f.due)}.` : stuck && !emptyOnly ? (() => { const o = all.slice().sort((a, b) => M.age(v, b) - M.age(v, a))[0]; return ` The longest is ${o.id}, ${plural(M.age(v, o), "day")} at ${o.state}.`; })() : "";
    const apart = types.includes("tar") && types.includes("tr") ? " Travel requests and trip reports are counted apart." : "";
    if (!how) {
      const whose = P.tdls.length ? join(P.tdls) : "This view", tail2 = P.tdls.length ? scope.replace(` for ${join(P.tdls)}`, "") : scope;
      const split = got.filter((g) => g.list.length).map((g) => { const c = {}; g.list.forEach((r) => { c[r.state] = (c[r.state] || 0) + 1; }); const o = g.list.filter((r) => !M.isTerminal(r)).length; return types.length > 1 ? `${some(g.list.length, ...NOUN[g.type])} (${o ? `${word(o)} open` : "all finished"})` : `${some(g.list.length, ...NOUN[g.type])}${P.head ? ` named ${P.head}` : ""}${tail2}: ${join(Object.entries(c).sort((a, b) => b[1] - a[1]).map(([s, x]) => `${x} ${g.type === "chain" ? `at ${s}` : (sayS[s] || s).toLowerCase().replace(" and not yet reviewed", "")}`))}`; });
            return out(`${whose} ${P.tdls.length > 1 ? "have" : "has"} ${join(split)}${types.length > 1 ? tail2 : ""}.${apart}`, [...tail, ...(n > 8 ? types.map((x) => TYPEDEF[x]) : []), ...cut.map((r) => r.id)]);
    }
    return out(`${cap(join(parts))} ${verb} ${how}${scope}.${extra}${apart}`, [...tail, ...cut.map((r) => r.id)]);
  }

  /* Who approves, step by step */
  function approvers(v, P) {
    const types = typesOf(P), k = P.k, t = P.tdls[0] && v.tdls.find((x) => x.id === P.tdls[0]), cust = t ? v.customers.filter((c) => c.id === t.customer) : P.customers.length ? v.customers.filter((c) => P.customers.includes(c.id)) : v.customers;
    const boards = cust.map((c) => `${nm(v, c.approver)} for ${c.name}`), gov = out(t || P.customers.length ? `${nm(v, cust[0].approver)} approves for the government, because ${t ? `${t.id} belongs to` : "that approver covers"} ${cust[0].name}.` : `The government approver follows the customer: ${join(boards)}.`, [t && t.id, ...cust.map((c) => c.approver)]);
    if (!v.internal) {
      if (types.includes("invoice")) { const a = v.invoices.map((r) => [r, lastOf(r, (x) => /^Approved at/.test(x.action))]).filter((x) => x[1]).slice(-1)[0]; return a ? out(`${nm(v, a[1].actor)} approved the most recent finished invoice, ${a[0].id}, on ${dateText(a[1].at)}.`, [a[0].id, a[1].actor]) : null; }
      return types.length && types.every((x) => !v[M.TYPES[x]].length) ? null : gov;
    }
    if (!types.length) return t || P.customers.length || k.has("team_gov") ? gov : null;
    const list = types.map((x) => M.workflowFor(v.s, x));
    if (list.length > 1) { const w = list.map((x) => `${x.name}: ${x.steps.map((s) => (s.type === "government" ? s.name : `${s.name} (${s.assignee ? nm(v, s.assignee) : "empty"})`)).join(", then ")}`); return out(`${w.join(". ")}. Travel requests and trip reports go to different people.`, list.map((x) => x.id)); }
    const w = list[0], first = w.steps.filter((s) => s.type === "internal"), last = w.steps.find((s) => s.type === "government"), gone = first.filter((s) => s.required && !s.assignee), filled = first.filter((s) => s.assignee);
    const govText = !last ? "" : last.assignee === "customer" ? (t || P.customers.length ? `${last.name} is with ${nm(v, cust[0].approver)}` : `${last.name} goes to the approver for that customer`) : `${last.name} is with ${nm(v, last.assignee)}`;
    const held = v[M.TYPES[w.type]].filter((r) => r.step !== null && r.step !== undefined && w.steps[r.step].type === "internal" && !w.steps[r.step].assignee).length;
    const text = gone.length === first.length ? `Nobody inside the team approves ${NOUN[w.type][1]} right now, because the ${join(gone.map((s) => s.name))} ${gone.length === 1 ? "is" : "are"} empty${held ? ` and ${some(held, "record is", "records are")} waiting there` : ""}. ${govText}.` : `${cap(NOUN[w.type][1])} go through ${join(filled.map((s) => `${s.name} (${nm(v, s.assignee)})`))}, and then ${low(govText)}.${gone.length ? ` ${cap(join(gone.map((s) => s.name)))} ${gone.length === 1 ? "is" : "are"} empty${held ? `, so ${some(held, "record is", "records are")} waiting` : ""}.` : ""}`;
    return out(text, [w.id, ...filled.map((s) => s.assignee), ...(last && last.assignee === "customer" ? (t || P.customers.length ? [cust[0].approver, t && t.id] : []) : [last && last.assignee])]);
  }

  /* What is waiting on the person asking */
  function mine(v, P) {
    const types = typesOf(P), h = M.sentence(v), items = M.queue(v, { scope: "mine" }).filter((w) => w.attention).filter((w) => (!types.length || types.includes(w.type)) && (!P.tdls.length || P.tdls.includes(w.tdl)) && (!P.k.has("approve") || w.canApprove) && (!P.k.has("late") || w.overdue > 0) && (!P.k.has("answer") || w.kind === "Question for you"));
    const ids = [...new Set(items.map((w) => (M.get(v, w.id) ? w.id : (v.requests.find((q) => q.id === w.id) || {}).record)).filter(Boolean))], where = P.tdls.length ? ` for ${join(P.tdls)}` : "";
    const noun = P.k.has("answer") ? "question" : P.k.has("approve") ? "approval" : P.k.has("late") ? "late record" : "thing";
    if (!items.length) return out(`No ${noun === "thing" && !types.length ? "work" : noun === "thing" ? join(types.map((x) => NOUN[x][0])) : noun}${types.length && noun !== "thing" ? ` on ${join(types.map((x) => NOUN[x][1]))}` : ""}${where} is waiting on you.`, [v.person.id, ...P.tdls]);
    if (types.length || P.tdls.length || P.k.has("approve") || P.k.has("late") || P.k.has("answer")) return out(`${cap(some(items.length, `${noun} is`, `${noun}s are`))} waiting on you${where}. Start with ${ids[0]}, ${/^[A-Z]+-\d/.test(items[0].detail) ? items[0].detail.replace(/^[A-Z]+-\d+, /, "") : low(items[0].detail)}.`, ids);
    return out(`${h.lead} The first one to open is ${ids[0]}: ${items[0].title}.`, ids);
  }

  function changed(v, P, since) {
    const from = P.since !== null ? `${M.addDays(v.asOf, -P.since)} 00:00` : since || (v.s.visits && v.s.visits[v.persona.id]) || "", d = M.digest(v, from), rows = P.tdls.length ? d.rows.filter((r) => P.tdls.includes(r.tdl)) : P.people.length ? d.rows.filter((r) => P.people.includes(r.actor)) : d.rows;
    const span = P.since !== null ? `since ${dateText(from)}` : `since your last visit on ${dateText(from)}`, where = P.tdls.length ? ` for ${join(P.tdls)}` : P.people.length ? ` by ${join(P.people.map((p) => nm(v, p)))}` : "";
    if (!from) return null;
    if (!rows.length) return P.tdls.length || P.people.length ? out(`Nothing changed${where} ${span}.`, [...P.tdls, ...P.people]) : out(`Nothing changed ${span}.`, [v.person.id]);
    const a = rows[0];
    return out(`${cap(some(rows.length, "record"))} changed${where} ${span}. The newest is ${a.id}, ${a.title}: ${low(a.text) === a.text || !/^The /.test(a.text) ? a.text : low(a.text)}.`, [...rows.slice(0, 6).map((r) => r.id), ...P.tdls]);
  }

  function readiness(v) {
    if (!v.internal) return null;
    const all = M.readiness(v), bad = all.filter((c) => !c.ok), ids = bad.flatMap((c) => c.list.map((x) => (x.href || "").split("/").pop()));
    return out(bad.length ? `${cap(word(all.length - bad.length))} of ${word(all.length)} readiness checks pass. Still open: ${join(bad.map((c) => `${low(c.name)} (${low(c.result)})`))}.` : `All ${word(all.length)} readiness checks pass.`, [...ids, "DEF-compliance"]);
  }
  function roles(v, P) {
    if (!v.internal) return null;
    const type = typesOf(P)[0], back = P.k.has("nobackup") || P.k.has("backup"), list = (back ? M.missingBackups(v.s) : M.openRoles(v.s)).filter((r) => !type || r.wf.type === type), wfs = v.workflows.filter((w) => !type || w.type === type);
    const what = back ? "backup" : "reviewer";
    return list.length ? out(`${cap(some(list.length, "required role has", "required roles have"))} no ${what}: ${join(list.map((r) => `${r.step.name} on ${r.wf.name}`))}.`, [...new Set(list.map((r) => r.wf.id))]) : out(`Every required role${type ? ` on ${wfs[0].name}` : ""} has a ${what}.`, wfs.map((w) => w.id));
  }

  /* Words */
  const LISTY = ["DEF-late", "DEF-soon", "DEF-stuck", "DEF-unmapped", "DEF-health", "DEF-break", "DEF-snapshot"];
  function termIn(v, P) {
    const t = ` ${P.text} `, hit = M.glossary(v).flatMap((g) => [g.term, g.name, ...g.also].map((x) => [flat(x), g])).filter(([x]) => t.includes(x) || t.includes(`${x.trimEnd()}s `)).sort((a, b) => b[0].length - a[0].length);
    return hit[0] ? { g: hit[0][1], only: t.replace(/^ (?:what (?:is|are|does)|whats|define|explain) /, " ").replace(/^ (?:an?|the) /, " ").replace(/^ (?:our|my) /, " ").replace(/ mean $/, " ").trim(), phrase: hit[0][0].trim(), one: /^ what is an? | mean | define | definition | explain | stand for | meaning /.test(t), ask: /^ (?:what|whats|define|explain) /.test(t) } : null;
  }
  function define(v, P) {
    const tok = ["ontime", "cycle", "compliance", "openitems"].find((w) => P.sig.has(w)), x = tok ? { g: M.get(v, `DEF-${tok === "openitems" ? "open" : tok}`), only: "", phrase: "x" } : termIn(v, P);
    if (!x || P.k.has("my") && !tok || (/^ what are /.test(` ${P.text} `) && ["DEF-tdl", "DEF-tar", "DEF-tr", "DEF-rip", "DEF-rom", "DEF-po", "DEF-cdrl"].includes(x.g.id))) return null;
    if (/^ what (?:is|are) (?:the|our) /.test(` ${P.text} `) && v.persona.id !== "external" && TERMS.some((w) => P.k.has(w))) return null;
    const { g } = x, bare = x.only.replace(/s$/, "") === x.phrase.replace(/s$/, ""), metric = M.metrics(v).find((m) => `DEF-${m.id}` === g.id);
    if (metric && !P.tdls.length && !P.people.length && (bare || x.one || P.k.has(metric.id) || P.k.has("openitems"))) return out(metric.value === null && metric.id === "compliance" ? `${metric.definition} This view does not get a number for it.` : `${metric.name} is ${metric.display}: ${low(metric.numerator)}${/^None/.test(metric.denominator) ? "" : `, out of ${metric.denominator}`}. ${metric.definition}`, [g.id]);
    if (P.tdls.length || P.ids.length || P.people.length) return null;
    if (!x.one && !(bare && x.ask && !LISTY.includes(g.id))) return null;
    if (!v.internal && g.id === "DEF-break") return null;
    return out(`${g.term}: ${low(g.text) === g.text || /^[A-Z]{2,}|^At risk/.test(g.text) ? g.text : low(g.text)}`, [g.id]);
  }

  /* The rules, in order. The first one that fits every meaningful word in the question answers it. */
  const REC = "@ids late stuck due submitted approved rejected approve hold next changed history amount money open draft scheduled inreview deliverable tar tr travel chain rip rom po invoice my mine ontrack subs customer lead @head @month @tdl @place lead".split(" ");
  const FILTER = "@tdl @cust deliverable tar tr travel chain rip rom po invoice late soon due stuck open approved rejected submitted inreview draft scheduled unsent empty oldest @within @month @head @place @person @sub my hold lead approve money subs".split(" ");
  const MON = "@tdl @cat @doc funded ceiling negotiated exercised billed invoiced etc eac delta burn commitments remain money amount sel_base sel_oy1 sel_oy2 hold tdls code".split(" ");
  const has = (P, ...w) => w.some((x) => P.sig.has(x)), recs = (v, P) => P.ids.map((id) => M.get(v, id));
  const RULES = [
    [(v, P) => P.amount, ["@amount", "money", "amount", "hold", "@tdl"], (v, P) => { const hit = M.search(M.searchIndex(v), P.amount), l = hit.filter((h) => h.id && M.get(v, h.id) && (!P.tdls.length || h.id === P.tdls[0])).slice(0, 5), tot = hit.find((h) => !h.id); return l.length ? out(`${P.amount.toUpperCase()} shows up on ${join(l.map((h) => `${h.id} ${h.title}`))}.${tot ? ` It is also the figure for ${tot.title}, ${low(tot.sub)}.` : ""}`, l.map((h) => h.id)) : tot ? out(`${P.amount.toUpperCase()} is the figure for ${tot.title}, ${low(tot.sub)}.`, [/unmapped/i.test(tot.title) ? "DEF-unmapped" : /ceiling/i.test(tot.title) ? "DEF-ceiling" : /funded/i.test(tot.title) ? "DEF-funded" : "DEF-billed"]) : null; }],
    [(v, P) => !P.ids.length, null, define],
    [(v, P) => P.ids.length === 1, REC.concat("break", "funded", "unmapped", "mean", "billed", "ceiling", "code", "sel_base", "sel_oy1", "sel_oy2", "document", "ready", "empty", "workflow", "vendorid", "share", "reviewer", "backup", "carry", "changed"), (v, P) => {
      const r = recs(v, P)[0], kind = M.kindOf(r.id);
      if (M.TYPES[kind]) return aboutRecord(v, r, P);
      return { recon: aboutBreak, workflow: aboutWorkflow, code: aboutCode, document: aboutDoc, definition: (vv, d) => out(`${d.term}: ${d.text}`, [d.id]), subcontractor: (vv, x) => aboutSub(vv, x.id), vendor: (vv, x) => { const s = v.subs.find((y) => y.vendor === x.id); return out(`${x.id} is the Vendor ID for ${x.name}. ${s ? `It is matched to subcontractor ${s.name}.` : "No subcontractor is matched to it."}`, [x.id, s && s.id]); } }[kind](v, r, P);
    }],
    [(v, P) => P.ids.length > 1 && P.ids.length < 4 && recs(v, P).every((r) => M.TYPES[M.kindOf(r.id)]), ["@ids", "hold", "due", "late", "stuck"], (v, P) => out(recs(v, P).map((r) => statusText(v, r)).join(" "), P.ids)],
    [(v, P) => P.docs.length === 1, ["@doc", "document", "hold", "@tdl", "tar", "tr", "rip", "invoice", "deliverable", "changed"], (v, P) => aboutDoc(v, M.get(v, P.docs[0]))],
    [(v, P) => has(P, "changed", "history", "@since"), ["changed", "history", "@since", "@tdl", "@person", "my"], (v, P, o) => (has(P, "changed") ? changed(v, P, o.since) : null)],
    [(v, P) => has(P, "mine") || (has(P, "my") && has(P, "approve")) || (P.k.has("answer") && has(P, "answer")), ["mine", "my", "approve", "submit", "answer", "late", "next", "hold", "open", "stuck", ...Object.keys(M.TYPES), "travel", "rip", "@tdl"], mine],
    [(v, P) => has(P, "training"), ["training", "hold", "lead"], (v) => { const t = v.internal && v.s.training; return t && t.owner ? out(`${nm(v, t.owner)} has owned training since ${dateText(t.since)}.`, [t.owner]) : null; }],
    [(v, P) => has(P, "vendorid"), ["vendorid", "subs", "not", "@sub", "hold"], (v, P) => { if (!v.internal) return null; const l = M.subcontractors(v).filter((x) => !x.matched); if (P.subs.length) return aboutSub(v, P.subs[0]); if (!has(P, "not")) return null; return l.length ? out(`${cap(some(l.length, "subcontractor has", "subcontractors have"))} no Vendor ID: ${join(l.map((x) => x.name))}. ${cap(some(l.reduce((a, x) => a + x.chains.length, 0), "purchase uses", "purchases use"))} ${l.length === 1 ? "it" : "them"}.`, l.map((x) => x.id)) : out("Every subcontractor has a Vendor ID.", M.subcontractors(v).slice(0, 8).map((x) => x.id)); }],
    [(v, P) => P.subs.length === 1 && !typesOf(P).length || (P.subs.length === 1 && P.sig.size === 1), ["@sub", "subs", "share", "tdls", "hold"], (v, P) => aboutSub(v, P.subs[0])],
    [(v, P) => has(P, "subs", "share") && !P.subs.length, ["subs", "share", "@tdl", "tdls", "hold"], (v, P) => { const t = P.tdls[0], l = M.subcontractors(v).filter((x) => !t || x.tdls.includes(t)); if (!l.length) return null; return out(t ? `${cap(some(l.length, "subcontractor"))} ${l.length === 1 ? "works" : "work"} on ${tdlText(v, t)}: ${join(l.map((x) => { const w = x.shares.find((y) => y.tdl === t); return `${x.name}${w ? ` (${w.pct} percent workshare)` : ""}`; }))}.` : `There are ${some(l.length, "subcontractor")}: ${join(l.map((x) => x.name))}.`, [t, ...l.map((x) => x.id)]); }],
    [(v, P) => has(P, "unmapped"), ["unmapped", "money", "hold", "code", "billed", "amount", "break"], (v) => { const m = M.mappingCoverage(v); if (!m) return null; const sum = m.billed - m.mapped; return m.list.length ? out(`${cap(some(m.list.length, "billed line has", "billed lines have"))} no project code, worth ${money(sum)}. Everything else is mapped, which puts coverage at ${m.display} of the ${money(m.billed)} billed.`, [...m.list.map((u) => u.recon), "DEF-unmapped"]) : out("Every billed dollar has a project code, so nothing is unmapped.", ["DEF-unmapped"]); }],
    [(v, P) => has(P, "break", "carry"), ["break", "carry", "money", "@tdl", "open", "hold", "funded", "billed", "my", "oldest"], (v, P) => {
      if (!v.internal) return null;
      const kind = has(P, "carry") ? "carry" : has(P, "funded") ? "funding" : has(P, "billed") ? "unmapped" : null, all = v.recon.filter((b) => (!kind || b.kind === kind) && (!P.tdls.length || P.tdls.includes(b.tdl)) && (!has(P, "my") || b.owner === v.person.id)), open = all.filter((b) => b.status !== "Resolved");
      if (!open.length) return out(`No ${kind === "funding" ? "funding" : kind === "carry" ? "opening balance" : "money"} break is open${P.tdls.length ? ` for ${join(P.tdls)}` : ""}${has(P, "my") ? " under your name" : ""}.`, ["DEF-break", ...all.map((b) => b.id), ...P.tdls]);
      if (open.length === 1) return aboutBreak(v, open[0]);
      return out(`${cap(some(open.length, "money break is", "money breaks are"))} open: ${join(open.map((b) => `${b.id}, ${low(b.title)} (${money(Math.abs(M.breakValues(v.s, b).delta))}, owned by ${nm(v, b.owner)})`))}.`, [...open.map((b) => b.id), "DEF-break"]);
    }],
    [(v, P) => has(P, "empty", "nobackup") && !P.tdls.length && !(typesOf(P).length && P.k.has("howmany")), ["empty", "nobackup", "roles", "workflow", "hold", "not", ...Object.keys(M.TYPES), "rip", "approve", "who"], roles],
    [(v, P) => has(P, "backup"), ["backup", "roles", "approve", "hold", "workflow", ...Object.keys(M.TYPES), "rip"], (v, P) => { const t = typesOf(P)[0]; if (!v.internal) return null; if (!t) return roles(v, P); const w = M.workflowFor(v.s, t), l = w.steps.filter((s) => s.type === "internal"); return out(`On ${w.name}: ${join(l.map((s) => `${s.name} is backed up by ${s.backup ? nm(v, s.backup) : "nobody"}`))}.`, [w.id, ...l.map((s) => s.backup)]); }],
    [(v, P) => has(P, "ready"), ["ready", "workflow", "hold", "approve", ...Object.keys(M.TYPES), "rip", "travel", "tdls"], (v, P) => { if (!v.internal) return null; const t = typesOf(P); if (t.length) return aboutWorkflows(v, t.map((x) => M.workflowFor(v.s, x))); if (has(P, "workflow")) { const bad = v.workflows.filter((w) => !M.workflowReady(v.s, w)); return out(bad.length ? `${cap(word(v.workflows.length - bad.length))} of ${word(v.workflows.length)} workflows are ready. Not ready: ${join(bad.map((w) => w.name))}, because a required role is empty.` : `All ${word(v.workflows.length)} workflows are ready.`, (bad.length ? bad : v.workflows).map((w) => w.id)); } return readiness(v); }],
    [(v, P) => P.k.has("why") && has(P, "stuck", "late", "empty") && typesOf(P).join() === "tar" && v.internal, ["stuck", "tar", "travel", "approve", "empty", "late"], (v, P) => approvers(v, P)],
    [(v, P) => P.people.length === 1 && !typesOf(P).length && !has(P, "late", "soon", "due"), ["@person", "lead", "hold", "approve", "report", "tdls", "my", "open", "stuck", "people"], (v, P) => (has(P, "stuck") ? null : aboutPerson(v, P.people[0], P))],
    [(v, P) => has(P, "approve") && !P.people.length && !P.k.has("howmany"), ["approve", "@tdl", "@cust", "team_gov", "customer", "hold", ...Object.keys(M.TYPES), "travel", "rip", "workflow"], approvers],
    [(v, P) => P.k.has("howlong") && has(P, "chain", "rip", "rom", "po") && v.internal, ["chain", "rip", "rom", "po", "@tdl", "approve"], (v, P) => { const l = M.cycles(v, P.tdls[0]).filter((x) => x.n); return !l.length ? out(`No finished purchase has timing on record for ${P.tdls[0]}.`, [P.tdls[0], "DEF-rip"]) : out(`Across ${some(l[0].n, "finished purchase")}${P.tdls.length ? ` for ${P.tdls[0]}` : ""}, the median was ${join(l.map((x) => `${plural(x.median, "day")} from ${x.name}`))}.`, ["DEF-rom", "DEF-rip", "DEF-po", ...P.tdls]); }],
    [(v, P) => TERMS.some((x) => has(P, x)) || has(P, "money", "negotiated", "exercised", "remain") || bareMoney(P), MON, (v, P) => (P.tdls.length > 1 || has(P, "tdls") || P.docs.length ? null : moneyAnswer(v, P))],
    [(v, P) => P.cats.length === 1 && has(P, "@cat"), MON, moneyAnswer],
    [(v, P) => has(P, "lead") && !P.people.length && !typesOf(P).length, ["lead", "@tdl", "@cust", "tdls", "people", "hold"], (v, P) => { const l = v.tdls.filter((t) => (!P.tdls.length || P.tdls.includes(t.id)) && (!P.customers.length || P.customers.includes(t.customer))); if (P.tdls.length || P.customers.length || l.length === 1) return out(`${join(l.map((t, i) => `${i ? nm(v, t.lead) : cap(nm(v, t.lead))} leads ${tdlText(v, t.id)}`))}.`, l.flatMap((t) => [t.id, t.lead])); const who = [...new Set(l.map((t) => t.lead))]; return out(`${cap(some(who.length, "person leads", "people lead"))} the ${word(l.length)} TDLs: ${join(who.map((p) => `${nm(v, p)} (${l.filter((t) => t.lead === p).map((t) => t.id).join(", ")})`))}.`, who); }],
    [(v, P) => has(P, "customer") && !typesOf(P).length, ["customer", "@tdl", "@cust", "tdls", "hold"], (v, P) => { const l = v.tdls.filter((t) => (!P.tdls.length || P.tdls.includes(t.id)) && (!P.customers.length || P.customers.includes(t.customer))); if (P.tdls.length === 1) return out(`${tdlText(v, l[0].id)} is for ${v.customers.find((c) => c.id === l[0].customer).name}.`, [l[0].id]); return out(`There ${be(v.customers.length)} ${some(v.customers.length, "customer")} in this view: ${join(v.customers.map((c) => `${c.name} (${l.filter((t) => t.customer === c.id).map((t) => t.id).join(", ")})`))}.`, l.map((t) => t.id)); }],
    [(v, P) => P.customers.length === 1 && !typesOf(P).length && !has(P, "late", "soon", "due"), ["@cust", "tdls", "subs", "hold"], (v, P) => { const c = v.customers.find((x) => x.id === P.customers[0]), l = v.tdls.filter((t) => t.customer === c.id); return out(`${c.name} has ${some(l.length, "TDL")}: ${join(l.map((t) => tdlText(v, t.id)))}. ${nm(v, c.approver)} approves for them.`, [...l.map((t) => t.id), c.approver]); }],
    [(v, P) => P.tdls.length === 1 && has(P, "start", "end"), ["@tdl", "start", "end"], (v, P) => { const t = M.get(v, P.tdls[0]); return out(`${tdlText(v, t.id)} runs from ${dateText(t.start)} to ${dateText(t.end)}.`, [t.id]); }],
    [(v, P) => P.tdls.length && P.tdls.length < 4 && (has(P, "ontrack", "atrisk", "watch", "health") || (P.k.has("why") && P.sig.size === 1)), ["@tdl", "ontrack", "atrisk", "watch", "health", "not", "tdls", "lead"], (v, P) => { const l = P.tdls.map((id) => aboutTdl(v, id, has(P, "lead"))); return out(l.map((x) => (l.length > 1 ? x.text.split(". ").slice(0, 1).join() + "." : x.text)).join(" "), l.flatMap((x) => x.cites)); }],
    [(v, P) => P.tdls.length === 1 && P.sig.size === (has(P, "tdls") ? 2 : 1), ["@tdl", "tdls"], (v, P) => aboutTdl(v, P.tdls[0], true)],
    [(v, P) => !P.tdls.length && has(P, "ontrack", "atrisk", "watch", "health"), ["ontrack", "atrisk", "watch", "health", "tdls", "open", "my", "not"], (v, P) => {
      const want = has(P, "atrisk") ? "At risk" : has(P, "watch") ? "Watch" : has(P, "ontrack") && has(P, "tdls") ? "On track" : null;
      if (!want) return has(P, "not", "tdls") ? null : overall(v);
      const own = has(P, "my") ? v.tdls.filter((t) => t.lead === v.person.id) : v.tdls, l = own.filter((t) => (healthOf(v, t.id) === want) !== has(P, "not"));
      return out(l.length ? `${cap(some(l.length, "TDL"))} ${be(l.length)} ${has(P, "not") ? "not " : ""}${HEALTH[want]}: ${join(l.map((t) => tdlText(v, t.id)))}.` : `No TDL is ${has(P, "not") ? "off " : ""}${HEALTH[want]}.`, ["DEF-health", ...l.map((t) => t.id)]);
    }],
    [(v, P) => has(P, "invites") && v.internal, ["invites", "team_stake", "people", "open"], (v) => out(`${join(v.invites.map((i) => `${nm(v, i.person)} is invited to ${i.tdl} (${low(i.state)})`))}.`, v.invites.flatMap((i) => [i.person, i.tdl]))],
    [(v, P) => ["team_finance", "team_gov", "team_delivery", "team_stake", "team_program"].some((x) => has(P, x)), ["team_finance", "team_gov", "team_delivery", "team_stake", "team_program", "people", "hold"], (v, P) => { const t = { team_finance: "Finance", team_gov: "Government", team_delivery: "Delivery", team_stake: "Stakeholders", team_program: "Program office" }[[...P.sig].find((x) => x.startsWith("team_"))], l = v.people.filter((p) => p.team === t); return l.length ? out(`${cap(some(l.length, "person", "people"))} in this view ${l.length === 1 ? "is" : "are"} on ${t}: ${join(l.map((p) => p.name))}.`, l.map((p) => p.id)) : null; }],
    [(v, P) => has(P, "people") && P.sig.size === 1, ["people"], (v) => out(`${cap(word(v.people.length))} people are in this view: ${join([...new Set(v.people.map((p) => p.team))].map((t) => `${v.people.filter((p) => p.team === t).length} in ${t}`))}.`, v.people.slice(0, 8).map((p) => p.id))],
    [(v, P) => has(P, "tdls") && has(P, "late", "stuck") && typesOf(P).every((x) => x === (has(P, "late") ? "deliverable" : "chain")), ["tdls", "hold", "deliverable", "chain", "late", "stuck", "oldest", "my"], (v, P) => { const f = (t) => (has(P, "late") ? v.deliverables.filter((d) => d.tdl === t.id && M.isLate(v, d)) : v.chains.filter((c) => c.tdl === t.id && M.isStuck(v, c))).length, l = v.tdls.filter((t) => !has(P, "my") || t.lead === v.person.id).map((t) => [t, f(t)]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]), what = has(P, "late") ? "late deliverables" : "stuck purchases"; return l.length ? out(`${cap(some(l.length, "TDL has", "TDLs have"))} ${what}: ${join(l.map(([t, n]) => `${t.id} (${n})`))}.`, [has(P, "late") ? "DEF-late" : "DEF-stuck", ...l.map((x) => x[0].id)]) : out(`No TDL has ${what}.`, [has(P, "late") ? "DEF-late" : "DEF-stuck"]); }],
    [(v, P) => has(P, "tdls") && [...P.sig].every((x) => ["tdls", "my", "open"].includes(x)), ["tdls", "my", "open"], (v, P) => { const l = v.tdls.filter((t) => !has(P, "my") || t.lead === v.person.id); return l.length ? out(`${has(P, "my") ? `You lead ${some(l.length, "TDL")}` : `This view has ${some(l.length, "TDL")}`}${l.length > 4 ? ` for ${some(v.customers.length, "customer")}` : `: ${join(l.map((t) => tdlText(v, t.id)))}`}.`, l.map((t) => t.id)) : out("You do not lead a TDL.", [v.person.id]); }],
    [(v, P) => has(P, "document"), ["document", "@tdl", "tar", "tr", "rip", "invoice", "deliverable", "draft", "approve"], (v, P) => { const t = ` ${P.text} `, kind = ["Template", "Plan", "Minutes", "Notes", "Contract"].find((x) => t.includes(` ${x.toLowerCase()}`)), wf = kind === "Template" && typesOf(P)[0] && v.internal ? M.workflowFor(v.s, typesOf(P)[0]).id : null; if (typesOf(P).length && !wf) return null; const l = v.documents.filter((d) => (!P.tdls.length || P.tdls.includes(d.tdl)) && (!kind || d.type === kind) && (!wf || d.wf === wf) && (!has(P, "draft") || d.state === "Draft")); if (l.length === 1) return aboutDoc(v, l[0]); return l.length ? out(`${cap(some(l.length, "document"))} ${l.length === 1 ? "matches" : "match"}${P.tdls.length ? ` for ${join(P.tdls)}` : ""}${l.length > 8 ? ", and the first eight are cited" : `: ${join(l.map((d) => d.name))}`}.`, l.slice(0, 8).map((d) => d.id)) : null; }],
    [(v, P) => has(P, "asof", "live"), ["asof", "live", "code"], (v) => out(`Records are live as of ${dateText(v.asOf)}. ${v.internal ? `The contract file is a snapshot from ${dateText(v.program.contractFileAsOf)}, and the cost ledger is from ${dateText(v.program.ledgerAsOf)}.` : "Dollar figures come from snapshots, and each one shows its date."}`, ["DEF-snapshot"])],
    [(v, P) => !has(P, "not") && !(P.people.length > 1), FILTER, listAnswer],
  ];

  function suggest(v) {
    const t = v.tdls.map((x) => [x.id, v.deliverables.filter((d) => d.tdl === x.id && M.isLate(v, d)).length]).filter((x) => v.persona.id !== "lead" || M.get(v, x[0]).lead === v.person.id).sort((a, b) => b[1] - a[1])[0], late = t && t[1] ? `What is late for ${t[0]}?` : t ? `Is ${t[0]} on track?` : "What is late?", rec = v.deliverables.filter((d) => !M.isTerminal(d)).slice(-1)[0], ask = rec ? `What is the status of ${rec.id}?` : "";
    const all = { admin: ["What is waiting on me?", "Who approves TARs?", late, "Why is funded off?", "What is not ready?", "What changed?"], lead: ["What is waiting on me?", late, "What is stuck?", "Who approves TARs?", "What is due soon?", "What changed?"], finance: ["Why is funded off?", "How much is unmapped?", "What is waiting on me?", "Which subcontractors have no Vendor ID?", "What is stuck?", "What changed?"], gov: ["What is waiting on me?", late, "How much is funded?", "What is On-Time Rate?", "What changed?"], external: ["What is waiting on me?", t ? `Is ${t[0]} on track?` : "", late, t ? `Who leads ${t[0]}?` : "", ask, "What changed?"] }[v.persona.id] || [];
    return all.concat("What does late mean?").filter((q, i, l) => q && l.indexOf(q) === i && run(v, q, {}).known).slice(0, 6);
  }
  const unknown = (v, why) => ({ known: false, text: why || "The data in this view does not say, so there is no answer to give.", cites: [] });

  function run(v, question, opts) {
    const P = read(v, question);
    if (!P.text && !P.sig.size && !P.lost) return unknown(v, "Ask about a TDL, a person, a record, money, or what a word means.");
    if (P.lost) return unknown(v, "That ID is not in this view, so there is nothing to say about it.");
    if (P.text === "who am i") P.people = [v.person.id], P.sig.add("@person");
    if (!P.sig.size && !P.left.length) return unknown(v, "Ask about a TDL, a person, a record, money, or what a word means.");
    if (v.internal && has(P, "imports")) return unknown(v, "Import exceptions have no record to cite, so the helper leaves them alone. Admin lists each one under readiness.");
    const terms = new Set(M.glossary(v).flatMap((g) => [g.term, ...g.also]).flatMap((x) => flat(x).trim().split(" "))), left = P.left.filter((w) => !terms.has(w));
    if (left.length) return unknown(v, `The data in this view does not say. The helper could not place ${join(left.slice(0, 3).map((w) => `"${w}"`))}, and it does not guess.`);
    for (const [test, allowed, fn] of RULES) {
      if (!test(v, P) || (allowed && [...P.sig].some((x) => !allowed.includes(x)))) continue;
      const a = fn(v, P, opts || {});
      if (!a) continue;
      const cites = [...new Set(a.cites.filter(Boolean))].map((id) => [id, M.get(v, id)]).filter((x) => x[1]).map(([id, r]) => ({ id, label: M.kindOf(id) === "person" ? r.name : r.title || r.term || r.name, href: M.hrefOf(id) }));
      const text = a.text.replace(/\s+/g, " ").replace(/([.?!])\.+/g, (m, end) => end).trim();
      // No citation, no answer. The same goes for any ID this view cannot open.
      const stray = (text.match(/\b(?:TAR|TR|PC|DOC|INV|WF|T|D|V|S|U|R|P)-[\w-]*\d\w*\b/g) || []).some((id) => !M.get(v, id));
      return cites.length && !stray ? { known: true, text, cites } : unknown(v);
    }
    return unknown(v);
  }
  // { known, text, cites } always. tries is a short list of questions this view can answer, given when it does not know.
  function answer(v, question, opts) {
    const a = run(v, question, opts);
    return a.known ? a : { ...a, tries: suggest(v).slice(0, 3) };
  }

  if (typeof module !== "undefined") module.exports = { answer, suggest };
  const G = root.Ground;
  if (!G) return;
  const U = root.GroundUI, { esc } = U;
  G.answer = answer; G.suggest = suggest;
  // Safe text with IDs held together, so one never breaks across two lines.
  G.words = (t) => esc(t).replace(/\b[A-Z]{1,3}-\d[\w-]*/g, (id) => `<span class="nw">${id}</span>`);
  G.sinceLast = (ctx, api) => { const x = (api || G.api).store.get("seen", {})[ctx.v.persona.id]; return typeof x === "string" ? x : undefined; };
  const KIND = { tdl: "TDL", person: "Person", deliverable: "Deliverable", tar: "Travel request", tr: "Trip report", chain: "Purchase", invoice: "Invoice", recon: "Money break", code: "Project code", document: "Document", definition: "Definition", workflow: "Workflow", subcontractor: "Subcontractor", vendor: "Vendor" };
  const own = ["tdl", "person", "workflow"], askHref = (q) => `#/ask?q=${encodeURIComponent(q)}`;

  /* The page. The question is the headline, the answer is the page. */
  function cite(ctx, c) {
    const r = M.get(ctx.v, c.id), kind = M.kindOf(c.id), state = M.TYPES[kind] ? U.status(kind === "deliverable" && M.isLate(ctx.v, r) ? "Late" : kind === "chain" && M.isStuck(ctx.v, r) ? "Stuck" : r.state) : kind === "recon" ? U.status(r.status) : kind === "workflow" ? U.status(M.workflowReady(ctx.v.s, r) ? "Ready" : "Not ready") : "";
    return `<li data-key="${esc(c.id)}"><a href="${own.includes(kind) ? c.href : ctx.peek(c.id)}" data-cite="${esc(c.id)}"><b>${esc(c.label)}</b><span>${KIND[kind]}${kind === "definition" ? "" : `, ${esc(c.id)}`}</span></a>${state}</li>`;
  }
  G.screens.ask = (ctx) => {
    const q = String(ctx.q.q || "").trim().slice(0, 300), v = ctx.v, a = q ? answer(v, q, { since: G.sinceLast(ctx) }) : null, more = (a && !a.known ? a.tries : suggest(v)).filter((x) => flat(x) !== flat(q));
    const list = (l) => `<ul class="ask-more">${l.map((x) => `<li><a href="${askHref(x)}">${esc(x)}</a></li>`).join("")}</ul>`, show = a ? a.cites.slice(0, 6) : [], rest = a ? a.cites.slice(6) : [];
    const html = `<div class="ask">
      <h1 class="sr" tabindex="-1">Ask about the program</h1>
      <form data-act="ask" class="ask-f" role="search"><label class="sr" for="ask-q">Your question</label><input id="ask-q" name="q" type="text" maxlength="300" autocomplete="off" spellcheck="false" placeholder="Ask in plain words" value="${esc(q)}"><button class="btn primary">Ask</button></form>
      <p class="ask-note">Prototype helper over invented data. It follows rules, reads only what the ${esc(v.persona.label.toLowerCase())} view can see, and does not guess.</p>
      <div class="ask-cols${a ? "" : " ask-new"}"><section id="answer" aria-live="polite" aria-label="Answer">${a ? `<p class="ask-a${a.known ? "" : " ask-none"}">${G.words(a.text)}</p>${a.known ? `<h2>Where this comes from ${U.fresh("live", v.asOf)}</h2><ul class="cites">${show.map((c) => cite(ctx, c)).join("")}</ul>${rest.length ? `<details class="cites-more"><summary>Show ${plural(rest.length, "more source")}</summary><ul class="cites">${rest.map((c) => cite(ctx, c)).join("")}</ul></details>` : ""}` : ""}` : ""}</section>
      <aside><h2>${a && !a.known ? "It can answer these" : a ? "Ask something else" : "Worth asking right now"}</h2>${list(more)}</aside></div></div>`;
    return { title: q ? `Ask: ${q}` : "Ask", html };
  };
  G.submit("ask", (f, d, api) => { const q = String(d.q || "").trim(); api.setQ({ q, open: "" }); });

  /* A definition is a record like any other: the words, what it reads right now, and where to see it. */
  G.records.definition = (ctx, id) => {
    const v = ctx.v, g = M.get(v, id), m = M.metrics(v).find((x) => `DEF-${x.id}` === id), key = id.slice(4);
    const NOW = { late: ["What is late?", "#/work?scope=all&module=deliverable&flag=late"], soon: ["What is due soon?", "#/work?scope=all&module=deliverable&flag=soon"], stuck: ["What is stuck?", "#/work?scope=all&module=chain"], health: ["How are we doing?", "#/map"], break: ["What money breaks are open?", "#/money?at=recon"], unmapped: ["How much is unmapped?", "#/money?at=unmapped"], funded: ["How much is funded?", "#/money"], ceiling: ["What is the ceiling?", "#/money"], billed: ["How much is billed?", "#/money"], etc: ["How much ETC?", "#/money"], eac: ["How much EAC?", "#/money"], commitments: ["How much in commitments?", "#/money"], delta: ["How much delta?", "#/money"], burn: ["How much burn?", "#/money"], tar: ["How many TARs are open?", "#/work?scope=all&module=tar"], tr: ["How many trip reports are open?", "#/work?scope=all&module=tr"], tdl: ["How many TDLs?", "#/map"], cdrl: ["How many deliverables are open?", "#/work?scope=all&module=deliverable"], rom: ["How many ROMs?", "#/work?scope=all&module=chain"], rip: ["How many RIPs?", "#/work?scope=all&module=chain"], po: ["How many POs?", "#/work?scope=all&module=chain"], snapshot: ["How fresh is the data?", ""] }[key];
    const now = NOW && !(["ceiling"].includes(key) && v.persona.id === "external") ? listNow(v, key, NOW[0]) : null, screen = NOW && NOW[1] && v.nav.includes(NOW[1].slice(2).split("?")[0]) ? NOW[1] : "";
    const facts = m ? U.facts([["Counts", esc(m.numerator)], ["Out of", esc(m.denominator)], ["Period", esc(m.period)], ["Scope", esc(m.scope)], ["Source", esc(m.source)], ["Owner", esc(m.owner)], ["Target", esc(m.threshold)]]).replace('class="facts"', 'class="facts one"') : "";
    return { title: g.term, html: `<header class="rec-h"><h1 tabindex="-1">${esc(g.term)}</h1></header><p class="def-t">${esc(m ? m.definition : g.text)}</p>${g.also.filter((x) => x.toLowerCase() !== g.term.toLowerCase().replace(/-/g, " ")).length ? `<p class="quiet">Also called ${esc(join(g.also.filter((x) => x.toLowerCase() !== g.term.toLowerCase().replace(/-/g, " "))))}.</p>` : ""}${m ? `<section><h2>Right now ${U.fresh("live", v.asOf)}</h2><p class="def-n"><b>${esc(m.display)}</b> ${esc(m.status)}.</p>${facts}${m.drill ? `<p class="btns def-go"><a class="btn" href="${m.drill}">${esc(m.drillText)}</a></p>` : ""}</section>` : now ? `<section><h2>Right now ${U.fresh("live", v.asOf)}</h2><p>${G.words(now)}</p>${screen ? `<p class="btns def-go"><a class="btn" href="${screen}">See it on ${esc(M.TAB_TITLES[screen.slice(2).split("?")[0]])}</a></p>` : ""}</section>` : ""}` };
  };
  function listNow(v, key, q) {
    if (key === "ceiling" || TERMS.includes(key)) { const a = moneyAnswer(v, { k: new Set([key]), tdls: [], cats: [], customers: [], docs: [] }); return a && a.text; }
    const a = answer(v, q); return a.known ? a.text : null;
  }
})(typeof window !== "undefined" ? window : globalThis);
