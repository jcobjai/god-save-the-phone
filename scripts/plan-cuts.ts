/**
 * Plans the signposted cut-throughs: for each authored one, the line a bike can really ride (through the baked walls and
 * street furniture) and where its signs and painted arrows go. Writes src/map/cutData.json; run it after a re-bake.
 * Reads the baked map only, and changes nothing in it.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { drawnRoad } from './lib/drawnRoad';
import { CITY_GLB_PATH, COLLISION_PATH, NAV_PATH, PLAN_DIR } from './lib/paths';
import { BIKE, CUTS } from '../src/config';
import type { Cut, CutSign } from '../src/map/cuts';
import type { CollisionData, NavData, XZ } from '../src/map/types';
import { Surface, blankSurface } from '../src/sim/surface';
import { streetSolids } from '../src/sim/streetSolids';

/** Streets and yards no vehicle of the Patrol can use: name, then roughly where each end is. A mews has one way in. */
const THROUGH: readonly (readonly [string, number, number, number, number])[] = [
  ['MEARD STREET', 109, 111, 158, 78],
  ['BOURCHIER STREET', 132, 156, 212, 86],
  ["TYLER'S COURT", 57, 102, 96, 82],
  ["WALKER'S COURT", 75, 135, 98, 178],
  ["GREEN'S COURT", 45, 154, 74, 198],
  ['SILVER PLACE', -63, 121, -23, 99],
  ["ST ANNE'S COURT", 54, -26, 141, -70],
  ['DIADEM COURT', 73, -131, 115, -147],
  ["BATEMAN'S BUILDINGS", 230, -104, 266, -17],
  ['MANETTE STREET', 277, -67, 333, -87],
  ["KEMP'S COURT", -4, 66, 25, 48],
  ['FLAXMAN COURT', 68, 2, 72, -35],
  ['TISBURY COURT', 146, 170, 111, 197],
  ['ADAM AND EVE COURT', -143, -202, -177, -297],
  ['MARKET COURT', -322, -179, -329, -210],
  ['MARGARET COURT', -377, -306, -361, -245],
  ['RAMILLIES STREET', -280, -173, -230, -52],
  ['ARGYLL STREET', -419, -150, -383, -73],
  ['CARNABY STREET', -291, 22, -180, 194],
  ["FOUBERT'S PLACE", -367, 93, -289, 38],
  ['GREEK COURT', 351, 13, 364, 35],
  ['GERRARD STREET', 217, 288, 359, 205],
  ['DANSEY PLACE', 205, 263, 272, 222],
  ['SOHO SQUARE PATH', 183, -130, 242, -157],
  ['SOHO SQUARE GARDENS', 197, -173, 223, -118],
  ['GOLDEN SQUARE PATH', -147, 239, -120, 280],
  // Seven Dials and Covent Garden (STAGE-DIALS); outside Soho's bounds, so its plan skips them.
  ["NEAL'S YARD", 584, -69, 635, -31],
  ['MERCER WALK', 703, 101, 643, 112],
  ['SLINGSBY PLACE', 570, 153, 648, 181],
  ['TOWER COURT', 514, 128, 537, 36],
  ['CONDUIT COURT', 652, 187, 680, 226],
  ['BANBURY COURT', 695, 158, 721, 199],
  ['LANGLEY COURT', 724, 126, 756, 169],
  ['LAZENBY COURT', 662, 232, 665, 259],
  ['FLORAL COURT', 700, 246, 711, 261],
  ["GOODWIN'S COURT", 576, 344, 652, 332],
];
const MEWS: readonly (readonly [string, number, number, number, number])[] = [
  ['WARDOUR MEWS', -15, -88, 14, -30],
  ['RICHMOND MEWS', 113, -12, 141, 44],
  ['CHAPONE PLACE', 163, -29, 180, -46],
  ['GOSLETT YARD', 359, -144, 320, -137],
  ["PERRY'S PLACE", 106, -241, 95, -275],
  ['HANOVER PLACE', 813, 48, 848, 88],
];

