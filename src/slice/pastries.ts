import * as THREE from 'three';
import { type Faces, col } from './faces';

/**
 * GFX-MAP, step 705: small baked things, each a few dozen triangles whose colour runs from corner to corner, so that they
 * look round: tarts with berries on custard, éclairs, iced rings with sprinkles, buns split and filled; step 706:
 * croissants in their folds, and rolls. Each stands with its foot at (x, y, z).
 */
export const PASTRIES = ['tart', 'eclair', 'ring', 'bun'] as const;
export type Pastry = (typeof PASTRIES)[number];
type P3 = readonly [number, number, number];
const [CRUST, DARK, CREAM] = [0xd09448, 0x8a5222, 0xfbf0d8];
const ICED = [0xf08cae, 0x4a2414, 0xf8ead0, 0xa8dcc0, 0xf6d860] as const;
const BERRIES = [[0xc41e2e, 0xf4606a], [0x2c2c5c, 0x6a70b8], [0xc41e2e, 0xf4606a], [0x5a9a34, 0xb8d870]] as const;
const SPRINKLES = [0xffffff, 0xffd84a, 0x5ac0ea, 0xff7ab0] as const;

/** A berry or the like: a dome of five sides, bright at its top. */
export function dome(o: Faces, x: number, y: number, z: number, r: number, h: number, low: number, high: number, n = 5): void {
  o.turned(x, z, [[r, y, col(low)], [r * 0.72, y + h * 0.7, col(high, 0.85)], [0, y + h, col(high, 1.15)]], n);
}

export function pastry(o: Faces, what: Pastry, x: number, y: number, z: number, n: number): void {
  if (what === 'tart') {
    // A fluted case, custard, three berries and a glint on it.
    const N = 12;
    const ring = (r: number, h: number, i: number): P3 => [x + Math.cos((i / N) * Math.PI * 2) * r, y + h, z + Math.sin((i / N) * Math.PI * 2) * r];
    for (let i = 0; i < N; i++) {
      const [a, b] = [i % 2 ? 0.052 : 0.046, i % 2 ? 0.046 : 0.052];
      const [c, d] = [col(i % 2 ? CRUST : DARK, 1.05), col(i % 2 ? DARK : CRUST, 1.05)];
      o.tri(ring(0.036, 0, i), ring(0.036, 0, i + 1), ring(b, 0.03, i + 1), col(DARK, 0.8), col(DARK, 0.8), d);
      o.tri(ring(0.036, 0, i), ring(b, 0.03, i + 1), ring(a, 0.03, i), col(DARK, 0.8), d, c);
      if (i % 2 === 0) o.tri(ring(0.045, 0.026, i), ring(0.045, 0.026, i + 2), [x, y + 0.03, z], col(0xe8b850), col(0xe8b850), col(0xffe08a));
    }
    const [low, high] = BERRIES[n % BERRIES.length]!;
    for (let i = 0; i < 3; i++) dome(o, x + Math.cos(i * 2.1 + n) * 0.02, y + 0.027, z + Math.sin(i * 2.1 + n) * 0.02, 0.0175, 0.026, low, high, 4);
  } else if (what === 'eclair') {
    const top = ICED[[1, 1, 2, 0][n % 4]!]!;
    o.turned(x, z, [[0.022, y, col(DARK, 0.75)], [0.027, y + 0.031, col(CRUST, 1.12)]], 8, 1, 2.2);
    o.turned(x, z, [[0.0265, y + 0.03, col(top, 0.75)], [0.018, y + 0.043, col(top, 1.05)], [0, y + 0.047, col(top, 1.5)]], 8, 1, 2.15);
    // A line piped along it.
    for (let i = 0; i < 4; i++) {
      const [z0, z1, s] = [z - 0.034 + i * 0.017, z - 0.017 + i * 0.017, i % 2 ? 0.007 : -0.007];
      o.tri([x + s, y + 0.0485, z0], [x + s + 0.004, y + 0.0485, z0], [x - s, y + 0.0485, z1], col(n % 4 === 2 ? 0x4a2414 : CREAM));
    }
  } else if (what === 'ring') {
    const ice = ICED[n % ICED.length]!;
    o.turned(x, z, [[0.044, y, col(DARK)], [0.052, y + 0.018, col(CRUST)]], 9);
    o.turned(x, z, [[0.053, y + 0.018, col(ice, 0.75)], [0.036, y + 0.037, col(ice, 1.12)], [0.014, y + 0.02, col(ice, 0.55)]], 9);
    for (let i = 0; i < 7; i++) {
      const [a, r] = [i * 2.4 + n, 0.03 + (i % 3) * 0.006];
      const [cx, cz, t] = [x + Math.cos(a) * r, z + Math.sin(a) * r, i * 1.9];
      const [ux, uz] = [Math.cos(t) * 0.006, Math.sin(t) * 0.006];
      const h = y + 0.0385;
      o.tri([cx - ux, h, cz - uz], [cx + ux, h, cz + uz], [cx - uz * 0.5, h, cz + ux * 0.5], col(SPRINKLES[(i + n) % 4]!));
    }
  } else {
    // Split, filled till it stands open, sugared.
    o.turned(x, z, [[0.036, y, col(DARK, 0.8)], [0.046, y + 0.02, col(CRUST)], [0.0461, y + 0.021, col(CREAM, 0.85)], [0.047, y + 0.037, col(CREAM, 1.05)], [0.0471, y + 0.038, col(DARK)], [0.033, y + 0.062, col(CRUST, 1.1)], [0, y + 0.071, col(0xf6e6cc)]], 7);
    if (n % 2) dome(o, x, y + 0.069, z, 0.012, 0.018, 0xa81824, 0xf05a62, 4);
  }
}

