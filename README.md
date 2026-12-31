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

- `SPEC.md`: demo objectives, scope, invariants, acceptance checks. The gate before any build.
- `NOTES.md`: decisions and why, what did not work, what is next.
- `index.html`: the prototype. Open it from any web server, no build step.
- `data/seed.js`: the one seed file every screen reads. Written by `scripts/make-seed.js`.
- `js/model.js`: the rules. Who sees what, how records move, how numbers are counted.
- `js/ui.js`, `js/screens-*.js`, `js/app.js`: tables, screens, routing. `css/app.css`: styles.
- `scripts/check.sh`: every check. Needs Node, plus the playwright package and Chrome for the browser part.