const nav = JSON.parse(readFileSync(NAV_PATH, 'utf8')) as NavData;
const col = JSON.parse(readFileSync(COLLISION_PATH, 'utf8')) as CollisionData;
const surface = new Surface(nav.roads.edges);
const B = nav.bounds;
const R = 0.25;
const W = Math.ceil((B.maxX - B.minX) / R);
const H = Math.ceil((B.maxZ - B.minZ) / R);
/** Distance (in cells, capped) to the nearest wall or post. */
const clear = new Uint8Array(W * H).fill(255);
const cell = (x: number, z: number): number => {
  const i = Math.floor((x - B.minX) / R);
  const j = Math.floor((z - B.minZ) / R);
  return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i;
};
let front: number[] = [];
const block = (x: number, z: number): void => {
  const i = cell(x, z);
  if (i >= 0 && clear[i] !== 0) {
    clear[i] = 0;
    front.push(i);
  }
};
for (const w of col.walls) {
  if (w.y0 > 1.5) continue;
  for (let i = 0; i < w.ring.length; i += 2) {
    const [ax, az, bx, bz] = [w.ring[i]!, w.ring[i + 1]!, w.ring[(i + 2) % w.ring.length]!, w.ring[(i + 3) % w.ring.length]!];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12) + 1;
    for (let k = 0; k <= n; k++) block(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
  }
}
for (const s of streetSolids(nav)) for (let a = 0; a < 16; a++) block(s.x + Math.sin(a * 0.4) * s.radius, s.z + Math.cos(a * 0.4) * s.radius);
for (let d = 1; d <= 16 && front.length; d++) {
  const next: number[] = [];
  for (const i of front) for (const j of [i - 1, i + 1, i - W, i + W]) {
    if (j < 0 || j >= W * H || clear[j]! <= d) continue;
    clear[j] = d;
    next.push(j);
  }
  front = next;
}
/** Out of doors: what can be reached from a street corner. The inside of a building is just as far from its walls. */
const outdoors = new Uint8Array(W * H);
const todo = [cell(nav.spawns[2]!.x, nav.spawns[2]!.z)];
outdoors[todo[0]!] = 1;
while (todo.length) {
  const i = todo.pop()!;
  for (const j of [i - 1, i + 1, i - W, i + W]) {
    if (j < 0 || j >= W * H || outdoors[j] || clear[j] === 0) continue;
    outdoors[j] = 1;
    todo.push(j);
  }
}
const room = (x: number, z: number): number => {
  const i = cell(x, z);
  return i < 0 || !outdoors[i] ? 0 : clear[i]! * R;
};
const at = (i: number): XZ => [B.minX + ((i % W) + 0.5) * R, B.minZ + (Math.floor(i / W) + 0.5) * R];
const need = Math.ceil((BIKE.capsuleRadius + 0.1) / R);

/** Cheapest ride between two points, keeping to the middle; null if there is none worth the name. */
function ride(ax: number, az: number, bx: number, bz: number): XZ[] | null {
  const start = cell(ax, az);
  const goal = cell(bx, bz);
  if (start < 0 || goal < 0) return null;
  const [gx, gz] = at(goal);
  const limit = Math.hypot(bx - ax, bz - az) * 1.7 + 12;
  const cost = new Map<number, number>([[start, 0]]);
  const from = new Map<number, number>();
  const heap: [number, number][] = [[0, start]];
  const push = (v: [number, number]): void => {
    heap.push(v);
    for (let i = heap.length - 1; i > 0; ) {
      const p = (i - 1) >> 1;
      if (heap[p]![0] <= heap[i]![0]) break;
      [heap[p], heap[i]] = [heap[i]!, heap[p]!];
      i = p;
    }
  };
  const pop = (): [number, number] => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ; ) {
        let c = i * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1]![0] < heap[c]![0]) c++;
        if (heap[i]![0] <= heap[c]![0]) break;
        [heap[c], heap[i]] = [heap[i]!, heap[c]!];
        i = c;
      }
    }
    return top;
  };
  while (heap.length) {
    const [, i] = pop();
    if (i === goal) break;
    const c = cost.get(i)!;
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const j = i + dx + dz * W;
        if (j < 0 || j >= W * H) continue;
        const k = clear[j]!;
        if (k < need && j !== goal) continue;
        const n = c + Math.hypot(dx, dz) * R * (1 + 3 / Math.max(1, k - need + 1));
        if (n > limit * 3 || n >= (cost.get(j) ?? Infinity)) continue;
        cost.set(j, n);
        from.set(j, i);
        const [x, z] = at(j);
        push([n + Math.hypot(x - gx, z - gz), j]);
      }
  }
  if (!from.has(goal)) return null;
  const pts: XZ[] = [];
  for (let i: number | undefined = goal; i !== undefined; i = from.get(i)) pts.unshift(at(i));
  const out = simplify(pts, 0.35);
  return len(out) > limit ? null : out;
}
const len = (p: readonly XZ[]): number => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1]), 0);
function simplify(p: readonly XZ[], tol: number): XZ[] {
  if (p.length < 3) return [...p];
  const [a, b] = [p[0]!, p[p.length - 1]!];
  let best = 0;
  let bd = tol;
  for (let i = 1; i < p.length - 1; i++) {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[i]![0] - a[0]) * dx + (p[i]![1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(p[i]![0] - a[0] - dx * t, p[i]![1] - a[1] - dz * t);
    if (d > bd) [bd, best] = [d, i];
  }
  return best === 0 ? [a, b] : [...simplify(p.slice(0, best + 1), tol).slice(0, -1), ...simplify(p.slice(best), tol)];
}
/** Point at a distance along a line, and which way it is going there. */
function along(p: readonly XZ[], d: number): { x: number; z: number; tx: number; tz: number } {
  for (let i = 0; i + 1 < p.length; i++) {
    const [a, b] = [p[i]!, p[i + 1]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d > l && i + 2 < p.length) {
      d -= l;
      continue;
    }
    const t = Math.min(1, d / l);
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l };
  }
  throw new Error('empty line');
}
const toLine = (p: readonly XZ[], x: number, z: number): number => {
  let best = Infinity;
  for (let d = 0; d <= Math.min(len(p), 30); d += 0.5) {
    const q = along(p, d);
    best = Math.min(best, Math.hypot(q.x - x, q.z - z));
  }
  return best;
};
const hit = blankSurface();
const ground = (x: number, z: number): 'road' | 'alley' | 'kerb' => {
  surface.at(x, z, hit);
  return hit.road ? 'road' : hit.alley ? 'alley' : 'kerb';
};

