// The Today canvas as plain data: which modules, in what order, how wide, and hidden or not.
// No screen code here, so the checks test the same rules the page uses.
(function (root) {
  "use strict";
  const M = typeof module !== "undefined" && typeof require !== "undefined" ? require("./orient.js") : root.GroundModel;

  const SIZES = [4, 6, 8, 12];
  // [id, width, hidden]. Each persona starts with the question they open the tool to answer.
  const START = {
    admin: [["needs", 8], ["changed", 4], ["metrics", 12], ["map", 6], ["money", 6], ["work", 8], ["announcements", 4]],
    lead: [["needs", 8], ["changed", 4], ["work", 6], ["map", 6], ["metrics", 12], ["money", 8], ["announcements", 4]],
    finance: [["money", 12], ["needs", 8], ["changed", 4], ["metrics", 12], ["work", 6], ["map", 6], ["announcements", 12, true]],
    gov: [["needs", 6], ["changed", 6], ["map", 8], ["work", 4], ["money", 12], ["metrics", 12], ["announcements", 12, true]],
    external: [["needs", 8], ["changed", 4], ["map", 12], ["work", 12, true], ["metrics", 12, true], ["announcements", 12, true]],
  };
  const item = (id, size, hidden) => ({ id, size, hidden: hidden === true });
  const copy = (l) => l.map((x) => item(x.id, x.size, x.hidden));

  const defaults = (persona) => (START[persona] || START.admin).map(([id, size, hidden]) => item(id, size, hidden));

  // Whatever was saved, give back a layout that works: every module once, every width allowed.
  function normal(persona, saved) {
    const base = defaults(persona), out = [];
    (Array.isArray(saved) ? saved : []).forEach((x) => {
      const b = x && typeof x === "object" && base.find((y) => y.id === x.id);
      if (b && !out.some((y) => y.id === b.id)) out.push(item(b.id, SIZES.includes(x.size) ? x.size : b.size, "hidden" in x ? x.hidden : b.hidden));
    });
    // A module the saved layout does not know goes back beside its usual neighbor.
    base.forEach((b, i) => {
      if (out.some((y) => y.id === b.id)) return;
      const before = i ? out.findIndex((y) => y.id === base[i - 1].id) : -1;
      out.splice(before + 1, 0, b);
    });
    return out;
  }

  const patch = (l, id, change) => copy(l).map((x) => (x.id === id ? { ...x, ...change } : x));
  const hide = (l, id) => patch(l, id, { hidden: true });
  const show = (l, id) => patch(l, id, { hidden: false });
  const size = (l, id, n) => (SIZES.includes(n) ? patch(l, id, { size: n }) : copy(l));
  function move(l, id, index) {
    const all = copy(l), it = all.find((x) => x.id === id);
    if (!it || !Number.isFinite(index)) return all;
    const rest = all.filter((x) => x !== it);
    rest.splice(Math.max(0, Math.min(rest.length, Math.trunc(index))), 0, it);
    return rest;
  }
  // One place earlier or later among the modules on screen. Hidden ones do not use up a step.
  function step(l, id, by) {
    const seen = l.filter((x) => !x.hidden), at = seen.findIndex((x) => x.id === id), next = seen[at + by];
    if (at < 0 || !next) return copy(l);
    return move(l, id, l.indexOf(next));
  }

  // Dropped beside something, a module takes the room that is left there, so a drag does not leave a hole.
  function fit(l, id) {
    let used = 0;
    for (const x of l.filter((y) => !y.hidden)) {
      const left = (12 - used) % 12;
      if (x.id === id) return left && x.size > left && SIZES.includes(left) ? size(l, id, left) : copy(l);
      used = used + x.size > 12 ? x.size : (used + x.size) % 12;
    }
    return copy(l);
  }

  // Every exception a person can still reach from Today. The hero is always there, so its records always count.
  const REACH = {
    needs: (v) => M.queue(v, { scope: "mine" }).filter((w) => w.cls !== "later").map((w) => w.key),
    money: (v) => v.recon.filter((b) => b.status !== "Resolved").map((b) => b.id),
    map: (v) => v.tdls.flatMap((t) => M.tdlSentence(v, t.id).parts.flatMap((p) => p.keys)),
  };
  function surfaced(v, layout) {
    const s = M.sentence(v), keys = [...s.all, ...s.others].flatMap((p) => p.keys);
    (layout || []).forEach((x) => { if (!x.hidden && REACH[x.id]) keys.push(...REACH[x.id](v)); });
    return [...new Set(keys)];
  }

  const api = { SIZES, defaults, normal, hide, show, move, step, size, fit, surfaced };
  root.GroundCanvas = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
