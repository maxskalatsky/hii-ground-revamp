#!/usr/bin/env bash
# Runs every check for this repo. Green means exit code 0. Anything not checked prints as UNTESTED.
# Optional: AUDIT_DENYLIST=/path/to/list.txt, one real name, code, or figure per line. Keep that file out of the repo.
cd "$(dirname "$0")/.." || exit 1
fail=0
section() { printf '\n%s\n' "$1"; }
build="index.html css js data scripts docs/CONTRACTS-V2.md"

section "Seed"
tmp=$(mktemp)
node scripts/make-seed.js "$tmp" && cmp -s "$tmp" data/seed.js && echo "pass  Seed file is what make-seed.js produces, byte for byte" || { echo "FAIL  data/seed.js does not match scripts/make-seed.js"; fail=1; }
rm -f "$tmp"

section "Copy and boundaries"
dash=$(git ls-files -co --exclude-standard | grep -vE '\.(png|jpg|woff2)$' | node -e '
  const fs = require("fs");
  fs.readFileSync(0, "utf8").split("\n").filter(Boolean).forEach((f) => fs.readFileSync(f, "utf8").split("\n").forEach((l, i) => { if (/[\u2012-\u2015]|&[mn]dash;/.test(l)) console.log(`      ${f}:${i + 1}`); }));')
[ -z "$dash" ] && echo "pass  No em or en dashes in any file" || { echo "FAIL  Long dashes found"; echo "$dash"; fail=1; }
if grep -rnE '(src|href)="https?:|@import|fetch\(|XMLHttpRequest|WebSocket' index.html css js; then echo "FAIL  The page reaches outside itself"; fail=1; else echo "pass  No outside links, fonts, libraries, or network calls"; fi

section "Invented data audit"
if [ -n "$AUDIT_DENYLIST" ] && [ -s "$AUDIT_DENYLIST" ]; then
  hits=$(grep -rniwFf "$AUDIT_DENYLIST" $build | cut -c1-120)
  if [ -n "$hits" ]; then echo "FAIL  Listed terms found in the build"; echo "$hits"; fail=1; else echo "pass  None of $(grep -c . "$AUDIT_DENYLIST") listed terms appear in the build"; fi
else
  echo "UNTESTED  No denylist given. Set AUDIT_DENYLIST to the list of real terms from the capture notes."
fi

section "V1 invariants, file unchanged since V1"
node scripts/check-invariants.js || fail=1

section "V2 invariants"
node scripts/check-v2.js || fail=1

section "Browser"
node scripts/pilot.js; code=$?
[ $code -eq 0 ] || fail=1

section "Result"
[ $fail -eq 0 ] && echo "GREEN" || echo "RED"
exit $fail
