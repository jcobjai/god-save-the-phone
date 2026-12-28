#!/bin/bash
# MIDI -> 48 kHz WAV with FluidSynth and an MIT-licensed soundfont (npm run audio:render, after audio:compose).
# Cues with an exact length have their reverb tail folded back over the start, so they loop without a click.
set -euo pipefail
cd "$(dirname "$0")/../.."
SF=audio-src/soundfont/MuseScore_General.sf3
command -v fluidsynth >/dev/null || { echo "FluidSynth is missing. Install it with:  brew install fluid-synth"; exit 1; }
[ -f "$SF" ] || { echo "Soundfont missing: $SF (MuseScore_General.sf3, MIT, https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/)"; exit 1; }
mkdir -p audio-src/wav
for m in audio-src/midi/*.mid; do
  n=$(basename "$m" .mid)
  fluidsynth -ni -q -g 0.6 -r 48000 -R 1 -C 0 -o synth.reverb.room-size=0.7 -O s24 -T wav -F "audio-src/wav/$n.wav" "$SF" "$m" >/dev/null 2>&1
done
while read -r n secs; do
  [ -n "$n" ] || continue
  w=audio-src/wav/$n.wav
  ffmpeg -v error -y -i "$w" -filter_complex "[0:a]atrim=0:$secs,apad=whole_dur=$secs[a];[0:a]atrim=$secs,asetpts=PTS-STARTPTS,apad=whole_dur=$secs[b];[a][b]amix=inputs=2:normalize=0:duration=first,atrim=0:$secs" -c:a pcm_s24le "$w.tmp.wav"
  mv "$w.tmp.wav" "$w"
done < audio-src/midi/exact.txt
ls audio-src/wav | wc -l | xargs echo "render: files"
