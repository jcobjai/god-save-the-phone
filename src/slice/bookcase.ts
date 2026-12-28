import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import type { Kit } from './kit';
import type { Room } from './taproom';

/** GFX-MAP, step 553: a bookshop's shelves, back and sides: sets, odd ones, one that leans where one was sold, a pile laid flat; cloth, leather and paper, with a label, gilt lines or a name down the back. */
export const CLOTH = [
  0x6a2a26, 0x28394e, 0x31483a, 0x8a7644, 0x40364c, 0xcfc3a6, 0x73502f, 0x232326, 0x7a8488, 0x96503a, 0x44666a, 0xb9a888, 0x55323a, 0xdcd6c8, 0x5c6a48, 0xa8783e, 0x3a4a68, 0x8c8478,
] as const;
const PAPER = 0xe4d9bf;
const GILT = 0xc2a05a;
export interface Volume {
  /** From the start of the row to its left side, its foot over the shelf, across the back, and up (m). */
  x: number;
  y: number;
  w: number;
  h: number;
  color: number;
  /** How far its head is to the left of its foot (m). */
  lean: number;
  /** On its back: nothing, a paper label, gilt lines, both, a name down it. */
  mark: 0 | 1 | 2 | 3 | 4;
}

const shaded = (c: number, by: number): number => {
  const of = (at: number): number => Math.min(255, Math.round(((c >> at) & 255) * by)) << at;
  return of(16) | of(8) | of(0);
};

/** What stands on `long` m of a shelf with `room` m over it. */
export function volumes(seed: number, long: number, room: number): Volume[] {
  const out: Volume[] = [];
  let i = 0;
  const next = (): number => hash01(seed + 0.5, i++);
  for (let x = 0; ; ) {
    if (long - x < 0.09) return out;
    const lot = next();
    const color = shaded(CLOTH[Math.floor(next() * CLOTH.length)]!, [0.82, 0.96, 1.1][Math.floor(next() * 3)]!);
    if (lot < 0.05 && long - x > 0.24) {
      // A pile laid flat.
      const n = 2 + Math.floor(next() * 4);
      for (let j = 0; j < n; j++) out.push({ x: x + 0.012 * next(), y: j * 0.036, w: 0.19 + 0.02 * next(), h: 0.034, color: j ? shaded(CLOTH[Math.floor(next() * CLOTH.length)]!, 1) : color, lean: 0, mark: 0 });
      x += 0.225;
      continue;
    }
    const set = lot < 0.3 ? 3 + Math.floor(next() * 5) : 1;
    const [w, h] = [set > 1 ? 0.04 + 0.022 * next() : 0.032 + 0.05 * next() ** 1.5, room * (0.6 + 0.34 * next())];
    const mark = (set > 1 ? 1 + Math.floor(next() * 3) : [0, 1, 2, 3, 4, 4, 1, 0][Math.floor(next() * 8)]!) as Volume['mark'];
    for (let j = 0; j < set && long - x >= w; j++) {
      out.push({ x, y: 0, w, h, color, lean: 0, mark });
      x += w + 0.002;
    }
    // One was sold, and the next leans into the gap.
    if (next() < 0.07 && long - x > 0.2) {
      const lean = 0.05 + 0.03 * next();
      out.push({ x: x + lean, y: 0, w: 0.036, h: room * 0.7, color: shaded(CLOTH[Math.floor(next() * CLOTH.length)]!, 1), lean, mark: 1 });
      x += lean + 0.04;
    }
  }
}

/** The faces of `row` one can see, by colour: `quad` takes corners as along the shelf, up, and out from the back of it. */
export function backs(row: readonly Volume[], deep: number, quad: (color: number, ...p: (readonly [number, number, number])[]) => void): void {
  row.forEach((b, i) => {
    const out = deep * (b.y ? 0.96 : 0.82 + (0.12 * (b.color & 7)) / 7);
    const at = (u: number, v: number, z = out): [number, number, number] => [b.x + b.w * u - b.lean * v, b.y + b.h * v, z];
    quad(b.color, at(0, 0), at(1, 0), at(1, 1), at(0, 1));
    quad(shaded(b.h < 0.05 ? b.color : PAPER, 0.62), at(0, 1), at(1, 1), at(1, 1, 0), at(0, 1, 0));
    // Its side, where the next is shorter or away.
    const [l, r] = [row[i - 1], row[i + 1]];
    const bare = (o: Volume | undefined, gap: number): boolean => !b.y && (!o || o.y > 0 || o.h < b.h - 0.015 || gap > 0.01);
    if (bare(l, l ? b.x - b.lean - l.x - l.w : 1)) quad(shaded(b.color, 0.6), at(0, 0, 0), at(0, 0), at(0, 1), at(0, 1, 0));
    if (bare(r, r ? r.x - r.lean - b.x - b.w : 1)) quad(shaded(b.color, 0.6), at(1, 0), at(1, 0, 0), at(1, 1, 0), at(1, 1));
    const on = (color: number, u0: number, u1: number, v0: number, v1: number): void => quad(color, at(u0, v0, out + 0.001), at(u1, v0, out + 0.001), at(u1, v1, out + 0.001), at(u0, v1, out + 0.001));
    const dark = ((b.color >> 16) & 255) + ((b.color >> 8) & 255) + (b.color & 255) < 330;
    if (b.mark === 1 || b.mark === 3) on(dark ? PAPER : 0x5a2622, 0.08, 0.92, 0.66, 0.79);
    if (b.mark === 2 || b.mark === 3) for (const v of [0.12, 0.88]) on(dark ? GILT : 0x3a2c22, 0, 1, v, v + 0.035);
    if (b.mark === 4) on(dark ? 0xd8ccb0 : 0x2a2a30, 0.34, 0.66, 0.24, 0.82);
  });
}

