import { atOnce } from '../core/breathe';
import { foretold } from '../core/foretold';
import * as THREE from 'three';
import { GFX } from '../config';
import { insides } from '../map/cells';
import { hash01 } from '../map/geom2d';
import { grimed, grimeOf } from './grime';
import { Kit, wallFrame } from './kit';
import type { MergePlan } from './merge';
import { inRing } from './over';
import { passageBills } from './passageBills';
import { print } from './prints';
import type { Piece } from './signature';

/**
 * GFX-MAP, step 308: the inside of a passage under a house. It was the baked blank wall, its bricks twice their size,
 * with the windows of whatever stood behind half through it. Now each of its walls has a lining: a stone course, glazed
 * bricks to the shoulder with a coloured band, brick or limewash over it, piers, a pipe; and beams across the ceiling.
 */
type XZ = readonly [number, number];
interface Volume {
  ring: readonly number[];
  y0: number;
  y1: number;
}
export interface Lining {
  a: XZ;
  b: XZ;
  /** Same for all walls of one building. */
  house: number;
}

const SLOT = 0.25;

interface Boxed {
  w: Volume;
  box: readonly [number, number, number, number];
}
const boxed = (walls: readonly Volume[]): Boxed[] =>
  walls.map((w) => {
    let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < w.ring.length; i += 2) {
      [x0, x1] = [Math.min(x0, w.ring[i]!), Math.max(x1, w.ring[i]!)];
      [z0, z1] = [Math.min(z0, w.ring[i + 1]!), Math.max(z1, w.ring[i + 1]!)];
    }
    return { w, box: [x0, x1, z0, z1] };
  });
const holding = (l: readonly Boxed[]): ((x: number, z: number) => boolean) => insides(l.map((q) => q.w));

/** The low parts and the high parts about each high part, so that nothing is asked of the whole map. */
function groups(walls: readonly Volume[], o: { from: number; to: number }): { high: Boxed[]; low: Boxed[] } {
  const all = boxed(walls);
  const high = all.filter((q) => q.w.y0 >= o.from && q.w.y0 <= o.to);
  const near = (p: Boxed, q: Boxed): boolean => p.box[0] < q.box[1] + 1 && p.box[1] > q.box[0] - 1 && p.box[2] < q.box[3] + 1 && p.box[3] > q.box[2] - 1;
  return { high, low: all.filter((q) => q.w.y0 <= 1 && q.w.y1 >= 2.5 && high.some((h) => near(q, h))) };
}

/** The walls of the low parts with a passage before them, a -> b with the open side at (-dz, dx). `built`: has this place on a wall a front of its own? */
export function linings(walls: readonly Volume[], o: { from: number; to: number }, built: (x: number, z: number, nx: number, nz: number) => boolean, least = 0.6): Lining[] {
  const { high, low } = groups(walls, o);
  const [inHigh, inLow] = [holding(high), holding(low)];
  const out: Lining[] = [];
  for (const { w } of low) {
    const r = w.ring;
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      let a: XZ = [r[i * 2]!, r[i * 2 + 1]!];
      let b: XZ = [r[j * 2]!, r[j * 2 + 1]!];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < least) continue;
      if (inRing(r, (a[0] + b[0]) / 2 - ((b[1] - a[1]) / L) * 0.05, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / L) * 0.05)) [a, b] = [b, a];
      const [dx, dz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      const at = (s: number): XZ => [a[0] + dx * s, a[1] + dz * s];
      const count = Math.max(1, Math.round(L / SLOT));
      let from = -1;
      for (let k = 0; k <= count; k++) {
        const [x, z] = at(((k + 0.5) * L) / count);
        const [px, pz] = [x - dz * 0.12, z + dx * 0.12];
        const open = k < count && inHigh(px, pz) && !inLow(px, pz) && !built(x, z, -dz, dx);
        if (open && from < 0) from = k;
        if (open || from < 0) continue;
        const [s0, s1] = [(from * L) / count, (k * L) / count];
        const [p, q] = [at(s0), at(s1)];
        // (A building and a part of it have the same wall: once.)
        const again = out.some((e) => Math.hypot(e.a[0] - p[0], e.a[1] - p[1]) < 0.4 && Math.hypot(e.b[0] - q[0], e.b[1] - q[1]) < 0.4);
        if (s1 - s0 >= least && !again) out.push({ a: p, b: q, house: Math.round(r[0]! * 10) * 31 + Math.round(r[1]! * 10) });
        from = -1;
      }
    }
  }
  return out;
}

