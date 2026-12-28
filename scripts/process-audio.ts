/**
 * Turns generated recordings into game files: trims, sets levels, finds a clean loop, and writes Opus in WebM (gapless) plus MP3.
 *
 *   npx tsx scripts/process-audio.ts <folder of raw recordings>
 *
 * Needs ffmpeg. What each file is for is AUDIO_FILES in src/audio/files.ts. Raw recordings are not kept in the repository.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AUDIO_FILES } from '../src/audio/files';

const RATE = 44100;
const OUT = 'public/assets/audio';
const raw = process.argv[2];
if (!raw) throw new Error('usage: process-audio <raw folder>');
mkdirSync(OUT, { recursive: true });

function decode(file: string, channels: number, filter = 'anull'): Float32Array {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-af', filter, '-ac', String(channels), '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}
const rms = (a: Float32Array, from = 0, to = a.length): number => {
  let s = 0;
  for (let i = from; i < to; i++) s += a[i]! ** 2;
  return Math.sqrt(s / Math.max(1, to - from));
};
const db = (v: number): number => 20 * Math.log10(Math.max(v, 1e-9));

/** Frames to start and end a loop at: the end is where the sound is most like it was at the start. */
function findLoop(a: Float32Array, ch: number, music: boolean, share: number): { start: number; end: number; match: number } {
  const n = a.length / ch;
  const hop = music ? 441 : 110;
  const frames = Math.floor(n / hop);
  // Loudness contour and its rises: enough to line beats up.
  const env = new Float32Array(frames);
  for (let f = 0; f < frames; f++) env[f] = Math.log(1e-4 + rms(a, f * hop * ch, (f + 1) * hop * ch));
  const on = new Float32Array(frames);
  for (let f = 1; f < frames; f++) on[f] = Math.max(0, env[f]! - env[f - 1]!);
  // Past any silence at the front.
  let quiet = 0;
  const loud = Math.max(...env);
  while (quiet < frames && env[quiet]! < loud - 2.5) quiet++;
  const start = quiet + Math.round(((music ? 0.5 : 0.35) * RATE) / hop);
  const win = Math.round(((music ? 8 : 0.5) * RATE) / hop);
  const corr = (p: number, q: number): number => {
    let xy = 0, xx = 0, yy = 0, d = 0;
    for (let i = 0; i < win; i++) {
      const x = on[p + i] ?? 0;
      const y = on[q + i] ?? 0;
      xy += x * y;
      xx += x * x;
      yy += y * y;
      d += Math.abs((env[p + i] ?? 0) - (env[q + i] ?? 0));
    }
    return xy / Math.sqrt(xx * yy + 1e-12) - (d / win) * 0.15;
  };
  let best = { end: frames - win, match: -Infinity };
  for (let e = Math.floor(frames * share); e < frames - win; e++) {
    const m = corr(start, e);
    if (m > best.match) best = { end: e, match: m };
  }
  // Refine to the sample.
  let end = best.end * hop;
  const s0 = start * hop;
  const len = Math.round(0.12 * RATE);
  let top = -Infinity;
  for (let o = -hop; o <= hop; o++) {
    const e = best.end * hop + o;
    let xy = 0;
    for (let i = 0; i < len; i += 2) xy += (a[(s0 + i) * ch] ?? 0) * (a[(e + i) * ch] ?? 0);
    if (xy > top) {
      top = xy;
      end = e;
    }
  }
  return { start: s0, end, match: best.match };
}

