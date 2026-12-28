import type { Tier } from '../map/steps';
import { hash01 } from '../map/geom2d';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 728: a floor of stone laid as stone is: a row of long ones along its edge, the field in courses with broken joints,
 * no two next to each other quite of a colour. It lies on the box that was the whole floor, which is what shows between them.
 */
export const JOINT = 0x6e6a62;
const TONES = [0xb4aea2, 0xa8a399, 0xbdb7aa, 0xa29d94, 0xb0a898, 0xaaa8a2] as const;
export interface Flag { x0: number; x1: number; z0: number; z1: number; c: number }

/** The stones of a floor from (x0, z0) to (x1, z1), `edge` telling which sides have long ones: `z1` the last row, `x1` the last column. */
export function flags(x0: number, x1: number, z0: number, z1: number, edge: { z1?: boolean; x1?: boolean } = {}, seed = 1): Flag[] {
  const out: Flag[] = [];
  const gap = 0.007;
  const put = (a: number, b: number, c: number, d: number, n: number): void => void out.push({ x0: a + gap, x1: b - gap, z0: c + gap, z1: d - gap, c: TONES[Math.floor(hash01(seed * 131 + n, Math.round((a + c) * 50)) * TONES.length)]! });
  const deep = 0.4;
  const [fx, fz] = [edge.x1 ? x1 - deep : x1, edge.z1 ? z1 - deep : z1];
  const long = (from: number, to: number, lay: (a: number, b: number, n: number) => void): void => {
    const n = Math.max(1, Math.round((to - from) / 1.35));
    for (let i = 0; i < n; i++) lay(from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n, i);
  };
  if (edge.z1) long(x0, x1, (a, b, n) => put(a, b, fz, z1, n + 900));
  if (edge.x1) long(z0, fz, (a, b, n) => put(fx, x1, a, b, n + 1900));
  const rows = Math.max(1, Math.round((fz - z0) / 0.62));
  const high = (fz - z0) / rows;
  for (let j = 0; j < rows; j++) {
    let x = x0;
    for (let n = 0; x < fx - 1e-6; n++) {
      let next = x + (n === 0 ? 0.35 + 0.5 * hash01(j + seed * 17, 3) : 0.72 + 0.5 * hash01(j * 57 + n, seed));
      if (fx - next < 0.4) next = fx;
      put(x, next, z0 + j * high, z0 + (j + 1) * high, j * 57 + n);
      x = next;
    }
  }
  return out;
}

export function flagstones(k: Kit, list: readonly Flag[], y: number): void {
  k.fine(() => {
    for (const f of list) k.poly('granite', [[f.x0, y, f.z1], [f.x1, y, f.z1], [f.x1, y, f.z0], [f.x0, y, f.z0]], f.c, [[f.x0, f.z1], [f.x1, f.z1], [f.x1, f.z0], [f.x0, f.z0]]);
  });
  // From across the square, one sheet of what they come to together.
  k.afar(() => {
    const [a, b, c, d] = [Math.min(...list.map((f) => f.x0)), Math.max(...list.map((f) => f.x1)), Math.min(...list.map((f) => f.z0)), Math.max(...list.map((f) => f.z1))];
    k.poly('granite', [[a, y, d], [b, y, d], [b, y, c], [a, y, c]], 0xada79c, [[a, d], [b, d], [b, c], [a, c]]);
  });
}

/** The joints of a flight's stones, on tread and riser, each step's between those of the one below. `sides`: which faces have a tread (+x always). */
export function stepJoints(k: Kit, flight: readonly Tier[], tread: number, sides: { z: boolean; way: 1 | -1 }): void {
  k.fine(() =>
    flight.forEach((t, i) => {
      const low = i ? flight[i - 1]!.y : 0;
      const x = sides.way > 0 ? t.x1 : t.x0;
      const [d, h] = [0.009, 0.004];
      const n = Math.max(1, Math.round((t.z1 - t.z0) / 1.5));
      for (let j = 1; j < n; j++) {
        const z = t.z0 + ((t.z1 - t.z0) * (j + (i % 2 ? 0.25 : -0.25))) / n;
        const back = i + 1 < flight.length ? tread : 0.3;
        k.box('granite', x + (sides.way * h) / 2, low, z, h, t.y - low - 0.012, d, JOINT);
        k.box('granite', x - (sides.way * back) / 2, t.y - 0.01, z, back - 0.03, 0.01 + h, d, JOINT);
      }
      if (!sides.z) return;
      const m = Math.max(1, Math.round((t.x1 - t.x0) / 1.5));
      for (let j = 1; j < m; j++) for (const s of [-1, 1]) {
        const px = t.x0 + ((t.x1 - t.x0) * (j + (i % 2 ? 0.25 : -0.25))) / m;
        const face = s > 0 ? t.z1 : t.z0;
        k.box('granite', px, low, face + (s * h) / 2, d, t.y - low - 0.012, h, JOINT);
        if (i + 1 < flight.length) k.box('granite', px, t.y - 0.01, face - (s * tread) / 2, d, 0.01 + h, tread - 0.03, JOINT);
      }
    }));
}
