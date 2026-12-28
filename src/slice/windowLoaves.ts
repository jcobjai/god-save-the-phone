import type { Color } from 'three';
import { hash01 } from '../map/geom2d';
import { type Faces, col } from './faces';

/**
 * GFX-MAP, step 721: the bread in a baker's window, where one's nose is: tin loaves that have risen over the tin and split
 * along the top, round ones with the rings of the basket on them in flour and a cross cut in, and rolls in a basket.
 */
type P = readonly [number, number, number];
const FLOUR = 0xf4e4c0;

/** Across a tin loaf: how far out, how high, how brown. The tin ends where it is widest; above that it has risen. */
const RISEN = [[-0.054, 0, 0.62], [-0.059, 0.082, 0.95], [-0.071, 0.1, 1.5], [-0.066, 0.13, 1], [-0.036, 0.152, 0.78], [-0.012, 0.149, 1.05], [0.012, 0.149, 1.05], [0.036, 0.152, 0.86], [0.066, 0.13, 1.1], [0.071, 0.1, 1.5], [0.059, 0.082, 0.9], [0.054, 0, 0.55]] as const;
/** 24 cm long, its end to the street. */
export function tinLoaf(o: Faces, x: number, y: number, z: number, c: number, n: number): void {
  // (No two rise alike.)
  const [up, lean] = [0.92 + 0.16 * hash01(n, 721), (hash01(n, 722) - 0.5) * 0.012];
  const at = (j: number, i: number): P => {
    const [u, v] = RISEN[j]!;
    const [end, s] = ([[-0.118, 0.94], [-0.1, 1], [0.1, 1], [0.118, 0.94]] as const)[i]!;
    return [x + u * s + (v > 0.1 ? lean : 0), y + (v > 0.1 ? 0.1 + (v - 0.1) * up * s : v), z + end];
  };
  const tone = (j: number, i: number): Color => (j === 5 || j === 6 ? col(FLOUR, i === 1 || i === 2 ? 0.95 : 0.7) : col(c, RISEN[j]![2] * (i === 0 ? 0.6 : i === 3 ? 0.92 : 1)));
  for (let j = 1; j < RISEN.length; j++) for (let i = 1; i < 4; i++) {
    o.tri(at(j - 1, i - 1), at(j - 1, i), at(j, i), tone(j - 1, i - 1), tone(j - 1, i), tone(j, i));
    o.tri(at(j - 1, i - 1), at(j, i), at(j, i - 1), tone(j - 1, i - 1), tone(j, i), tone(j, i - 1));
  }
  const mid: P = [x, y + 0.075, z + 0.121];
  for (let j = 0; j < RISEN.length; j++) o.tri(mid, at(j, 3), at((j + 1) % RISEN.length, 3), col(c, 1.12), col(c, 0.86), col(c, 0.86));
}

/** Round, R across the half. */
export function boule(o: Faces, x: number, y: number, z: number, R: number, c: number, n: number): void {
  const N = 14;
  // The basket's rings: brown, and flour where it touched.
  const up = [[0.84, 0, 0.5, 0], [1, 0.36, 0.9, 0.75], [0.93, 0.6, 1, 0.05], [0.76, 0.82, 1.05, 0.85], [0.5, 0.98, 1, 0.1], [0, 1.06, 1.05, 0.6]] as const;
  o.turned(x, z, up.map(([r, h, by, white]) => [r * R, y + h * R, col(c, by).lerp(col(FLOUR, 0.92), white * 0.62)]), N);
  // Cut across twice: pale within, burnt along the edge that lifted.
  const t = hash01(n, 723) * 1.5;
  const high = (d: number): number => y + R * (1.075 - 0.62 * d ** 2.6);
  for (const a of [t, t + 1.571]) {
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const p = (d: number, s: number, lift = 0): P => [x + (dx * d - dz * s) * R, high(Math.abs(d)) + lift, z + (dz * d + dx * s) * R];
    for (const [d0, d1, w0, w1] of [[-0.72, -0.3, 0.01, 0.1], [-0.3, 0.3, 0.1, 0.1], [0.3, 0.72, 0.1, 0.01]] as const) {
      o.tri(p(d0, -w0), p(d1, -w1), p(d1, w1), col(FLOUR, 1.02));
      o.tri(p(d0, -w0), p(d1, w1), p(d0, w0), col(FLOUR, 0.95));
      o.tri(p(d0, w0), p(d1, w1), p((d0 + d1) / 2, Math.max(w0, w1) + 0.05, 0.006), col(c, 0.5), col(c, 0.5), col(c, 0.75));
    }
  }
}

/** Rolls in a round basket: three below and two on top. */
export function basket(o: Faces, x: number, y: number, z: number, colours: readonly number[], n: number): void {
  const [W, D] = [0.135, 0.8];
  const cane = 0xb08a50;
  o.turned(x, z, [[W * 0.8, y, col(cane, 0.5)], [W * 0.93, y + 0.024, col(cane, 1)], [W * 0.95, y + 0.025, col(cane, 0.6)], [W * 1.02, y + 0.05, col(cane, 1.2)]], 9, 1, D);
  o.turned(x, z, [[W * 0.96, y + 0.034, col(cane, 0.35)], [0, y + 0.034, col(cane, 0.35)]], 6, 1, D);
  for (const [i, [u, v, h]] of ([[-0.068, 0.012, 0.03], [0.004, 0.05, 0.03], [0.07, 0.008, 0.03], [-0.028, -0.012, 0.066], [0.036, -0.004, 0.07]] as const).entries()) {
    const c = colours[(i + n) % colours.length]!;
    const r = 0.046 + 0.006 * hash01(n * 7 + i, 724);
    const [px, py, pz] = [x + u, y + h, z + v * D];
    o.turned(px, pz, [[r, py, col(c, 0.68)], [r * 0.8, py + r * 0.85, col(c, 1.1)], [0, py + r * 1.2, i % 2 ? col(FLOUR, 0.95) : col(c, 1.3)]], 7);
  }
}