/** Step 242: a corner's kerb is round, so the road there is wider than its street. */
const drawn = drawnRoad(CITY_GLB_PATH);

type Post = Cut['signs'][number];
const signs: Post[] = [];
/** A finger post beside the way in: near the kerb, clear of it, with room for its board to point inwards. */
function post(p: readonly XZ[], loose = false): Post | null {
  const total = len(p);
  let mouth = 0;
  while (mouth < total * 0.5 && ground(along(p, mouth).x, along(p, mouth).z) === 'road') mouth += 0.25;
  const inward = along(p, Math.min(total * 0.6, mouth + 5));
  const here = along(p, mouth);
  let tx = inward.x - here.x;
  let tz = inward.z - here.z;
  const l = Math.hypot(tx, tz) || 1;
  tx /= l;
  tz /= l;
  let best: Post | null = null;
  let bestScore = Infinity;
  for (let d = Math.max(0, mouth - 5); d < Math.min(Math.max(6.5, total * 0.5), mouth + 9); d += 0.5) {
    const q = along(p, d);
    for (const side of [-1, 1])
      for (let off = 1.1; off <= (loose ? 6 : 5); off += 0.3) {
        const x = q.x - q.tz * side * off;
        const z = q.z + q.tx * side * off;
        if (ground(x, z) !== 'kerb' || drawn.near(x, z, 0.25) || room(x, z) < (loose ? 0.25 : 0.5) || toLine(p, x, z) < (loose ? 0.8 : 1)) continue;
        const fits = (k0: number, k1: number): boolean => {
          for (let k = k0; k <= k1; k += 0.25) if (room(x + tx * k, z + tz * k) < (loose ? 0.25 : 0.35)) return false;
          return true;
        };
        const inside = fits(0, CUTS.sign.length + 0.6);
        const out = !inside && ground(x - tx * 1.8, z - tz * 1.8) === 'road' && fits(-CUTS.sign.length - 0.6, loose ? 0 : 0.2);
        if ((!inside && !out) || signs.some((s) => Math.hypot(s.x - x, s.z - z) < 4) || nav.venues.some((v) => Math.hypot(v.x - x, v.z - z) < (loose ? 1 : 1.6)) || nav.props.some((v) => Math.hypot(v.x - x, v.z - z) < 1.2)) continue;
        const score = Math.abs(d - mouth) + Math.abs(off - 1.7) * 0.8 + (out ? 2.5 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = { x: r2(x), z: r2(z), h: r2(Math.atan2(tx, -tz)), ...(out ? { out } : {}) };
        }
      }
  }
  if (best) signs.push(best);
  return best ?? (loose ? null : post(p, true));
}
/** Painted arrows on the ground just inside, all on one level. */
function paint(p: readonly XZ[]): CutSign & { y: number } | null {
  const total = len(p);
  const L = CUTS.paint.length;
  let was: string | null = null;
  for (let d = 0.5; d < Math.min(total - L, 16); d += 0.25) {
    const a = along(p, d);
    const b = along(p, d + L);
    const tx = (b.x - a.x) / L;
    const tz = (b.z - a.z) / L;
    if (Math.hypot(tx, tz) < 0.97) continue;
    const kinds = new Set<string>();
    let ok = true;
    for (let k = -0.4; k <= L + 0.4; k += 0.4)
      for (const s of [-1, 0, 1]) {
        const x = a.x + tx * k - tz * s * (CUTS.paint.width / 2 + 0.2);
        const z = a.z + tz * k + tx * s * (CUTS.paint.width / 2 + 0.2);
        kinds.add(ground(x, z));
        if (room(x, z) < 0.2) ok = false;
      }
    was = [...kinds][0]!;
    if (!ok || kinds.size > 1 || was === 'road') continue;
    return { x: r2(a.x), z: r2(a.z), h: r2(Math.atan2(tx, -tz)), y: was === 'alley' ? 0 : nav.kerbHeight };
  }
  return null;
}
const r2 = (v: number): number => Math.round(v * 100) / 100;

