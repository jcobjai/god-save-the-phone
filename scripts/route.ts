/**
 * The balance-pass route, ridden by a robot with the real controls and physics (no teleports, no cheats):
 *   1. eight snatches on Oxford Street at no stars, with forms;  2. a spree up to four stars;  3. an escape down the Deep Line;
 *   4. a two-star escape into an alley.
 *
 *   npm run route            (screenshots in playtest/route/)
 *   npm run route -- --climb [--careful] [--curve]   only the climb after the golden hour: how many phones each star takes, over several rides
 *   npm run route -- --careless   the same rider twice, once steering round people (knocks count for nothing) and once ploughing through them: actions to the first star
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { COLLISION_PATH, NAV_PATH } from './lib/paths';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import type { CollisionData, NavData } from '../src/map/types';
import { streetSolids } from '../src/sim/streetSolids';
import { tubeDoors } from '../src/sim/tube';

const PORT = 5197;
const nav = JSON.parse(readFileSync(NAV_PATH, 'utf8')) as NavData;
const coll = JSON.parse(readFileSync(COLLISION_PATH, 'utf8')) as CollisionData;

// Metres of room round every point, capped, on a 1 m grid.
const B = nav.bounds;
const W = Math.ceil(B.maxX - B.minX);
const H = Math.ceil(B.maxZ - B.minZ);
const room = new Float32Array(W * H).fill(4);
const block = (x: number, z: number, r: number): void => {
  const q = Math.ceil(r + 4);
  const cx = Math.floor(x - B.minX);
  const cz = Math.floor(z - B.minZ);
  for (let X = Math.max(0, cx - q); X <= Math.min(W - 1, cx + q); X++)
    for (let Z = Math.max(0, cz - q); Z <= Math.min(H - 1, cz + q); Z++) {
      const d = Math.hypot(B.minX + X + 0.5 - x, B.minZ + Z + 0.5 - z) - r;
      if (d < room[Z * W + X]!) room[Z * W + X] = d;
    }
};
for (const w of coll.walls) {
  if (w.y0 > 1.5) continue;
  for (let i = 0; i < w.ring.length; i += 2) {
    const [ax, az, bx, bz] = [w.ring[i]!, w.ring[i + 1]!, w.ring[(i + 2) % w.ring.length]!, w.ring[(i + 3) % w.ring.length]!];
    const k = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.7) + 1;
    for (let j = 0; j <= k; j++) block(ax + ((bx - ax) * j) / k, az + ((bz - az) * j) / k, 0);
  }
}
for (const s of streetSolids(nav)) block(s.x, s.z, s.radius);

const PILOT = `
  const { room, W, H, minX, minZ } = window.__grid;
  const g = window.__game, P = () => g.gameplay;
  const cell = (x, z) => Math.floor(z - minZ) * W + Math.floor(x - minX);
  const cost = (i) => (room[i] < 0.9 ? -1 : room[i] < 1.5 ? 4 : room[i] < 2.4 ? 1.8 : 1);
  const joined = new Uint8Array(W * H);
  { const s = g.city.nav.spawns[2], q = [cell(s.x, s.z)]; joined[q[0]] = 1;
    while (q.length) { const i = q.pop(); for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && !joined[j] && cost(j) > 0) { joined[j] = 1; q.push(j); } } }
  const open = (x, z) => {
    // Somewhere a bike can be that joins up with the rest of the map.
    for (let r = 0; r < 30; r++) for (let a = 0; a < 16; a++) { const c = cell(x + Math.cos(a) * r, z + Math.sin(a) * r); if (cost(c) > 0 && joined[c]) return c; } return cell(x, z); };
  function plan(tx, tz) {
    const b = g.bike.curr, s = open(b.x, b.z), e = open(tx, tz);
    const D = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1);
    const heap = [[0, s]]; D[s] = 0;
    const push = (n) => { let i = heap.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return top; };
    const ex = e % W, ez = Math.floor(e / W), done = new Uint8Array(W * H);
    while (heap.length) {
      const [, i] = pop(); if (done[i]) continue; done[i] = 1; if (i === e) break;
      const x = i % W, z = Math.floor(i / W);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const X = x + dx, Z = z + dz; if ((!dx && !dz) || X < 0 || Z < 0 || X >= W || Z >= H) continue;
        const j = Z * W + X, k = cost(j); if (k < 0) continue;
        const d = D[i] + Math.hypot(dx, dz) * k;
        if (d < D[j]) { D[j] = d; from[j] = i; push([d + Math.hypot(X - ex, Z - ez), j]); }
      }
    }
    if (from[e] < 0 && e !== s) return null;
    const out = []; for (let i = e; i >= 0; i = from[i]) out.push([minX + (i % W) + 0.5, minZ + Math.floor(i / W) + 0.5]);
    return out.reverse();
  }
  const log = window.__log = window.__log || { events: {}, stars: 0, t: 0, starAt: {}, refs: [], shouts: [], cooling: false, pin: false, snatches: 0, busts: 0, snatchTimes: [], bustTimes: [] };
  function tick(throttle, brake, steer, boost, use) {
    g.bikeInput = { throttle, brake, steer, handbrake: false, boost: !!boost };
    g.useHeld = !!use;
    g.simStep(); log.t += 1 / 60;
    for (const e of P().events) {
      log.events[e.type] = (log.events[e.type] || 0) + 1;
      if (e.type === 'reference') log.refs.push(e.number);
      if (e.type === 'shout') log.shouts.push(e.text);
      if (e.type === 'snatch') { log.snatches++; log.snatchTimes.push(Math.round(log.t)); }
      if (e.type === 'busted') { log.busts++; log.bustTimes.push(Math.round(log.t)); }
      if (e.type === 'golden_over') log.goldenOver = { t: Math.round(log.t), snatches: log.snatches };
    }
    if (P().wanted.stars >= 4) { let n = 0; for (const u of P().police.units) if (u.active && u.state === 'chase') { n++; log.closest = Math.min(log.closest, Math.hypot(u.x - g.bike.curr.x, u.z - g.bike.curr.z)); } log.chasers = Math.max(log.chasers, n); if (P().wanted.seen) log.seenFor += 1 / 60; }
    const st = P().wanted.stars;
    if (st > log.stars) { log.stars = st; log.starAt[st] = [Math.round(log.t), log.snatches]; }
    g.handleEvents();
    if (++frame % 60 === 0) { g.updateView(1 / 60); g.updateHud(1 / 60); }
  }
  let frame = 0;
  let path = null, pi = 0, stuck = 0, back = 0, backSteer = 0;
  function ride(cap, boost) {
    const b = g.bike.curr;
    if (back > 0) { back--; tick(0, 1, backSteer); return; }
    if (!path) { tick(0, 1, 0); return; }
    while (pi < path.length - 1 && Math.hypot(path[pi][0] - b.x, path[pi][1] - b.z) < 2.6 + Math.abs(g.bike.speed) * 0.16) pi++;
    const [tx, tz] = path[pi];
    let e = Math.atan2(tx - b.x, -(tz - b.z)) - b.heading; e = Math.atan2(Math.sin(e), Math.cos(e));
    const want = Math.min(cap, Math.abs(e) > 1 ? 3 : Math.abs(e) > 0.5 ? 6 : 15), v = g.bike.speed;
    tick(v < want ? 1 : 0, v > want + 1.5 ? 1 : 0, Math.max(-1, Math.min(1, e * 2.2)), boost && Math.abs(e) < 0.2);
    stuck = Math.abs(v) < 0.6 ? stuck + 1 : 0;
    if (stuck > 50) { stuck = 0; back = 45; backSteer = e > 0 ? -1 : 1; }
  }
  /** Ride about taking phones near (cx, cz) until stop() or the time runs out. */
  function spree(cx, cz, radius, seconds, stop) {
    const skip = new Map(); let target = null, since = 0, replan = 0; const end = log.t + seconds;
    while (log.t < end && !stop()) {
      if (g.bustedTimer > 0) { g.bustedTimer = 0; if (g.bustedEl) g.bustedEl.hidden = true; path = null; target = null; }
      const b = g.bike.curr;
      if (!target || !target.active || (window.__careless ? target.state === 'knocked' : target.state !== 'using_phone') || log.t - since > 14) {
        if (target) skip.set(target, log.t);
        target = null; let best = 1e9;
        for (const p of P().peds.peds) {
          if (!p.active || (window.__careless ? p.state === 'knocked' : p.state !== 'using_phone') || Math.hypot(p.x - cx, p.z - cz) > radius || log.t - (skip.get(p) ?? -99) < 20) continue;
          const d = Math.hypot(p.x - b.x, p.z - b.z); if (d < best) { best = d; target = p; }
        }
        since = log.t;
        if (target) replan = 0;
        else if (log.t > replan) { replan = log.t + 3; path = plan(cx + (Math.floor(log.t / 8) % 2 ? 30 : -30), cz); pi = 0; }
      }
      if (target && log.t > replan) { path = plan(target.x, target.z); pi = 0; replan = log.t + 1.2; }
      const near = target ? Math.hypot(target.x - b.x, target.z - b.z) : 99;
      if (P().canSnatchNow && log.t - (log.snatchTimes.at(-1) ?? -99) >= (window.__pace || 0)) g.snatchPress.read(true, true);
      ride(near < 12 && !window.__careless ? 5 : 10);
    }
  }
  function goTo(x, z, seconds, arrive, stop) {
    const end = log.t + seconds; let replan = 0;
    while (log.t < end) {
      const [tx, tz] = typeof x === 'function' ? x() : [x, z];
      const b = g.bike.curr; if (Math.hypot(tx - b.x, tz - b.z) < arrive) return true;
      if (stop && stop()) return false;
      if (g.bustedTimer > 0) { g.bustedTimer = 0; if (g.bustedEl) g.bustedEl.hidden = true; path = null; replan = 0; }
      if (log.t > replan) { path = plan(tx, tz); pi = 0; replan = log.t + 2.5; }
      const d = Math.hypot(tx - b.x, tz - b.z);
      ride(d < arrive + 14 ? (typeof x === 'function' ? 8 : 4) : 13, d > 60);
    }
    return false;
  }
  function halt(seconds, use, stop) {
    const end = log.t + seconds;
    while (log.t < end && !(stop && stop())) {
      const c = P().wanted.hidden; if (c) log.cooling = true;
      if (P().wanted.stars > 0 && P().police.searchRadius(P().wanted.stars) > 0) log.pin = true;
      tick(0, Math.abs(g.bike.speed) > 0.3 ? 1 : 0, 0, false, use);
    }
  }
  function fresh() { g.running = false; g.pause = () => {}; g.settings.timeMode = 'day'; g.applySettings(); g.startMission('free'); path = null; delete window.__log;
    Object.assign(log, { events: {}, stars: 0, t: 0, starAt: {}, refs: [], shouts: [], cooling: false, pin: false, snatches: 0, busts: 0, snatchTimes: [], bustTimes: [], goldenOver: undefined, closest: 999, chasers: 0, seenFor: 0 }); P().profile.metRiley = false; window.__log = log; }
  window.__pilot = { fresh, spree, goTo, halt, log, P, g };
