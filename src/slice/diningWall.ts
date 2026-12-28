import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { lookOf } from './dining';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 663: a restaurant's walls. They were one flat colour from end to end, with lamps on them that lit nothing. Each
 * name has its own: a paper with a figure, a paper in stripes, brick, limewash, painted tiles, boards; and on all of them the
 * light of the lamps lies in pools, and it is darker in the corners and under the ceiling.
 */
export const FINISHES = ['figured', 'striped', 'brick', 'limewash', 'tiles', 'boards', 'glazed'] as const;
export interface Finish {
  kind: (typeof FINISHES)[number];
  /** What the wall is painted over it all, and what is laid on it. */
  wall: number;
  on: readonly [number, number];
}
const BY_NAME: Readonly<Record<string, Finish>> = {
  'THE GILDED FORK': { kind: 'figured', wall: 0x3f5a50, on: [0x39534a, 0xb8944e] },
  'THE LATE TABLE': { kind: 'striped', wall: 0x7c3a44, on: [0x6a2c38, 0x8c4a50] },
  'LA SCALETTA': { kind: 'brick', wall: 0xcfc2ac, on: [0x96573e, 0x7c4534] },
  'SAFFRON STAIRS': { kind: 'limewash', wall: 0xd09a48, on: [0xcc9444, 0xdfb066] },
  'SMALL PLATES': { kind: 'tiles', wall: 0xe8dcc4, on: [0xeef0ea, 0x2f5f8e] },
  'OLIVE & EMBER': { kind: 'boards', wall: 0xe4d9c4, on: [0x6d7a4e, 0x5d6942] },
};
let known: Map<number, Finish> | null = null;
/** Of a restaurant that looks like `look`; of none of these names, by lot, in the colour `wall` it has. */
export function finishOf(look: number): Finish | undefined {
  known ??= new Map(Object.entries(BY_NAME).map(([n, f]) => [lookOf(`sg:${n}`), f]));
  return known.get(look);
}

/** Its lamps on the back wall: between the pictures, `p` of them. */
export const LAMP = { y: 1.92 } as const;
export const lampsAt = (x0: number, w: number, p: number): number[] => Array.from({ length: p - 1 }, (_, i) => x0 + (w * (i + 1)) / p);

/** From where the panelling ends to the ceiling. */
const [FOOT, TOP] = [1, 3.09];
const PROUD = 0.007;
const own = (a: number, b: number, c: number): number => hash01(a * 31 + c * 7, b * 17 + c * 3);

interface Wall {
  long: number;
  /** How bright it is all over. */
  tone: number;
  /** Where its lamps are along it, how high, how strong. */
  lamps: readonly (readonly [number, number, number])[];
}

function light(q: Wall, u: number, y: number): number {
  const corner = 1 - 0.26 * (Math.exp(-u / 0.28) + Math.exp(-(q.long - u) / 0.28));
  const high = 1 - 0.24 * Math.exp(-(TOP - y) / 0.22) - 0.1 * Math.max(0, 1.5 - y);
  let sum = 0;
  // (A shade that is open above and below: more of it goes up and down than out.)
  for (const [at, h, by] of q.lamps) sum += by * Math.exp(-(((u - at) / 0.36) ** 2) - ((y - h) / 0.62) ** 2);
  return q.tone * (corner * high * 0.94 + sum);
}
/** A colour in that much light, the warmer the more of it. */
const lit = (hex: number, by: number): THREE.Color => {
  const c = col(hex, by);
  const warm = Math.max(0, by - 0.75) * 0.5;
  return c.setRGB(c.r * (1 + warm * 0.25), c.g, c.b * (1 - warm * 0.45));
};

function field(o: Faces, q: Wall, y0: number, y1: number, z: number, across: number, up: number, of: (u: number, y: number, i: number) => number, tone = (_u: number, _y: number): number => 1): void {
  for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) {
    const [a, b, c, d] = [(q.long * i) / across, (q.long * (i + 1)) / across, y0 + ((y1 - y0) * j) / up, y0 + ((y1 - y0) * (j + 1)) / up];
    const hex = of((a + b) / 2, (c + d) / 2, i);
    const at = (u: number, y: number): THREE.Color => lit(hex, light(q, u, y) * tone(u, y));
    const [p, r, s, t] = [at(a, c), at(b, c), at(b, d), at(a, d)];
    o.tri([a, c, z], [b, c, z], [b, d, z], p, r, s);
    o.tri([a, c, z], [b, d, z], [a, d, z], p, s, t);
  }
}