/** Whether a wall `top` m high has a house over all the ground before it, as high or nearly: nobody will see it but from in there. (A storey more looks over that roof, from no street.) */
export function covered(walls: readonly Volume[], o: { from: number; to: number }): (a: XZ, b: XZ, top: number) => boolean {
  const { high } = groups(walls, o);
  const known = new Map<number, (x: number, z: number) => boolean>();
  const tallAt = (top: number): ((x: number, z: number) => boolean) => {
    let ask = known.get(top);
    if (!ask) known.set(top, (ask = holding(high.filter((q) => q.w.y1 > top - GFX.lining.above))));
    return ask;
  };
  return (a, b, top) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [dx, dz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const tall = tallAt(top);
    return [0.04, 0.25, 0.5, 0.75, 0.96].every((t) => tall(a[0] + dx * L * t - dz * 0.3, a[1] + dz * L * t + dx * 0.3));
  };
}

/** Beams over a passage, every `every` m or so from one wall square to the other, none wider than `most` m, and none near another. */
export function beams(walls: readonly Lining[], inside: (x: number, z: number) => boolean, every: number, most: number): Lining[] {
  const out: Lining[] = [];
  for (const { a, b, house } of [...walls].sort((p, q) => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) - Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]))) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // (Step 349: one, in a passage shorter than that.)
    const n = Math.max(L < every / 2 ? 0 : 1, Math.floor(L / every));
    const [dx, dz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) * L) / n;
      const p: XZ = [a[0] + dx * s, a[1] + dz * s];
      let w = 0.2;
      while (w < most + 0.1 && !inside(p[0] - dz * w, p[1] + dx * w)) w += 0.1;
      if (w > most || w < 1.6) continue;
      const m: XZ = [p[0] - (dz * w) / 2, p[1] + (dx * w) / 2];
      if (out.every((q) => Math.hypot((q.a[0] + q.b[0]) / 2 - m[0], (q.a[1] + q.b[1]) / 2 - m[1]) > every * 0.7)) out.push({ a: p, b: [p[0] - dz * w, p[1] + dx * w], house });
    }
  }
  return out;
}

/** Step 336: how far the ceiling a beam carries goes, before it and behind it: half way to the next beam, or `every` / 2 with none. */
export function bays(all: readonly { a: XZ; b: XZ }[], every: number): [number, number][] {
  return all.map((q) => {
    const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
    const [dx, dz] = [(q.b[0] - q.a[0]) / L, (q.b[1] - q.a[1]) / L];
    const [mx, mz] = [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2];
    const out: [number, number] = [Infinity, Infinity];
    for (const o of all) {
      if (o === q) continue;
      const [x, z] = [(o.a[0] + o.b[0]) / 2 - mx, (o.a[1] + o.b[1]) / 2 - mz];
      const off = -dz * x + dx * z;
      if (Math.abs(dx * x + dz * z) > L / 2 || Math.abs(off) < 0.3 || Math.abs(off) > every * 2) continue;
      const side = off > 0 ? 0 : 1;
      out[side] = Math.min(out[side], Math.abs(off) / 2);
    }
    return out.map((v, i) => (v < Infinity ? v : Math.min(every * 0.65, out[1 - i]! < Infinity ? out[1 - i]! : every / 2))) as [number, number];
  });
}

/** How far (x, z) is from a beam (m). */
function offBeam(q: { a: XZ; b: XZ }, x: number, z: number): number {
  const [ex, ez] = [q.b[0] - q.a[0], q.b[1] - q.a[1]];
  const t = Math.max(0, Math.min(1, ((x - q.a[0]) * ex + (z - q.a[1]) * ez) / (ex * ex + ez * ez)));
  return Math.hypot(x - q.a[0] - ex * t, z - q.a[1] - ez * t);
}

