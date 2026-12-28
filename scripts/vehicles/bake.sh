#!/bin/sh
# Bakes public/assets/vehicles: our own sculptures (cab.py, van.py, bus.py) and the free models made over by found.py, bike.py and sprayer.py, a
# Blender each. The free ones' originals are not committed: get them from the pages in ATTRIBUTION.md (.glb) into <raw>/ace,
# kiri, sigil, urban, lct, moto and sprayer. usage: bake.sh <raw>
set -e
here="$(cd "$(dirname "$0")" && pwd)"
export PYTHONDONTWRITEBYTECODE=1
export FOUND="$(cd "${1:?usage: bake.sh <raw folder>}" && pwd)"
export WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
run() { "$blender" -b --factory-startup --python-exit-code 1 -P "$here/bake.py" -- "$1" 2>&1 | grep -E '^##|Error|error|line [0-9]' || true; }
# One that failed leaves nothing in $WORK, and then the join fails.
for v in cab van bus; do run $v & done
wait
for v in car saloon suv estate patrol truck moto sprayer; do run $v & done
wait
"$blender" -b --factory-startup --python-exit-code 1 -P "$here/bake.py" -- join
