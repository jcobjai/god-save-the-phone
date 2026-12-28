import type { Color } from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 717: what a delicatessen hangs from its rail and puts in its window besides cheese: hams in a net, salamis
 * tied with string; and bowls of olives. (They were balls, sticks and drums.)
 */
const STRING = 0xe8dcc0;
const N = 10;

/** Turned about the upright, lit from the street's side and from above; `rings` go up. */
function meat(o: Faces, x: number, z: number, rings: readonly (readonly [number, number])[], c: number, spots: number): void {
  const at = (i: number, j: number): number[] => { const t = (i / N) * 6.2832; return [x + Math.cos(t) * rings[j]![0], rings[j]![1], z + Math.sin(t) * rings[j]![0]]; };
  const tone = (i: number, j: number): Color => {
    const t = ((i % N) / N) * 6.2832;
    const lift = (rings[j]![1] - rings[0]![1]) / (rings[rings.length - 1]![1] - rings[0]![1]);
    return col(c, 0.62 + 0.3 * Math.max(0, Math.sin(t)) + 0.12 * Math.cos(t) + 0.16 * lift + (hash01((i % N) * 13 + j * 7, 717) - 0.5) * spots);
  };
  for (let j = 1; j < rings.length; j++) for (let i = 0; i < N; i++) {
    if (rings[j - 1]![0] > 0) o.tri(at(i, j - 1), at(i + 1, j - 1), at(i + 1, j), tone(i, j - 1), tone(i + 1, j - 1), tone(i + 1, j));
    if (rings[j]![0] > 0) o.tri(at(i, j - 1), at(i + 1, j), at(i, j), tone(i, j - 1), tone(i + 1, j), tone(i, j));
  }
}
/** String round it at height y where it is r thick, drawn in a little. */
function tie(o: Faces, x: number, y: number, z: number, r: number): void {
  for (let i = 0; i < N; i++) {
    const p = (k: number, dy: number): number[] => { const t = (k / N) * 6.2832; return [x + Math.cos(t) * (r + 0.0025), y + dy, z + Math.sin(t) * (r + 0.0025)]; };
    const c = col(STRING, 0.75 + 0.25 * Math.sin((i / N) * 6.2832));
    o.tri(p(i, -0.003), p(i + 1, -0.003), p(i + 1, 0.003), c);
    o.tri(p(i, -0.003), p(i + 1, 0.003), p(i, 0.003), c);
  }
}

/** Hung by its shank from `top`, R at its fattest. */
export function ham(k: Kit, x: number, top: number, z: number, R: number, c: number): void {
  const o = new Faces();
  const f = top - 0.15 - R * 2.55;
  const shape = [[0, 0], [0.55, 0.07], [0.88, 0.32], [1, 0.75], [0.93, 1.2], [0.66, 1.65], [0.36, 2.05], [0.24, 2.35], [0.28, 2.5], [0, 2.55]] as const;
  meat(o, x, z, shape.map(([r, y]) => [r * R, f + y * R]), c, 0.16);
  for (const [r, y] of [[0.9, 0.36], [1, 0.75], [0.93, 1.2], [0.66, 1.65]] as const) tie(o, x, f + y * R, z, r * R);
  o.stick([x, top - 0.15, z], [x + 0.0005, top - 0.006, z], 0.006, col(STRING));
  o.tri([x - 0.004, top - 0.17, z], [x + 0.004, top - 0.17, z], [x, top, z], col(STRING));
  k.fine(() => o.put(k));
  k.afar(() => k.ball('shop', x, f + R, z, R, c, 1.25, 8));
}
/** Hung from `top`, `h` long. */
export function salami(k: Kit, x: number, top: number, z: number, h: number, c: number): void {
  const o = new Faces();
  const [r, hi] = [0.038 + h * 0.03, top - 0.12];
  meat(o, x, z, [[0, 0], [0.6, 0.02], [0.95, 0.1], [1, 0.35], [1.03, 0.65], [0.95, 0.9], [0.5, 0.98], [0.12, 1]].map(([a, y]) => [a! * r, hi - h + y! * h]), c, 0.3);
  for (const y of [0.12, 0.38, 0.64, 0.88]) tie(o, x, hi - h + y * h, z, r);
  o.tri([x - 0.004, hi - 0.01, z], [x + 0.004, hi - 0.01, z], [x, top, z], col(STRING));
  k.fine(() => o.put(k));
  k.afar(() => k.tube('shop', x, hi - h, z, r, r, h, c, 6));
}
const REDS = [0x9a3a2a, 0x7a2a22, 0xb0503e] as const;
/** From a rail between two walls at x0 and x1: `picks` says how many and which reds. */
export function hangings(k: Kit, x0: number, x1: number, z: number, picks: readonly number[]): void {
  k.rod('shop', [x0, 2.56, z], [x1, 2.56, z], 0.012, 0xb8bcc0, 8);
  picks.forEach((p, i) => {
    const x = x0 + 0.35 + ((x1 - x0 - 0.7) * i) / (picks.length - 1);
    if (i % 3) salami(k, x, 2.55, z + (i % 2 ? 0.03 : -0.03), 0.3 + ((i * 5) % 4) * 0.045, REDS[p % 3]!);
    else ham(k, x, 2.55, z, 0.125, 0xb8683a);
  });
}

const OLIVES = [[0x5a6a2a, 0x8a9a3e], [0x2e2430, 0x54404e], [0xb83a26, 0xe0703a], [0xd8c088, 0xf2e2b4]] as const;
/** A glazed bowl, R across the half, heaped. */
export function bowl(k: Kit, x: number, y: number, z: number, R: number, n: number): void {
  const o = new Faces();
  const glaze = [0xe8e0cc, 0x3a6a8a, 0xb86a3a][n % 3]!;
  o.turned(x, z, [[R * 0.5, y, col(glaze, 0.5)], [R * 0.8, y + R * 0.3, col(glaze, 0.8)], [R, y + R * 0.68, col(glaze, 1.05)], [R * 0.93, y + R * 0.7, col(glaze, 1.25)], [R * 0.86, y + R * 0.55, col(glaze, 0.5)]], 12);
  const [lo, hi] = OLIVES[n % OLIVES.length]!;
  o.turned(x, z, [[R * 0.88, y + R * 0.58, col(lo, 0.45)], [0, y + R * 0.82, col(lo, 0.7)]], 8);
  for (let i = 0; i < 20; i++) {
    const [t, d] = [i * 2.4, R * 0.8 * Math.sqrt((i + 0.5) / 20)];
    const [px, pz, py, r] = [x + Math.cos(t) * d, z + Math.sin(t) * d, y + R * (0.82 - 0.26 * (d / R)), 0.0135];
    // Four sides to a point: it is the size of an olive.
    for (let q = 0; q < 4; q++) {
      const [a, b] = [q * 1.571 + i, (q + 1) * 1.571 + i];
      o.tri([px + Math.cos(a) * r, py, pz + Math.sin(a) * r], [px + Math.cos(b) * r, py, pz + Math.sin(b) * r], [px, py + r * 1.1, pz], col(lo, 0.9), col(lo, 0.9), col(hi, 1.2));
    }
  }
  k.fine(() => o.put(k));
  k.afar(() => k.tube('shop', x, y, z, R * 0.6, R, R * 0.7, glaze, 8));
}
