// The plug board. Surfaces, records, commands, and events register here before app.js starts.
(function (root) {
  "use strict";
  const hooks = { on: {}, submit: {}, change: {}, after: [], keys: [], commands: [] };
  const once = (table, kind) => (name, fn) => { if (table[name]) throw new Error(`${kind} "${name}" is already taken`); table[name] = fn; };
  root.Ground = {
    hooks, screens: {}, records: {}, api: null,
    on: once(hooks.on, "Click action"), submit: once(hooks.submit, "Form action"), change: once(hooks.change, "Change action"),
    after: (fn) => hooks.after.push(fn), keys: (fn) => hooks.keys.push(fn), command: (fn) => hooks.commands.push(fn),
  };
})(typeof window !== "undefined" ? window : globalThis);