`;

const server = await createServer({ server: { port: PORT, strictPort: true, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });
let bad = 0;
const check = (ok: boolean, what: string): void => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
};
try {
  mkdirSync('playtest/route', { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => check(false, e.message));
  await page.addInitScript({ content: 'window.__name = (f) => f;' });
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => '__game' in window, undefined, { timeout: 60_000 });
  await page.evaluate(`(() => { const s = atob(${JSON.stringify(Buffer.from(Uint8Array.from(room, (r) => Math.max(0, Math.round(r * 60)))).toString('base64'))}); const grid = new Float32Array(s.length); for (let i = 0; i < s.length; i++) grid[i] = s.charCodeAt(i) / 60; window.__grid = { room: grid, W: ${W}, H: ${H}, minX: ${B.minX}, minZ: ${B.minZ} }; ${PILOT} })()`);
  const run = async <T>(body: string): Promise<T> => (await page.evaluate(`(() => { const { fresh, spree, goTo, halt, log, P, g } = window.__pilot; ${body} })()`)) as T;
  const shot = async (name: string): Promise<void> => {
    await page.evaluate('window.__game.updateView(1/60); window.__game.updateHud(1/60); window.__game.view.render()');
    await page.screenshot({ path: `playtest/route/${name}.png` });
  };
  type Log = { stars: number; t: number; starAt: Record<string, number[]>; refs: string[]; shouts: string[]; snatches: number; busts: number; events: Record<string, number>; goldenOver?: { t: number; snatches: number }; cooling: boolean; pin: boolean; snatchTimes: number[]; bustTimes: number[]; closest: number; chasers: number; seenFor: number };
  const get = () => run<Log>('return log');

  type Wait = { left: number; busts: number; trace: string };
  /** Ride to the nearest place no car goes (if asked) and sit still until it blows over. */
  const hideOut = (ride: boolean): Promise<Wait> => run<Wait>(`
    const n = log.busts, tr = []; let b = g.bike.curr;
    if (${ride}) {
      const alleys = g.city.nav.roads.edges.filter((e) => e.alley).flatMap((e) => e.points);
      const main = g.city.nav.roads.edges.filter((e) => !e.alley).flatMap((e) => e.points);
      const deep = alleys.filter((p) => main.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 22)).sort((a, c) => Math.hypot(a[0] - b.x, a[1] - b.z) - Math.hypot(c[0] - b.x, c[1] - b.z));
      if (deep[0]) goTo(deep[0][0], deep[0][1], 60, 3, () => log.busts > n);
    }
    for (let i = 0; i < 30 && P().wanted.stars > 0 && log.busts === n; i++) {
      b = g.bike.curr; tr.push([Math.round(log.t), P().wanted.stars + '*', Math.round(P().wanted.heat), P().wanted.hidden ? 'hidden' : P().wanted.seen ? 'SEEN' : 'alert', P().police.tucked ? 'tucked' : '',
        P().police.units.filter((u) => u.active).map((u) => u.kind[0] + u.state[0] + Math.round(Math.hypot(u.x - b.x, u.z - b.z)) + (u.sees ? '!' : '')).join(' ')].join(' '));
      halt(5, false, () => P().wanted.stars === 0 || log.busts > n);
    }
    return { left: P().wanted.stars, busts: log.busts - n, trace: tr.join('\\n') };`);

  if (process.argv.includes('--careless')) {
    // Same start, same robot, twice. Careful steers for phones and its knocks count for nothing; careless rides at every person it can.
    // The measure is seconds to the first star, at every start (an action count would include the careful rider's uncounted knocks).
    const setCap = (n: number | null): Promise<number> => page.evaluate(async (v) => { const c = (await import('/src/config.ts' as string)) as { WANTED: { knockdownsPerSecond: number } }; const was = c.WANTED.knockdownsPerSecond; if (v !== null) c.WANTED.knockdownsPerSecond = v; return was; }, n);
    const cap = await setCap(null);
    for (const [cx, cz, radius] of [[-100, -172, 110], [-330, -165, 110]] as const) {
      const secs = { careful: 0, careless: 0 };
      for (const mode of ['careful', 'careless'] as const) {
        await setCap(mode === 'careful' ? 0 : cap);
        const r = await run<Log & { actions: number }>(`
          window.__careless = ${mode === 'careless'}; window.__pace = 0; fresh(); goTo(${cx}, ${cz}, 90, 20);
          spree(${cx}, ${cz}, ${radius}, 600, () => P().wanted.stars >= 1);
          window.__careless = false;
          return { ...log, actions: log.snatches + (log.events.ped_hit || 0) };`);
        // Nothing before the golden hour ends counts (D-023), so the clock starts there.
        secs[mode] = r.t - (r.goldenOver?.t ?? 0);
        console.log(`${mode} at ${cx},${cz}: first star after ${r.actions} actions (${r.snatches} phones, ${r.events.ped_hit ?? 0} people knocked), ${Math.round(secs[mode])} s after the golden hour, ${r.stars} stars`);
      }
      check(secs.careless < secs.careful, `careless reaches 1 star sooner than careful at ${cx},${cz}: ${Math.round(secs.careless)} s against ${Math.round(secs.careful)} s after the golden hour`);
    }
    await setCap(cap);
    process.exitCode = bad ? 1 : 0;
  } else if (process.argv.includes('--climb')) {
    // A messy rider who never hides on purpose: just more phones, for up to twelve minutes after the feast.
    // The robot ploughs through the crowd, and knocks are heat too (like a snatch): --careful leaves them out, as if it steered round people.
    if (process.argv.includes('--careful')) await page.evaluate(async () => { const c = (await import('/src/config.ts' as string)) as { WANTED: { knockdownsPerSecond: number } }; c.WANTED.knockdownsPerSecond = 0; });
    // Pace: the least time between phones. The robot alone takes one every three or four seconds; a person does not.
    for (const pace of [0, 7, 11]) for (const [i, [cx, cz, radius]] of [[-100, -172, 110], [-100, -172, 200], [-330, -165, 110], [-60, -60, 170]].entries()) {
      const r = await run<Log & { curve: number[][] }>(`
        window.__pace = ${pace}; fresh(); const curve = []; let last = -1;
        goTo(${cx}, ${cz}, 90, 20);
        spree(${cx}, ${cz}, ${radius}, 400, () => !!log.goldenOver);
        spree(${cx}, ${cz}, ${radius}, 720, () => { const s = P().wanted.stars; if (s !== last) { curve.push([Math.round(log.t), log.snatches, s, Math.round(P().wanted.heat), log.busts]); last = s; } return s >= 5; });
        return { ...log, curve };`);
      const feast = r.goldenOver?.snatches ?? NaN;
      console.log(`pace ${pace} s, ride ${i + 1}: feast ${feast} phones; after it ${[2, 3, 4, 5].map((s) => `${s}* at +${r.starAt[s] ? r.starAt[s]![1]! - feast : '-'}`).join(', ')}; busted ${r.busts}x, ${r.events.ped_hit ?? 0} people knocked; ${Math.round(r.t)} s, ${r.snatches} phones`);
      if (process.argv.includes('--curve')) console.log(`  [time, phones, stars, heat, busts] ${JSON.stringify(r.curve)}`);
    }
    process.exitCode = bad ? 1 : 0;
  } else {
  // 1 and 2. Golden hour on Oxford Street.
  await run(`fresh(); goTo(-100, -172, 90, 20); spree(-100, -172, 90, 240, () => log.snatches >= 8)`);
  let l = await get();
  console.log(JSON.stringify(l));
  check(l.snatches >= 8 && l.stars === 0, `${l.snatches} phones on Oxford Street at ${l.stars} stars in ${Math.round(l.t)} s`);
  check(l.refs.length >= 3, `form gags: ${l.refs.join(', ')}`);
  check(l.shouts.length > 0, `street shouts: ${[...new Set(l.shouts)].slice(0, 4).join(' / ')}`);
  check(l.busts === 0, 'not busted in the golden hour');
  await shot('1-golden-hour');

  // 3. A messy spree.
  await run(`spree(-100, -172, 110, 420, () => P().wanted.stars >= 4)`);
  l = await get();
  console.log(JSON.stringify({ starAt: l.starAt, goldenOver: l.goldenOver, snatches: l.snatches, busts: l.busts, bustTimes: l.bustTimes, snatchTimes: l.snatchTimes, t: Math.round(l.t) }));
  check(!!l.goldenOver, `golden hour ended: ${JSON.stringify(l.goldenOver)}`);
  check(l.stars >= 4, `the spree reached ${l.stars} stars`);
  await shot('2-four-stars');

  await run(`goTo(-420, -152, 60, 12); goTo(180, -250, 60, 12)`);
  l = await get();
  check(l.chasers >= 3 && l.closest < 12, `a real chase at four and up: ${l.chasers} units at once, closest ${l.closest.toFixed(1)} m, in sight ${Math.round(l.seenFor)} s, ${l.busts} busts`);
  await run('if (g.bustedTimer > 0) { g.bustedTimer = 0; if (g.bustedEl) g.bustedEl.hidden = true; }');
  await shot('2b-chase');

  // 4. Down the Deep Line. The escape robot ploughs through the crowd and every knock now calls the Patrol in like a witnessed
  // snatch, which is the real rule but is not what this leg tests (--careless covers that), so for sections 4 and 5 knocks count for nothing.
  // The same for the slower climb (D-023): getting back to four stars on phones alone is --climb's business, not this leg's.
  const knockCap = await page.evaluate(async () => { const c = (await import('/src/config.ts' as string)) as { WANTED: { knockdownsPerSecond: number; byStar: { climb: number[] } } }; const was = c.WANTED.knockdownsPerSecond; c.WANTED.knockdownsPerSecond = 0; const climb = c.WANTED.byStar.climb.slice(); c.WANTED.byStar.climb.fill(1); return { was, climb }; });
  const doors = tubeDoors(nav);
  const took = await run<{ rode: boolean; tries: number; at: number; stars: number; chase: number; lastT: number }>(`
    const doors = ${JSON.stringify(doors)}; const t0 = log.t, b = g.bike.curr;
    let tries = 0, rode = false, at = 0;
    const busts = log.busts;
    // It is a bad getaway rider: it may take a few goes.
    while (!rode && tries++ < 5) {
      spree(-330, -165, 110, 600, () => P().wanted.stars >= 4);
      const n = log.busts, st = log.t; const d = doors.slice().sort((a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z))[0];
      for (let i = 0; i < 3 && !P().passage && log.busts === n; i++) { goTo(d.x, d.z, 90, 2.4, () => log.busts > n); if (log.busts === n) halt(1.6, true, () => !!P().passage); }
      (log.tries ??= []).push([Math.round(Math.hypot(d.x - b.x, d.z - b.z)), Math.round(log.t - st), log.busts > n ? 'busted' : 'clear', P().wanted.stars]);
      rode = !!P().passage; at = P().wanted.stars;
    }
    log.pin = log.cooling = false; halt(7, false);
    return { rode, tries, at, attempts: log.tries, stars: P().wanted.stars, chase: 0, lastT: Math.round(log.t - t0), busts: log.busts - busts };`);
  console.log(JSON.stringify(took));
  check(took.rode && took.at >= 4, `down the stairs at ${took.at} stars, on try ${took.tries}`);
  await shot('3-deep-line-cooling');
  // Standing about on the pavement would be asking for it: ride round the back first.
  const wait = await hideOut(true);
  console.log(wait.trace);
  l = await get();
  check(l.pin && l.cooling, 'the last-seen pin and the cooling ring were up');
  check((l.events.gave_up ?? 0) + (l.events.packed_up ?? 0) > 0, `units gave up: ${l.events.gave_up ?? 0}, packed-up calls: ${l.events.packed_up ?? 0}`);
  check(wait.left === 0 && wait.busts === 0, 'and the stars went out, without a bust');
  await shot('4-clear');

  // 5. Two stars, and an alley.
  const alley = await run<{ stars: number; name: string; lost: boolean; secs: number }>(`
    fresh(); goTo(-60, -60, 1, 5); spree(-60, -60, 170, 480, () => P().wanted.stars >= 2);
    const stars = P().wanted.stars, b = g.bike.curr;
    const main = g.city.nav.roads.edges.filter((e) => !e.alley).flatMap((e) => e.points);
    const mids = g.city.nav.roads.edges.filter((e) => e.alley && main.every((q) => e.points.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 22))).map((e) => ({ name: e.name, p: e.points[Math.floor(e.points.length / 2)] })).sort((a, c) => Math.hypot(a.p[0] - b.x, a.p[1] - b.z) - Math.hypot(c.p[0] - b.x, c.p[1] - b.z));
    const m = mids[0], t0 = log.t; goTo(m.p[0], m.p[1], 60, 4); halt(60, false, () => P().wanted.hidden || P().wanted.stars === 0); halt(0.6, false);
    return { stars, name: m.name || 'a mews', lost: P().wanted.hidden || P().wanted.stars === 0, secs: Math.round(log.t - t0) };`);
  console.log(JSON.stringify(alley));
  check(alley.stars >= 2 && alley.lost, `two stars, lost down ${alley.name} in ${alley.secs} s`);
  await shot('5-alley');
  const lazy = await hideOut(false);
  console.log(lazy.trace);
  check(lazy.left === 0 && lazy.busts === 0, 'a lazy Patrol packed up');
  await shot('6-packed-up');

  await page.evaluate(async (v) => { const c = (await import('/src/config.ts' as string)) as { WANTED: { knockdownsPerSecond: number; byStar: { climb: number[] } } }; c.WANTED.knockdownsPerSecond = v.was; v.climb.forEach((x, i) => { c.WANTED.byStar.climb[i] = x; }); }, knockCap);

  }
} finally {
  await browser.close();
  await server.close();
}
process.exitCode = bad ? 1 : 0;