/** Step 350: where a passage turns, the beam between the ceiling of the last beam before the corner and that of the first one after it: as far from one as from the other. */
export function hips(all: readonly Lining[], inside: (x: number, z: number) => boolean, every: number): Lining[] {
  const out: Lining[] = [];
  const STEP = 0.1;
  all.forEach((p, i) => {
    for (const q of all.slice(i + 1)) {
      const [pm, qm] = [p, q].map((e): XZ => [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2]) as [XZ, XZ];
      if (Math.hypot(pm[0] - qm[0], pm[1] - qm[1]) > every * 2.6) continue;
      const [u, v] = [p, q].map((e): XZ => {
        const L = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
        return [(e.b[0] - e.a[0]) / L, (e.b[1] - e.a[1]) / L];
      }) as [XZ, XZ];
      const sin = u[0] * v[1] - u[1] * v[0];
      if (Math.abs(sin) < GFX.lining.turn) continue;
      // Where their lines cross, and of the two lines halfway between them the one that has a beam on each side.
      const t = ((q.a[0] - p.a[0]) * v[1] - (q.a[1] - p.a[1]) * v[0]) / sin;
      const c: XZ = [p.a[0] + u[0] * t, p.a[1] + u[1] * t];
      for (const w of [1, -1]) {
        const n = Math.hypot(u[0] + v[0] * w, u[1] + v[1] * w);
        const d: XZ = [(u[0] + v[0] * w) / n, (u[1] + v[1] * w) / n];
        const side = (m: XZ): number => (m[1] - c[1]) * d[0] - (m[0] - c[0]) * d[1];
        if (side(pm) * side(qm) >= 0) continue;
        const mid = ((pm[0] + qm[0]) / 2 - c[0]) * d[0] + ((pm[1] + qm[1]) / 2 - c[1]) * d[1];
        const at = (s: number): XZ => [c[0] + d[0] * s, c[1] + d[1] * s];
        const free = (s: number): boolean => {
          const [x, z] = at(s);
          const far = offBeam(p, x, z);
          return !inside(x, z) && all.every((e) => e === p || e === q || offBeam(e, x, z) > far - 0.05);
        };
        const run = spans(mid - every * 2, mid + every * 2, STEP, free).sort((e, f) => Math.abs(e[0] + e[1] - 2 * mid) - Math.abs(f[0] + f[1] - 2 * mid))[0];
        if (run && run[1] - run[0] > 0.8) out.push({ a: at(run[0]), b: at(run[1]), house: p.house });
      }
    }
  });
  return out;
}

/** The stretches from x0 to x1, in steps of `step`, that are `ok` at both ends of every step. */
export function spans(x0: number, x1: number, step: number, ok: (x: number) => boolean): [number, number][] {
  const n = Math.max(1, Math.round((x1 - x0) / step));
  const at = (i: number): number => x0 + ((x1 - x0) * i) / n;
  const good = Array.from({ length: n + 1 }, (_, i) => ok(at(i)));
  const out: [number, number][] = [];
  let from = -1;
  for (let i = 0; i <= n; i++) {
    if (good[i] && from < 0) from = i;
    if (good[i] && i < n) continue;
    const to = good[i] ? i : i - 1;
    if (from >= 0 && to > from) out.push([at(from), at(to)]);
    from = -1;
  }
  return out;
}

/**
 * Step 336: the ceiling a beam carries, `out` m before it and `back` m behind: brick vaults that spring from its foot, or
 * joists with boards over them. (It was the baked slab: one grey sheet.) x along the beam, `y` the slab's height;
 * `ok`: is this place under it, or in a wall. Step 350: and nearer to this beam than to another, or no more than `lap` m
 * further: past `out` and `back` it goes on flat for `on` m, which fills the outer side of a corner.
 */