/** What hangs over the edge of a shelf at height y from x0 to x1: paper, cut in rounds. */
export function doily(o: Faces, x0: number, x1: number, y: number, z: number, c = 0xffffff): void {
  const n = Math.max(1, Math.round((x1 - x0) / 0.085));
  const w = (x1 - x0) / n;
  const [top, tip] = [col(c), col(c, 0.9)];
  o.tri([x0, y, z], [x0, y - 0.022, z], [x1, y - 0.022, z], top, tip, tip);
  o.tri([x0, y, z], [x1, y - 0.022, z], [x1, y, z], top, tip, top);
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w;
    const at = (u: number, v: number): P3 => [a + u * w, y - v, z];
    o.tri(at(0, 0.022), at(0.28, 0.044), at(1, 0.022), tip);
    o.tri(at(1, 0.022), at(0.28, 0.044), at(0.72, 0.044), tip);
  }
}

/** `long` from tip to tip, its hollow side to +z, turned by `yaw`: six folds, dark on their ridges, pale between. */
export function croissant(o: Faces, x: number, y: number, z: number, long: number, yaw: number, tone: number): void {
  const N = 6;
  const [cs, sn] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (i: number, j: number): P3 => {
    const t = (i / N) * 2 - 1;
    // Across: from the table in front, over the top, to the table behind.
    const a = [0.12, 0.36, 0.7, 1][j]! * Math.PI;
    const r = long * 0.235 * (1 - Math.abs(t) ** 3) * (i % 2 ? 1.1 : 0.95);
    const [lx, ly, lz] = [t * long * 0.5, Math.sin(a) * r * 1.05, Math.cos(a) * r - long * 0.2 * (1 - t * t) + long * 0.13];
    return [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
  };
  const shade = (i: number, j: number): THREE.Color => col(tone, (i % 2 ? 1.22 : 0.66) * (j === 0 || j === 3 ? 0.7 : 1.05));
  for (let i = 0; i < N; i++)
    for (let j = 0; j < 3; j++) {
      if (i < N - 1) o.tri(at(i, j), at(i + 1, j), at(i + 1, j + 1), shade(i, j), shade(i + 1, j), shade(i + 1, j + 1));
      if (i > 0) o.tri(at(i, j), at(i + 1, j + 1), at(i, j + 1), shade(i, j), shade(i + 1, j + 1), shade(i, j + 1));
    }
}

/** A round roll with flour on it. */
export function roll(o: Faces, x: number, y: number, z: number, r: number, h: number, tone: number, n: number): void {
  o.turned(x, z, [[r, y, col(tone, 0.6)], [r * 0.6, y + h * 0.86, col(tone, 1.2)]], 7);
  const N = 7;
  const at = (i: number): P3 => [x + Math.cos((i / N) * Math.PI * 2) * r * 0.6, y + h * 0.86, z + Math.sin((i / N) * Math.PI * 2) * r * 0.6];
  for (let i = 0; i < N; i++) o.tri(at(i), at(i + 1), [x, y + h, z], col(tone, 1.2), col(tone, 1.2), col((i + n) % 3 ? 0xf0dcb4 : tone, 1.05));
}