const cuts: Cut[] = [];
for (const [kind, list] of [['through', THROUGH], ['mews', MEWS]] as const)
  for (const [name, ax, az, bx, bz] of list) {
    // Only the ones whose both ends are on the map.
    const inside = (x: number, z: number): boolean => x > B.minX + 2 && x < B.maxX - 2 && z > B.minZ + 2 && z < B.maxZ - 2;
    if (!inside(ax, az) || !inside(bx, bz)) continue;
    // The authored ends are map nodes; start from the nearest spot with room for a bike.
    const snap = (x: number, z: number): XZ => {
      for (let r = 0; r < 8; r += 0.25) for (let a = 0; a < 24; a++) {
        const [px, pz] = [x + Math.sin(a * 0.262) * r, z + Math.cos(a * 0.262) * r];
        const i = cell(px, pz);
        if (i >= 0 && clear[i]! >= need + 1) return [px, pz];
      }
      return [x, z];
    };
    const [a, b] = [snap(ax, az), snap(bx, bz)];
    const path = ride(a[0], a[1], b[0], b[1]);
    if (!path) {
      console.warn(`  no way through ${name}`);
      continue;
    }
    const ends = kind === 'mews' ? [path] : [path, [...path].reverse()];
    const s = ends.map((e) => post(e));
    const g = ends.map(paint);
    let onRoad = 0;
    for (let d = 8; d < len(path) - 8; d += 1) if (ground(along(path, d).x, along(path, d).z) === 'road') onRoad++;
    console.log(`  ${name.padEnd(22)} ${kind.padEnd(8)} ${len(path).toFixed(0)} m, ${s.filter(Boolean).length}/${ends.length} posts, ${g.filter(Boolean).length} painted${onRoad ? `, ${onRoad} m ON ROAD` : ''}`);
    cuts.push({ name, kind, path: path.map(([x, z]): XZ => [r2(x), r2(z)]), signs: s.filter((q) => q !== null), paint: g.filter((q) => q !== null) });
  }
for (const v of nav.venues) {
  const to = v.link !== undefined && v.id < v.link ? nav.venues.find((q) => q.id === v.link) : undefined;
  if (!to) continue;
  // The way in: from a few metres out in front, to the door.
  const ends = [v, to].map((d): XZ[] => [[d.x + Math.sin(d.h) * 7, d.z - Math.cos(d.h) * 7], [d.x, d.z], [d.x - Math.sin(d.h) * 2, d.z + Math.cos(d.h) * 2]]);
  const s = ends.map((e) => post(e));
  console.log(`  ${v.name.padEnd(22)} arcade   ${s.filter(Boolean).length}/2 posts`);
  cuts.push({ name: v.name, kind: 'arcade', path: [[v.x, v.z], [to.x, to.z]], doors: [v.id, to.id], signs: s.filter((q) => q !== null), paint: [] });
}
mkdirSync(PLAN_DIR, { recursive: true });
writeFileSync(`${PLAN_DIR}/cutData.json`, `[\n${cuts.map((c) => `  ${JSON.stringify(c)}`).join(',\n')}\n]\n`);
console.log(`plan-cuts: ${cuts.length} cut-throughs, ${signs.length} posts`);