export function bay(k: Kit, L: number, y: number, [out, back]: readonly [number, number], house: number, ok: (x: number, z: number, lap: number) => boolean, on = 0): void {
  const P = GFX.lining;
  const vault = hash01(house, 7) < P.vaults;
  const [mat, color] = vault ? (hash01(house, 8) < 0.5 ? (['brickStock', 0xffffff] as const) : (['brickRed', 0xb8a296] as const)) : (['timber', 0xa89c86] as const);
  for (const [half, way] of [[out, 1], [back, -1]] as const) {
    // A circle's arc from the beam's foot up to the slab.
    const rise = vault ? 0.17 : 0;
    // (In short pieces where a corner cuts them slantwise.)
    const n = Math.max(vault ? 5 : 1, on ? Math.ceil(half / 0.25) : 0);
    const R = vault ? (half * half + rise * rise) / (2 * rise) : 1;
    const top = y - 0.015;
    const line: { z: number; y: number; nz: number }[] = Array.from({ length: n + 1 }, (_, i) => {
      const z = (half * i) / n;
      const drop = vault ? R - Math.sqrt(R * R - (half - z) ** 2) : 0;
      return { z: z * way, y: top - drop, nz: vault ? (-way * (half - z)) / R : 0 };
    });
    const more = Math.round(on / 0.25);
    for (let i = 1; i <= more; i++) line.push({ z: (half + (on * i) / more) * way, y: top, nz: 0 });
    for (let i = 0; i < n + more; i++) {
      const [p, q] = [line[i]!, line[i + 1]!];
      for (const [x0, x1] of spans(0, L, 0.25, (x) => ok(x, p.z, 0.3) && ok(x, q.z, 0.3))) {
        const pos: number[] = [];
        const nor: number[] = [];
        const uv: number[] = [];
        // (Seen from below.)
        const corners = [[x0, p], [x1, p], [x1, q], [x0, q]] as const;
        for (const c of way > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
          const [x, e] = corners[c]!;
          pos.push(x, e.y, e.z);
          nor.push(0, -Math.sqrt(1 - e.nz * e.nz), e.nz);
          uv.push(x * (vault ? 1 : 2.5), e.z * (vault ? 1 : 2.5));
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        k.add(mat, g, color);
      }
    }
    // Over it all, unseen, what keeps the sun out: the house above has only its outer walls.
    for (const [a, b] of spans(0, half, 0.3, (z) => ok(L * 0.25, z * way, 9) && ok(L * 0.75, z * way, 9))) k.box('concrete', L / 2, y + 0.03, ((a + b) / 2) * way, L + 0.7, 0.12, b - a, 0x55524c);
    if (vault) continue;
    const m = Math.max(1, Math.round(L / P.joist));
    for (let i = 0; i < m; i++) {
      const x = ((i + 0.5) * L) / m;
      for (const [a, b] of spans(0, half + on, 0.1, (z) => ok(x, z * way, 0))) k.box('timber', x, y - 0.17, ((a + b) / 2) * way, 0.065, 0.16, b - a, 0x94886f);
    }
  }
}

/** Is an old wall's triangle no more than a brick or two before these linings (`top`: where the ceiling is), all along? They are there instead. (Two that meet in line will do for one long old wall.) */
export function stoodBefore(done: readonly { l: Lining; top: number }[], corners: readonly (readonly [number, number, number])[]): boolean {
  type At = readonly [number, number, number];
  const held = ([x, y, z]: At, by = done): boolean =>
    by.some(({ l, top }) => {
      const L = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]);
      const [dx, dz] = [(l.b[0] - l.a[0]) / L, (l.b[1] - l.a[1]) / L];
      const along = (x - l.a[0]) * dx + (z - l.a[1]) * dz;
      const off = (z - l.a[1]) * dx - (x - l.a[0]) * dz;
      return y < top + 0.3 && along > -0.35 && along < L + 0.35 && off > -0.05 && off < 0.5;
    });
  const [a, b, c] = corners as [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]];
  // Step 356: and the first of them has half of it or more; the others only help. A shopfront beside a passage is its own front's to hide, once that is there.
  const long = ([[a, b], [a, c], [b, c]] as const).map(([p, q]) => ({ p, q, wide: Math.hypot(q[0] - p[0], q[2] - p[2]) })).reduce((u, v) => (v.wide > u.wide ? v : u));
  const own = Array.from({ length: 20 }, (_, i) => (i + 0.5) / 20).filter((t) => held([long.p[0] + (long.q[0] - long.p[0]) * t, long.p[1] + (long.q[1] - long.p[1]) * t, long.p[2] + (long.q[2] - long.p[2]) * t], done.slice(0, 1)));
  if (own.length < 10) return false;
  const n = Math.max(1, Math.ceil(Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(a[0] - c[0], a[2] - c[2]), Math.hypot(b[0] - c[0], b[2] - c[2])) / 0.5));
  for (const [p, q] of [[a, b], [a, c], [b, c]] as const) for (let i = 0; i <= n; i++) if (!held([p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n, p[2] + ((q[2] - p[2]) * i) / n])) return false;
  return true;
}

/** Step 341: at which ends (a, b) of a front a lining goes back from it: there it is the building's side, and no end wall of the front's own is wanted beside the shop. */
export function linedEnds(f: { a: XZ; b: XZ }, linings: readonly Lining[]): [boolean, boolean] {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const [nx, nz] = [(f.b[1] - f.a[1]) / L, -(f.b[0] - f.a[0]) / L];
  const goes = (p: XZ): boolean =>
    linings.some(({ a, b }) =>
      ([[a, b], [b, a]] as const).some(([q, to]) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.6 && (to[0] - q[0]) * nx + (to[1] - q[1]) * nz > 0.7 * Math.hypot(to[0] - q[0], to[1] - q[1])));
  return [goes(f.a), goes(f.b)];
}