type Soup = Map<number, number[]>;
function gather(by: Soup, row: readonly Volume[], deep: number, [x, y, z]: readonly [number, number, number]): void {
  backs(row, deep, (color, ...p) => {
    const l = by.get(color) ?? [];
    for (const c of [0, 1, 2, 0, 2, 3]) l.push(x + p[c]![0], y + p[c]![1], z + p[c]![2]);
    by.set(color, l);
  });
}
function put(k: Kit, mat: string, by: Soup, shade?: Room['shade']): void {
  for (const [color, l] of by) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(l, 3));
    g.computeVertexNormals();
    k.add(mat, g, color, shade);
  }
}

/** One row of them from `at` along x, their backs to +z: a trolley's, a stall's, a café's. */
export function bookRow(k: Kit, mat: string, seed: number, long: number, room: number, deep: number, at: readonly [number, number, number] = [0, 0, 0], shade?: Room['shade']): void {
  const by: Soup = new Map();
  gather(by, volumes(seed, long, room), deep, at);
  put(k, mat, by, shade);
}

const [FOOT, STEP, WOOD] = [0.12, 0.37, 0x4a3220] as const;
/** The case along the back wall. */
export function bookcase(k: Kit, q: Room): void {
  const [x0, x1, back] = [q.x0 + 0.15, q.x1 - 0.15, -q.depth + 0.03];
  const w = x1 - x0;
  const box = (x: number, y: number, z: number, bw: number, h: number, d: number, c: number): void => k.box('shop', x, y, z, bw, h, d, c, 0, q.shade);
  const deep = 0.25;
  const shelves = Array.from({ length: 7 }, (_, i) => FOOT + i * STEP);
  const top = FOOT + 7 * STEP;
  // Its back is dark, or the wall shines between the books.
  k.poly('shop', [[x0, 0, back], [x1, 0, back], [x1, top, back], [x0, top, back]], shaded(WOOD, 0.5));
  for (const y of [...shelves, top]) box((x0 + x1) / 2, y - 0.03, back + deep / 2 + 0.005, w, 0.03, deep, WOOD);
  box((x0 + x1) / 2, top, back + deep / 2 + 0.015, w, 0.12, deep + 0.02, shaded(WOOD, 0.85));
  const bays = Math.max(1, Math.round(w / 1.15));
  const each = w / bays;
  k.fine(() => {
    for (let i = 0; i <= bays; i++) box(x0 + 0.02 + (i * (w - 0.04)) / bays, 0, back + deep / 2 + 0.008, 0.035, top, deep + 0.006, shaded(WOOD, 1.12));
    const by: Soup = new Map();
    for (const [j, y] of shelves.entries()) for (let i = 0; i < bays; i++) gather(by, volumes(q.look * 13 + j * 101 + i * 7, each - 0.05, STEP - 0.05), deep, [x0 + 0.03 + i * each, y, back]);
    // A little darker under the shelf above.
    put(k, 'shop', by, (p, n) => q.shade(p, n) * (1.22 - 0.36 * Math.max(0, ((p.y - FOOT + STEP) % STEP) / STEP)));
  });
  // From across the street: some blocks a shelf.
  k.afar(() => {
    for (const [j, y] of shelves.entries())
      for (let i = 0; i < bays; i++) {
        const of = (n: number): number => hash01(q.look + j * 31 + i, n);
        const cut = 0.3 + 0.4 * of(1);
        for (const [n, a, b] of [[2, 0, cut], [3, cut, 1]] as const) box(x0 + (i + (a + b) / 2) * each, y, back + deep * 0.4, each * (b - a) * 0.94, (STEP - 0.05) * (0.72 + 0.14 * of(n)), deep * 0.8, CLOTH[Math.floor(of(n + 4) * CLOTH.length)]!);
      }
  });
}