function finish(o: Faces, f: Finish, q: Wall, seed: number): void {
  const [one, two] = f.on;
  const z = PROUD;
  const smooth = Math.max(2, Math.round(q.long / 0.24));
  const flat = (u: number, y: number, hex: number, by = 1): THREE.Color => lit(hex, light(q, u, y) * by);
  if (f.kind === 'figured') {
    field(o, q, FOOT, TOP, z, smooth, 9, () => one);
    // A leaf on either side of a stem and a bud over them, in rows that stand between each other.
    const [sx, sy] = [0.34, 0.4];
    const n = Math.max(1, Math.floor(q.long / sx));
    for (let j = 0; j * (sy / 2) < TOP - FOOT - 0.3; j++) for (let i = 0; i < n - (j % 2); i++) {
      const u = (q.long * (i + 0.5 + (j % 2) * 0.5)) / n;
      const y = FOOT + 0.06 + (j * sy) / 2;
      const c = flat(u, y + 0.1, two, 0.62);
      const d = flat(u, y + 0.1, two, 0.4);
      const g = z + 0.004;
      for (const s of [-1, 1]) {
        o.tri([u, y, g], [u + s * 0.075, y + 0.05, g], [u + s * 0.05, y + 0.115, g], d, c, c);
        o.tri([u, y + 0.085, g], [u + s * 0.045, y + 0.13, g], [u + s * 0.02, y + 0.175, g], d, c, c);
      }
      o.tri([u - 0.02, y + 0.185, g], [u + 0.02, y + 0.185, g], [u, y + 0.24, g], c);
      o.tri([u - 0.02, y + 0.185, g], [u, y + 0.16, g], [u + 0.02, y + 0.185, g], d);
    }
  } else if (f.kind === 'striped') {
    // Broad and broad, a hair of gold between.
    const n = Math.max(2, Math.round(q.long / 0.17));
    field(o, q, FOOT, TOP, z, n, 7, (_, __, i) => f.on[i % 2]!);
    for (let i = 1; i < n; i++) {
      const u = (q.long * i) / n;
      for (let j = 0; j < 4; j++) {
        const [a, b] = [FOOT + ((TOP - FOOT) * j) / 4, FOOT + ((TOP - FOOT) * (j + 1)) / 4];
        o.quad(u - 0.005, a, u + 0.005, b, z + 0.004, flat(u, (a + b) / 2, 0xb8944e, 0.85));
      }
    }
  } else if (f.kind === 'brick') {
    field(o, q, FOOT, TOP, z, smooth, 8, () => 0xb8aa94, () => 0.8);
    const [bw, bh] = [0.235, 0.078];
    const n = Math.max(2, Math.round(q.long / bw));
    const wide = q.long / n;
    for (let j = 0; FOOT + (j + 1) * bh < TOP; j++) for (let i = 0; i <= n; i++) {
      const [a, b] = [Math.max(0.004, (i - (j % 2 ? 0.5 : 0)) * wide + 0.005), Math.min(q.long - 0.004, (i + (j % 2 ? 0.5 : 1)) * wide - 0.005)];
      if (b - a < 0.03) continue;
      const y = FOOT + j * bh + 0.005;
      const lot = own(i, j, seed);
      const hex = lot < 0.4 ? one : lot < 0.72 ? two : lot < 0.86 ? 0xa87456 : 0x60382c;
      const by = 0.86 + own(i, j, seed + 5) * 0.28;
      const [p, r] = [flat(a, y, hex, by * 0.92), flat(b, y, hex, by * 0.92)];
      const [s, t] = [flat(b, y + bh, hex, by * 1.06), flat(a, y + bh, hex, by * 1.06)];
      o.tri([a, y, z + 0.004], [b, y, z + 0.004], [b, y + bh - 0.01, z + 0.004], p, r, s);
      o.tri([a, y, z + 0.004], [b, y + bh - 0.01, z + 0.004], [a, y + bh - 0.01, z + 0.004], p, s, t);
    }
  } else if (f.kind === 'limewash') {
    // Put on with a broad brush: clouds of it, thin and thick.
    const cloud = (u: number, y: number): number => 1 + 0.1 * Math.sin(u * 5.1 + seed + Math.sin(y * 4.3) * 1.4) + 0.075 * Math.sin(u * 11.7 - y * 7.9 + seed * 2) + 0.05 * Math.sin(y * 17 + u * 3.1);
    field(o, q, FOOT, TOP, z, Math.max(4, Math.round(q.long / 0.13)), 15, () => f.wall, cloud);
  } else if (f.kind === 'tiles') {
    // Painted tiles as high as the pictures' feet, a border over them, paint above.
    const S = 0.15;
    const rows = 5;
    const edge = FOOT + rows * S;
    field(o, q, FOOT, edge, z, smooth, 3, () => one);
    field(o, q, edge, edge + 0.075, z, smooth, 1, () => 0xb4aea0, () => 0.85);
    field(o, q, edge + 0.075, TOP, z, smooth, 7, () => f.wall);
    const n = Math.max(2, Math.round(q.long / S));
    const s = q.long / n;
    const joint = (u0: number, y0: number, u1: number, y1: number): void => o.quad(u0, y0, u1, y1, z + 0.003, flat((u0 + u1) / 2, (y0 + y1) / 2, 0xa8a498, 0.9));
    for (let j = 1; j < rows; j++) joint(0, FOOT + j * S - 0.002, q.long, FOOT + j * S + 0.002);
    for (let i = 0; i < n; i++) {
      if (i) joint(i * s - 0.002, FOOT, i * s + 0.002, edge);
      for (let j = 0; j < rows; j++) {
        const [u, y] = [(i + 0.5) * s, FOOT + (j + 0.5) * S];
        const [h, v, g] = [s / 2 - 0.003, S / 2 - 0.003, z + 0.004];
        const by = 0.95 + own(i, j, seed) * 0.1;
        const c = flat(u, y, two, by);
        // A lozenge, and a quarter of a ring at every corner: four tiles make it whole.
        for (const t of [0, 1]) o.tri([u - 0.045, y, g + 0.003], [u, y - 0.045 + t * 0.09, g + 0.003], [u + 0.045, y, g + 0.003], c);
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) o.tri([u + sx * h, y + sy * (v - 0.03), g + 0.003], [u + sx * (h - 0.03), y + sy * v, g + 0.003], [u + sx * (h - 0.012), y + sy * (v - 0.012), g + 0.003], c);
      }
      o.quad(i * s + 0.003, edge + 0.004, (i + 1) * s - 0.003, edge + 0.07, z + 0.006, flat((i + 0.5) * s, edge, two, 0.95 + own(i, 9, seed) * 0.12));
    }
  } else if (f.kind === 'glazed') {
    // Step 667: glazed bricks to over one's head, a gilt course and a capping, paint above.
    const [bw, bh, edge] = [0.2, 0.1, 2];
    field(o, q, FOOT, edge, z, smooth, 3, () => one, () => 0.45);
    field(o, q, edge, TOP, z, smooth, 5, () => f.wall);
    const n = Math.max(2, Math.round(q.long / bw));
    const wide = q.long / n;
    for (let j = 0; j < 10; j++) for (let i = 0; i <= n; i++) {
      const off = j % 2 ? 0.5 : 0;
      const [a, b] = [Math.max(0.003, (i - off) * wide + 0.003), Math.min(q.long - 0.003, (i + 1 - off) * wide - 0.003)];
      if (b - a < 0.03) continue;
      const y = FOOT + j * bh;
      const hex = j === 7 ? two : one;
      const by = 0.85 + own(i, j, seed) * 0.3;
      // (What shines in it lies along its upper edge.)
      const [lo, hi] = [flat((a + b) / 2, y, hex, by * 0.85), flat((a + b) / 2, y + bh, hex, by * 1.3)];
      o.tri([a, y + 0.003, z + 0.004], [b, y + 0.003, z + 0.004], [b, y + bh - 0.003, z + 0.004], lo, lo, hi);
      o.tri([a, y + 0.003, z + 0.004], [b, y + bh - 0.003, z + 0.004], [a, y + bh - 0.003, z + 0.004], lo, hi, hi);
    }
    o.quad(0, edge, q.long, edge + 0.05, z + 0.012, lit(two, 0.8));
  } else {
    // Boards set upright to the height of the lamps, a ledge along them, paint above.
    const edge = 1.62;
    field(o, q, edge, TOP, z, smooth, 7, () => f.wall);
    const n = Math.max(2, Math.round(q.long / 0.115));
    const wide = q.long / n;
    for (let i = 0; i < n; i++) {
      const by = 0.93 + own(i, 1, seed) * 0.14;
      const [a, b] = [i * wide, (i + 1) * wide];
      // (A groove, a lit edge, and the board.)
      for (const [u, v, t] of [[a, a + 0.009, 0.45], [a + 0.009, a + 0.018, 1.22], [a + 0.018, b, 1]] as const) for (const [c, d] of [[FOOT, 1.3], [1.3, edge]] as const) {
        const [lo, hi] = [flat(u, c, one, by * t), flat(u, d, one, by * t)];
        o.tri([u, c, z], [v, c, z], [v, d, z], lo, lo, hi);
        o.tri([u, c, z], [v, d, z], [u, d, z], lo, hi, hi);
      }
    }
  }
}