interface Look {
  dado: string;
  tile: number;
  band: number;
  wall: string;
  paint: number;
}
const LOOKS: readonly Look[] = [
  { dado: 'glazedWhite', tile: 0xffffff, band: 0x1f5a44, wall: 'brickStock', paint: 0xe6dccb },
  { dado: 'glazed', tile: 0xe9dcb8, band: 0x6a1c22, wall: 'rubbed', paint: 0xe6dfcf },
  { dado: 'glazed', tile: 0x2c5c4c, band: 0xe9dcb8, wall: 'rubbed', paint: 0xefe9da },
  { dado: 'glazedWhite', tile: 0xf4f2ea, band: 0x1d2b4f, wall: 'brickRed', paint: 0xc7b2a6 },
];

/** Step 418: the top of the stone course is in the wall's own shade and dust; a sliver of sun got to it past the shadow's edge and drew an orange line. */
const ledge = (_: THREE.Vector3, n: THREE.Vector3): number => (n.y > 0.5 ? 0.22 : 1);

/** One wall, x along it from 0 to `L`, y from the pavement to the ceiling `H`, z out into the passage. */
export function liningWall(k: Kit, L: number, H: number, house: number): void {
  const P = GFX.lining;
  const look = LOOKS[Math.floor(hash01(house, 1) * LOOKS.length)]!;
  const m = L / 2;
  const D = Math.min(P.dado, H - 0.6);
  const years = (x: number, y: number): number => grimeOf(x, y, H, D, house % 997, L);
  grimed(k, look.wall, 0, L, D, H, P.thick, look.paint, years);
  grimed(k, look.dado, 0, L, 0.2, D, P.thick + 0.01, look.tile, (x, y) => years(x, Math.min(y, D - 0.01)));
  k.box('granite', m, 0, P.thick / 2 + 0.02, L, 0.2, P.thick + 0.04, 0x9a968c, 0, ledge);
  k.box('glazed', m, D - 0.02, P.thick / 2 + 0.014, L, 0.1, P.thick + 0.028, look.band);
  // A strip of the ceiling's own colour closes the top against the light.
  k.box('rubbed', m, H - 0.14, P.thick / 2 + 0.02, L, 0.16, P.thick + 0.04, 0xcfc8b8);
  const n = Math.max(1, Math.round(L / P.pier));
  if (L > 1.6)
    for (let i = 0; i <= n; i++) {
      const x = Math.min(L - 0.2, Math.max(0.2, (i * L) / n));
      k.box('granite', x, 0, 0.09, 0.44, 0.24, 0.18, 0x8e8a80, 0, ledge);
      k.box(look.dado, x, 0.24, 0.07, 0.36, D - 0.24, 0.14, look.tile, 0, (p) => years(p.x, Math.min(p.y, D - 0.01)));
      k.box('glazed', x, D - 0.02, 0.08, 0.4, 0.1, 0.16, look.band);
      k.box(look.wall, x, D + 0.08, 0.07, 0.36, H - D - 0.3, 0.14, look.paint, 0, (p) => years(p.x, Math.max(p.y, D + 0.01)));
      k.box('granite', x, H - 0.24, 0.085, 0.46, 0.14, 0.17, 0xb8b2a4);
    }
  for (const [i, b] of passageBills(L, H, house).entries())
    k.move(b.x, b.y, P.thick + 0.008 + (i % 2) * 0.002, () => print(k, 'gig', b.print, 0, 0, 0, b.w, b.h, 0, 0.55 + 0.45 * years(b.x, b.y), 'posted'), 0, 0, b.lean);
  k.fine(() => {
    const y = H - 0.42;
    k.rod('iron', [0, y, 0.17], [L, y, 0.17], 0.02, 0x33373a, 8);
    k.rod('iron', [0, y - 0.09, 0.165], [L, y - 0.09, 0.165], 0.012, 0x6a4a34, 6);
    for (let x = 0.7; x < L - 0.3; x += 1.4) k.box('iron', x, y - 0.12, 0.09, 0.03, 0.16, 0.2, 0x33373a);
  });
}