for (const [name, spec] of Object.entries(AUDIO_FILES)) {
  const src = ['wav', 'mp3'].map((x) => join(raw, `${name}.${x}`)).find((f) => existsSync(f));
  if (!src) {
    // Only what is in the folder: the rest stays as it was.
    continue;
  }
  const music = spec.kind === 'music';
  const ch = music || spec.kind === 'ambience' || spec.kind === 'sting' ? 2 : 1;
  // The Patrol speaks through a small tired speaker.
  let a = decode(src, ch, spec.radio ? 'highpass=f=420,lowpass=f=3000,volume=8dB,acrusher=bits=9:mix=0.35,alimiter=limit=0.6' : 'anull');
  let note = '';
  if (spec.kind === 'voice') {
    // Trim the ends and close up long pauses, or a joke waits for its own punchline.
    const peak = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const hop = Math.round(0.01 * RATE);
    const voiced: boolean[] = [];
    for (let f = 0; f * hop < a.length; f++) voiced.push(rms(a, f * hop, Math.min(a.length, (f + 1) * hop)) > peak * 0.022);
    const first = voiced.indexOf(true);
    const last = voiced.lastIndexOf(true);
    const keep: number[] = [];
    let quiet = 0;
    for (let f = Math.max(0, first - 4); f <= Math.min(voiced.length - 1, last + 10); f++) {
      quiet = voiced[f] ? 0 : quiet + 1;
      if (quiet <= 34) keep.push(f);
    }
    const out = new Float32Array(keep.length * hop);
    keep.forEach((f, i) => out.set(a.subarray(f * hop, Math.min(a.length, (f + 1) * hop)), i * hop));
    a = out;
    note = `${((last - first) / 100).toFixed(1)} s raw`;
  } else if (spec.kind === 'shot') {
    // From the first real sound to where it has died away.
    if (spec.at !== undefined) a = a.slice(Math.round(spec.at * RATE), Math.round((spec.at + (spec.max ?? 2)) * RATE));
    const peak = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    let from = 0;
    while (from < a.length && Math.abs(a[from]!) < peak * 0.3) from++;
    // Back to the quiet before that attack.
    const back = Math.round(0.08 * RATE);
    for (let k = 0; k < back && from > 0 && Math.abs(a[from]!) > peak * 0.03; k++) from--;
    let to = a.length;
    while (to > from && Math.abs(a[to - 1]!) < peak * 0.02) to--;
    a = a.slice(Math.max(0, from - 60), Math.min(a.length, to + 400, from + Math.round((spec.max ?? 2) * RATE)));
    const fade = Math.min(1500, a.length >> 2);
    for (let i = 0; i < fade; i++) a[a.length - 1 - i]! *= i / fade;
    note = `raw peak ${db(peak).toFixed(1)} dB`;
  } else if (spec.kind === 'sting') {
    // Rendered from notes: off with the silence at the front, let it ring, fade what is cut.
    const peak = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    let from = 0;
    while (from < a.length && Math.abs(a[from]!) < peak * 0.02) from++;
    from -= from % ch;
    a = a.slice(from, Math.min(a.length, from + Math.round((spec.max ?? 4) * RATE) * ch));
    const fade = Math.round(0.35 * RATE) * ch;
    for (let i = 0; i < fade; i++) a[a.length - 1 - i]! *= i / fade;
    note = 'from notes';
  } else if (spec.exact) {
    note = 'whole bars, as rendered';
  } else if (spec.whole) {
    // Silence off both ends, a breath before it starts again.
    const peak = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    let from = 0;
    while (from < a.length && Math.abs(a[from]!) < peak * 0.02) from++;
    let to = a.length;
    while (to > from && Math.abs(a[to - 1]!) < peak * 0.01) to--;
    from -= from % ch;
    to -= to % ch;
    const body = a.slice(from, to);
    a = new Float32Array(body.length + Math.round(0.6 * RATE) * ch);
    a.set(body);
    note = 'played through';
  } else {
    const l = findLoop(a, ch, music, spec.loopFrom ?? (music ? 0.55 : 0.5));
    const x = Math.round((music ? 0.03 : 0.22) * RATE);
    const fade = Math.min(x, l.start);
    const n = l.end - l.start;
    const out = new Float32Array(n * ch);
    for (let i = 0; i < n; i++) {
      const left = n - i;
      for (let c = 0; c < ch; c++) {
        let v = a[(l.start + i) * ch + c]!;
        if (left <= fade) {
          // Ride out of the end and into what came just before the start.
          const k = 1 - left / fade;
          v = v * Math.cos((k * Math.PI) / 2) + a[(l.start - left) * ch + c]! * Math.sin((k * Math.PI) / 2);
        }
        out[i * ch + c] = v;
      }
    }
    a = out;
    note = `loop ${(l.start / RATE).toFixed(2)}-${(l.end / RATE).toFixed(2)} s, match ${l.match.toFixed(2)}, seam step ${db(Math.abs(a[0]! - a[a.length - ch]!)).toFixed(0)} dB`;
  }
  const level = rms(a);
  const peak = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  // Crashes are matched by their loudest moment, not their highest sample, or a tinkle drowns a thump.
  let punch = 0;
  for (let i = 0; i + 2205 < a.length; i += 1102) punch = Math.max(punch, rms(a, i, i + 2205));
  const gain = name.startsWith('x_') ? Math.min(10 ** ((name.includes('heavy') ? -11 : -15) / 20) / punch, 2.2 / peak) : spec.kind === 'voice' ? 10 ** ((spec.rms ?? -18) / 20) / level : spec.kind === 'shot' ? 0.84 / peak : spec.kind === 'sting' ? Math.min(10 ** ((spec.rms ?? -19) / 20) / level, 0.89 / peak) : Math.min(10 ** ((spec.rms ?? -20) / 20) / level, 0.95 / peak * 1.6);
  for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i]! * gain * 0.98);
  const tmp = join(OUT, `${name}.f32`);
  writeFileSync(tmp, Buffer.from(a.buffer, a.byteOffset, a.byteLength));
  const input = ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', String(ch), '-i', tmp, '-map_metadata', '-1'];
  execFileSync('ffmpeg', [...input, '-c:a', 'libopus', '-b:a', music ? '88k' : '56k', join(OUT, `${name}.webm`)]);
  execFileSync('ffmpeg', [...input, '-c:a', 'libmp3lame', '-b:a', music ? '112k' : '80k', join(OUT, `${name}.mp3`)]);
  rmSync(tmp);
  console.log(`${name}: ${(a.length / ch / RATE).toFixed(2)} s, ${db(rms(a)).toFixed(1)} dB rms, gain ${db(gain).toFixed(1)} dB; ${note}`);
}
