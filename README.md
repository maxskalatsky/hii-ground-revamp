# HII Ground Revamp

Front-end revamp prototype of the HII Ground program portal, rebuilt around user questions instead of system taxonomy.

Invented data only. No real program data, no real people, no real task orders anywhere in this repo. Structure and module names mirror the real tool so the usability comparison is honest; every record shown is made up.

## What this is

- A working prototype that proves the same workflow core can be presented with better usability: fewer nav sections, defined metrics, exceptions first, search throughout.
- Built by Claude (Archi) from a spec, checked by Sarah against written acceptance checks, merged by Max.

## What this is not

- Not a production replacement. Production needs the data model, Costpoint rules, workflow states, roles and permissions, migration, and security approval. None of that lives here.
- Not connected to any real system. Nothing here reads or writes real data.

## Layout

- `SPEC-V2.md`, `SPEC.md`: goals, scope, invariants, acceptance checks. V1 invariants still apply.
- `NOTES.md`: decisions and why, trades, storage keys, what is invented.
- `docs/CONTRACTS-V2.md`: routes, components, and design rules every surface follows.
- `index.html`: the prototype. Open it from any web server, no build step.
- `data/seed.js`: the one seed file every screen reads. Written by `scripts/make-seed.js`.
- `js/model.js`: who sees what, how records move, how numbers are counted. `js/orient.js`: the sentence, the queue, what changed, and the map.
- `js/app.js`, `js/ground.js`, `js/ui.js`: the shell and shared parts. `js/screens-*.js`, `js/canvas.js`, `js/helper.js`, `js/palette.js`: the surfaces.
- `scripts/check.sh`: every check. Needs Node, plus the playwright package and Chrome for the browser part.
