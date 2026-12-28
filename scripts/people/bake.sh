#!/bin/sh
# Bakes public/assets/people from the originals in the folder given (`fetch.sh`), with six Blenders at once. About a minute and a half.
set -e
export RAW="${1:?usage: bake.sh <folder> [people|clips]}"
what="${2:-all}"
here="$(cd "$(dirname "$0")" && pwd)"
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
run() { "$blender" -b --factory-startup --python-exit-code 1 -P "$here/bake.py" -- "$1" 2>&1 | grep -E '^##|Error|error|line [0-9]' || true; }
if [ "$what" != clips ]; then for i in 0 1 2 3 4 5; do PART=$i/6 run people & done; fi
if [ "$what" != people ]; then run clips & fi
wait
run join