type Room = { x0: number; x1: number; depth: number; look: number; open?: readonly [boolean, boolean] };
export function diningWalls(k: Kit, q: Room, lamps: readonly number[], wall: number): void {
  const f = finishOf(q.look) ?? { kind: FINISHES[(q.look >>> 13) % 2 ? 3 : 0]!, wall, on: [wall, new THREE.Color(wall).multiplyScalar(1.25).getHex()] as const };
  dress(k, q, f, lamps);
}

/** The walls of a room in finish `f`, `lamps` on the back one; `null`: that one is hidden by what stands against it. */
export function dress(k: Kit, q: Room, f: Finish, lamps: readonly number[] | null): void {
  const { x0, x1, depth, look } = q;
  const w = x1 - x0;
  // Those that hang over the room (shops.ts) light the side walls, high up and wide.
  const near = [-0.9, -2.5].filter((z) => z > -depth);
  const walls: [number, number, number, Wall][] = lamps ? [[x0, -depth, 0, { long: w, tone: 0.82, lamps: lamps.map((x) => [x - x0, LAMP.y, 0.72] as const) }]] : [];
  // (They begin a hand behind the glass, inside the window's own panelling.)
  const FROM = 0.1;
  const side = 0.42 / Math.max(1, w / 6);
  if (!q.open?.[0]) walls.push([x0, -FROM, Math.PI / 2, { long: depth - FROM, tone: 0.74, lamps: near.map((z) => [-z - FROM, 2.05, side] as const) }]);
  if (!q.open?.[1]) walls.push([x1, -depth, -Math.PI / 2, { long: depth - FROM, tone: 0.78, lamps: near.map((z) => [depth + z, 2.05, side] as const) }]);
  walls.forEach(([x, z, yaw, at], i) => k.move(x, 0, z, () => {
    k.fine(() => {
      const o = new Faces();
      finish(o, f, at, (look % 97) + i * 13);
      o.put(k);
      if (f.kind === 'boards') k.box('shop', at.long / 2, 1.62, 0.03, at.long, 0.03, 0.06, f.on[1], 0, (_, n) => (n.y > 0.5 ? 1.15 : 0.8));
    });
    // From across the street: the colour it has there, and the light on it.
    k.afar(() => {
      const o = new Faces();
      const low = f.kind === 'brick' ? TOP : f.kind === 'tiles' ? 1.82 : f.kind === 'boards' ? 1.62 : f.kind === 'glazed' ? 2 : TOP;
      const mean = f.kind === 'tiles' ? 0x9fb0c0 : f.on[0];
      const n = Math.max(2, Math.round(at.long / 0.6));
      field(o, at, FOOT, low, PROUD, n, low < TOP ? 1 : 3, () => mean);
      if (low < TOP) field(o, at, low, TOP, PROUD, n, 2, () => f.wall);
      o.put(k);
    });
  }, yaw));
}