/** All the map's: one piece for each 24 m square. `ceiling`: how high it is over a place; null: no passage there after all. `done`: the walls that have one, and how high. */
export const buildLinings = (...a: Parameters<typeof raiseLinings>): { pieces: Piece[]; done: { l: Lining; top: number }[] } => atOnce(raiseLinings(...a));
/** LOAD: in parts. */
export function* raiseLinings(walls: readonly Volume[], built: (x: number, z: number, nx: number, nz: number) => boolean, ceiling: (x: number, z: number) => number | null, kerb: number, mats: Map<string, THREE.Material>, merge?: MergePlan): Generator<void, { pieces: Piece[]; done: { l: Lining; top: number }[] }> {
  const done: { l: Lining; top: number }[] = [];
  const P = GFX.lining;
  const lines = foretold('linings', () => linings(walls, GFX.over, built));
  const low = holding(groups(walls, GFX.over).low);
  const kits = new Map<string, { k: Kit; x: number; z: number }>();
  const kitAt = (x: number, z: number): Kit => {
    const [i, j] = [Math.floor(x / 24), Math.floor(z / 24)];
    let q = kits.get(`${i},${j}`);
    if (!q) kits.set(`${i},${j}`, (q = { k: new Kit(), x: i * 24 + 12, z: j * 24 + 12 }));
    return q.k;
  };
  for (const l of lines) {
    yield;
    const L = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]);
    const [x, z] = [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2];
    const y = ceiling(x - ((l.b[1] - l.a[1]) / L) * 0.4, z + ((l.b[0] - l.a[0]) / L) * 0.4);
    if (y === null) continue;
    done.push({ l, top: y });
    const k = kitAt(x, z);
    k.at(wallFrame(l.a, l.b, kerb).frame, () => liningWall(k, L, y - kerb, l.house));
  }
  yield;
  // (Step 339: also where both sides are shops or houses, which have no lining.)
  const across = beams(foretold('open', () => linings(walls, GFX.over, () => false)), low, P.beam, P.most);
  const reach = bays(across, P.beam);
  const near = across.map((q) => across.filter((e) => e !== q && Math.hypot(e.a[0] + e.b[0] - q.a[0] - q.b[0], e.a[1] + e.b[1] - q.a[1] - q.b[1]) < 24));
  const turns = hips(across, low, P.beam);
  for (const q of turns) {
    const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
    const [x, z] = [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2];
    const y = ceiling(x, z);
    if (y === null) continue;
    const k = kitAt(x, z);
    k.at(wallFrame(q.a, q.b, 0).frame, () => k.box('timber', L / 2, y - 0.2, 0, L + 0.1, 0.19, 0.14, 0xb4aa94));
  }
  for (const [i, q] of across.entries()) {
    yield;
    const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
    const [x, z] = [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2];
    const y = ceiling(x, z);
    if (y === null) continue;
    const k = kitAt(x, z);
    k.at(wallFrame(q.a, q.b, 0).frame, () => {
      k.box('iron', L / 2, y - 0.2, 0, L, 0.2, 0.05, 0x4a5650);
      k.box('iron', L / 2, y - 0.215, 0, L, 0.03, 0.2, 0x4a5650);
      const [dx, dz] = [(q.b[0] - q.a[0]) / L, (q.b[1] - q.a[1]) / L];
      const turn = turns.some((t) => offBeam(t, x, z) < P.beam * 1.5);
      // (Boards of two beams lap at a corner: no two at one height.)
      const lift = turn ? (i % 4) * 0.004 : 0;
      bay(k, L, y - lift, reach[i]!, q.house, (u, v, lap) => {
        const [px, pz] = [q.a[0] + dx * u - dz * v, q.a[1] + dz * u + dx * v];
        if (turn) {
          const own = offBeam(q, px, pz) - lap;
          if (near[i]!.some((e) => offBeam(e, px, pz) < own)) return false;
        }
        if (low(px, pz)) return Math.abs(v) <= reach[i]![v > 0 ? 0 : 1] + 0.01 || [0, 1, 2, 3].some((e) => !low(px + Math.cos(e * Math.PI / 2) * 0.3, pz + Math.sin(e * Math.PI / 2) * 0.3));
        const h = ceiling(px, pz);
        return h !== null && Math.abs(h - y) < 0.05;
      }, turn ? P.beam : 0);
    });
  }
  const pieces: Piece[] = [];
  for (const { k, x, z } of kits.values()) {
    yield;
    const group = k.build(mats, merge);
    group.name = 'lining';
    pieces.push({ id: 'lining', x, z, group, see: P.see });
  }
  return { pieces, done };
}
