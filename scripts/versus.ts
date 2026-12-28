/**
 * VERSUS: matches between computer riders on the real map, nothing drawn, to see how they come out.
 * `npm run versus -- [--matches 8] [--rivals 3] [--ride bicycle] [--as beginner|experienced|leo] [--jobs 4] [--trace]`
 */
import { spawn } from 'node:child_process';
import { type VehicleId, HABITS, VERSUS } from '../src/config';
import type { GameEvent } from '../src/sim/events';
import { Arena, DT, PEOPLE } from './lib/arena';

const arg = (name: string, or: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? or : (process.argv[i + 1] ?? or);
};
const matches = Number(arg('matches', '8'));
const rivals = Number(arg('rivals', '3'));
const ride = arg('ride', 'bicycle') as VehicleId;
const as = arg('as', 'experienced');
const jobs = Number(arg('jobs', '4'));
const from = Number(arg('from', '-1'));
const trace = process.argv.includes('--trace');

interface Row { name: string; phones: number; out: string | null; outAt: number; place: number; peak: number; stars: number; stuck: number; still: number; km: number; tally: Record<string, number>; worth: number }
interface Report { seed: number; area: string; met: number; seconds: number; took: number; rows: Row[]; cash: number; bonus: number }

async function play(): Promise<void> {
  const arena = await Arena.open();
  const { match } = arena;
  for (let k = 0; k < matches; k++) {
    const seed = from + k;
    const t0 = performance.now();
    // Who starts in which corner goes round by the match, not by the job.
    (match as unknown as { played: number }).played = seed;
    arena.begin(rivals, PEOPLE[as] ?? HABITS.find((h) => h.id === as)!, ride, seed + 1);
    const stats = match.entrants.map(() => ({ peak: 0, stuck: 0, still: 0, longest: 0, m: 0, worth: 0, outAt: -1, x: 0, z: 0 }));
    const tally = match.entrants.map(() => ({}) as Record<string, number>);
    match.entrants.forEach((e, i) => {
      const say = Object.getPrototypeOf(e.rules).emit as (ev: GameEvent) => void;
      e.rules.emit = (ev) => {
        const k = ev.type === 'knocked_off' ? `off:${ev.cause}` : ev.type === 'hurt' ? `hurt:${ev.cause}` : ev.type === 'ram_landed' || ev.type === 'rammed' ? `${ev.type}:${ev.what ?? ev.how}` : ev.type === 'fell' || ev.type === 'item_used' || ev.type === 'robbed' || ev.type === 'ram_missed' || ev.type === 'snatch' ? ev.type : '';
        if (k) tally[i]![k] = (tally[i]![k] ?? 0) + 1;
        say.call(e.rules, ev);
      };
    });
    match.entrants.forEach((e, i) => {
      // How many goes it has at another rider, and how it meant each.
      const b = e.brain as unknown as { way: string; goFor(r: number): void };
      const go = Object.getPrototypeOf(b).goFor as (r: number) => void;
      b.goFor = (r) => { go.call(b, r); tally[i]![`go:${b.way}`] = (tally[i]![`go:${b.way}`] ?? 0) + 1; };
    });
    const rescue = match.rescue.bind(match);
    match.rescue = (e, s) => { stats[match.entrants.indexOf(e)]!.stuck++; return rescue(e, s); };
    let t = 0;
    let met = -1;
    arena.host.events.length = 0;
    for (; !match.result && t < VERSUS.time + 5; t += DT) {
      arena.tick();
      arena.host.events.length = 0;
      match.entrants.forEach((e, i) => {
        const s = stats[i]!;
        if (met < 0 && Object.keys(tally[i]!).some((k) => k.startsWith('ram'))) met = t;
        s.peak = Math.max(s.peak, e.rules.score.phonesHeld);
        if (e.rules.out) { if (s.outAt < 0) s.outAt = t; return; }
        const v = Math.abs(e.bike.speed);
        s.m += v * DT;
        s.still = v < 0.5 && e.bike.motion.stun <= 0 ? s.still + DT : 0;
        s.longest = Math.max(s.longest, s.still);
        s.worth = e.rules.score.bag.reduce((n, p) => n + p.value, 0);
      });
      if (match.result) break;
      if (trace && Math.floor(t / 10) !== Math.floor((t + DT) / 10)) console.error(`${t.toFixed(0).padStart(4)} ` + match.entrants.map((e) => `${e.name} ${e.rules.out ?? `${e.rules.score.phonesHeld}p ${e.rules.wanted.stars}* ${e.bike.speed.toFixed(0)}m/s ${e.brain!.running ? 'RUN' : (e.brain!.goal?.what ?? '-')}`}`).join(' | '));
    }
    const order = match.standing().map((p) => p.name);
    const report: Report = { seed, area: match.area!.name, met: Math.round(met), seconds: Math.round(t), took: Math.round(performance.now() - t0), cash: match.result?.cash ?? -1, bonus: match.result?.bonus ?? 0, rows: match.entrants.map((e, i) => ({ name: i ? e.name : 'You', phones: match.standing().find((p) => p.name === e.name)!.phones, out: e.rules.out, outAt: Math.round(stats[i]!.outAt), place: order.indexOf(e.name) + 1, peak: stats[i]!.peak, stars: e.rules.wanted.stars, stuck: stats[i]!.stuck, still: +stats[i]!.longest.toFixed(1), km: +(stats[i]!.m / 1000).toFixed(2), tally: tally[i]!, worth: stats[i]!.worth })) };
    match.rescue = rescue;
    console.log(JSON.stringify(report));
  }
}

