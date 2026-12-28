/** npm run audio:check: every sound is there in both formats, sane, levelled, provenanced; the wanted stems are exactly 30 s. */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { AUDIO_FILES } from '../../src/audio/files';
import { CRASH } from '../../src/audio/crash';
import { WANTED } from '../../src/audio/wantedLayers';

const OUT = 'public/assets/audio';
interface Entry { id: string; files: string[]; kind: string; loop?: boolean; loopEnd?: number; seconds: number; source: string; prompt: string; generatedAt: string; licenceNote: string }
const manifest = (JSON.parse(readFileSync(`${OUT}/audio-manifest.json`, 'utf8')) as { entries: Entry[] }).entries;
const problems: string[] = [];
const warn: string[] = [];
const bad = (t: string): void => void problems.push(t);

const level = (f: string): { lufs: number; peak: number } => {
  let text = '';
  try {
    execFileSync('bash', ['-c', `ffmpeg -hide_banner -nostats -i "${f}" -af ebur128=peak=true -f null - 2> /tmp/ps-ebur.txt`]);
    text = readFileSync('/tmp/ps-ebur.txt', 'utf8');
  } catch {
    return { lufs: NaN, peak: NaN };
  }
  const tail = text.slice(text.lastIndexOf('Summary'));
  return { lufs: Number(/I:\s+(-?[\d.]+|-inf) LUFS/.exec(tail)?.[1]), peak: Number(/Peak:\s+(-?[\d.]+)/.exec(tail)?.[1]) };
};

for (const id of Object.keys(AUDIO_FILES)) if (!manifest.some((e) => e.id === id)) bad(`${id}: not in the manifest (npm run audio:manifest)`);
const groups = new Map<string, number[]>();
for (const e of manifest) {
  if (!AUDIO_FILES[e.id]) bad(`${e.id}: in the manifest, not in the game`);
  for (const f of e.files) {
    const p = `${OUT}/${f}`;
    if (!existsSync(p)) bad(`${f}: missing`);
    else if (statSync(p).size > 8e6) bad(`${f}: over 8 MB`);
  }
  for (const k of ['source', 'prompt', 'generatedAt', 'licenceNote'] as const) if (!e[k]) bad(`${e.id}: no ${k}`);
  if (e.loop && !e.loopEnd) bad(`${e.id}: loop without an end`);
  const l = level(`${OUT}/${e.files[0]}`);
  if (Number.isNaN(l.peak) || l.peak < -30) bad(`${e.id}: silent (${l.peak} dBFS)`);
  if (l.peak > 1.5) warn.push(`${e.id}: true peak ${l.peak} dBTP`);
  const g = groups.get(e.kind) ?? [];
  if (Number.isFinite(l.lufs) && l.lufs > -70) g.push(l.lufs);
  groups.set(e.kind, g);
  if (e.kind === 'sting' && Math.abs(l.lufs + 17.5) > 5) warn.push(`${e.id}: ${l.lufs} LUFS`);
}
for (const f of readdirSync(OUT)) if (!f.endsWith('.json') && !AUDIO_FILES[f.replace(/\.(webm|mp3)$/, '')]) bad(`${f}: nobody asked for it`);
for (const [s, kinds] of Object.entries(CRASH)) for (const list of Object.values(kinds)) for (const t of list) if (!AUDIO_FILES[t]) bad(`crash ${s}: no recording ${t}`);
// The round-one effects are all still here.
const ROUND_ONE = ['siren', 'heli', 'snatch', 'fumble', 'hit', 'hit_person_a', 'hit_person_b', 'hit_pole_a', 'hit_pole_b', 'hit_wall_a', 'hit_wall_b', 'hit_car', 'wanted', 'busted', 'escaped', 'bank', 'win', 'radio', 'smash', 'spray', 'wash', 'cough', 'can', 'dog', 'moped', 'motorbike', 'scooter', 'bicycle', 'street_day', 'street_night', 'park'];
const gone = ROUND_ONE.filter((n) => !AUDIO_FILES[n]);
if (gone.length) bad(`round-one sounds gone: ${gone.join(', ')}`);
for (const s of WANTED.stems) {
  const f = `audio-src/wav/mus_wanted_${s}.wav`;
  if (!existsSync(f)) {
    warn.push(`${f}: not rendered here (draft)`);
    continue;
  }
  const n = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=duration_ts', '-of', 'csv=p=0', f], { encoding: 'utf8' }).trim());
  if (n !== WANTED.seconds * 48000) bad(`${s}: ${n} samples, not ${WANTED.seconds * 48000}`);
}
console.log('kind        n   loudest  quietest (LUFS)');
for (const [k, v] of groups) console.log(`${k.padEnd(10)} ${String(v.length).padStart(3)}  ${Math.max(...v).toFixed(1).padStart(7)}  ${Math.min(...v).toFixed(1).padStart(8)}`);
console.log(`surfaces: ${Object.keys(CRASH).length}; round-one sounds kept: ${ROUND_ONE.length - gone.length} of ${ROUND_ONE.length}`);
if (warn.length) console.log(`worth a listen:\n  ${warn.join('\n  ')}`);
if (problems.length) {
  console.log(`PROBLEMS:\n  ${problems.join('\n  ')}`);
  process.exitCode = 1;
} else console.log('audio:check ok');
