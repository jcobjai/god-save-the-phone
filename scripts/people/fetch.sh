#!/bin/sh
# The originals behind public/assets/people (Microsoft Rocketbox, MIT), into the folder given. Not committed.
set -e
raw="${1:?usage: fetch.sh <folder>}"
here="$(cd "$(dirname "$0")" && pwd)"
api='https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/master?recursive=1'
mkdir -p "$raw"
curl -sfL "$api" | python3 -c '
import json, sys
cast = json.load(open(sys.argv[1]))
who = {p["from"] for p in cast["people"]}
clips = {c["from"] + ".max.fbx" for c in cast["clips"].values()}
for x in json.load(sys.stdin)["tree"]:
    p = x["path"].split("/"); n = p[-1]
    if p[:2] == ["Assets", "Avatars"] and len(p) > 4 and p[3] in who and (n == p[3] + ".fbx" or n.endswith(("body_color.tga", "head_color.tga", "opacity_color.tga", "body_normal.tga", "head_normal.tga"))) or p[:2] == ["Assets", "Animations"] and n in clips:
        print(x["path"])
' "$here/cast.json" | (cd "$raw" && xargs -P 8 -I{} curl -sfL --create-dirs -o {} "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/{}")