async function all(): Promise<void> {
  const rows: Report[] = [];
  const each = Math.ceil(matches / jobs);
  await Promise.all(Array.from({ length: jobs }, (_, j) => new Promise<void>((done, fail) => {
    const p = spawn(process.execPath, [...process.execArgv, process.argv[1]!, '--from', String(j * each), '--matches', String(each), '--rivals', String(rivals), '--ride', ride, '--as', as, ...(trace ? ['--trace'] : [])], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    p.stdout.on('data', (d: Buffer) => (text += d.toString()));
    p.on('exit', (code) => {
      for (const l of text.split('\n')) if (l.startsWith('{')) rows.push(JSON.parse(l) as Report);
      if (code) fail(new Error(`a match stopped with ${code}`));
      else done();
    });
  })));
  const mean = (l: number[]): string => (l.reduce((a, b) => a + b, 0) / Math.max(1, l.length)).toFixed(1);
  console.log(`${rows.length} matches, ${rivals} rivals, ${ride}, player as ${as}: ${mean(rows.map((r) => r.seconds))} s each (${mean(rows.map((r) => r.took / 1000))} s to work out)`);
  for (let i = 0; i <= rivals; i++) {
    const l = rows.map((r) => r.rows[i]!);
    console.log(`  ${l[0]!.name.padEnd(9)} wins ${String(Math.round((l.filter((r) => r.place === 1).length / l.length) * 100)).padStart(3)}%  phones ${mean(l.map((r) => r.phones)).padStart(5)}  worth £${mean(l.map((r) => r.worth))}  caught ${l.filter((r) => r.out === 'patrol').length}  hospital ${l.filter((r) => r.out === 'hospital').length} (at ${mean(l.filter((r) => r.out).map((r) => r.outAt))} s)  km ${mean(l.map((r) => r.km))}  put back ${mean(l.map((r) => r.stuck))}  longest still ${Math.max(...l.map((r) => r.still))} s`);
  }
  for (const area of new Set(rows.map((r) => r.area))) {
    const l = rows.filter((r) => r.area === area);
    console.log(`  ${area.padEnd(18)} ${l.length} matches: phones each ${mean(l.flatMap((r) => r.rows.map((q) => q.phones)))}  first meeting at ${mean(l.map((r) => r.met))} s  you ${mean(l.map((r) => r.rows[0]!.phones))}, won ${l.filter((r) => r.rows[0]!.place === 1).length}`);
  }
  if (process.argv.includes('--why'))
    for (let i = 0; i <= rivals; i++) {
      const sum: Record<string, number> = {};
      for (const r of rows) for (const [k, n] of Object.entries(r.rows[i]!.tally)) sum[k] = (sum[k] ?? 0) + n / rows.length;
      console.log(`  ${rows[0]!.rows[i]!.name}: ${Object.entries(sum).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n.toFixed(1)}`).join(', ')}`);
    }
  const unended = rows.filter((r) => r.seconds > VERSUS.time + 1);
  console.log(`  paid the player £${mean(rows.map((r) => r.cash))} and £${mean(rows.map((r) => r.bonus))} for winning; never ended: ${unended.length}`);
}

void (from >= 0 ? play() : all());
