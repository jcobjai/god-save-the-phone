import { BAKE } from '../config';
import type { CollisionData, RoadEdge, XZ } from './types';

const F = BAKE.footway;

/** Where a road's kerbs are along it (step 346): half its width (m) to the left and right of its line, every `step` m. */
export interface Kerbs {
  step: number;
  left: number[];
  right: number[];
}

/** How far it is from the middle of a road to its kerb at `along` m, on the side of `side` (less than 0: left). */
export function halfAt(r: RoadEdge, along: number, side: number): number {
  const list = r.kerbs && (side < 0 ? r.kerbs.left : r.kerbs.right);
  if (!list?.length) return r.width / 2;
  const i = Math.max(0, Math.min(list.length - 1, along / r.kerbs!.step));
  const [a, b] = [list[Math.floor(i)]!, list[Math.ceil(i)]!];
  return a + (b - a) * (i - Math.floor(i));
}

const over = (l: readonly number[], n: number, of: (...v: number[]) => number): number[] => l.map((_, i) => of(...l.slice(Math.max(0, i - n), i + n + 1)));

/**
 * The roads with their kerbs, as the bake has laid them beside the walls (`besideWalls` in `scripts/lib/footways.ts`):
 * a road is as wide as `width` says, but where a wall stands close to it, a pavement is left and it is narrower.
 */
export function withKerbs(roads: readonly RoadEdge[], walls: CollisionData['walls'], step = 1): RoadEdge[] {
  const CELL = 12;
  const cells = new Map<number, [XZ, XZ][]>();
  const key = (i: number, j: number): number => (i + 4096) * 8192 + j + 4096;
  for (const w of walls) {
    if (w.y0 >= 2.5) continue;
    const n = w.ring.length;
    for (let i = 0; i < n; i += 2) {
      const a: XZ = [w.ring[i]!, w.ring[i + 1]!];
      const b: XZ = [w.ring[(i + 2) % n]!, w.ring[(i + 3) % n]!];
      for (let p = Math.floor((Math.min(a[0], b[0]) - 0.5) / CELL); p <= Math.floor((Math.max(a[0], b[0]) + 0.5) / CELL); p++)
        for (let q = Math.floor((Math.min(a[1], b[1]) - 0.5) / CELL); q <= Math.floor((Math.max(a[1], b[1]) + 0.5) / CELL); q++) {
          const l = cells.get(key(p, q));
          if (l) l.push([a, b]);
          else cells.set(key(p, q), [[a, b]]);
        }
    }
  }
  const wallAt = (x: number, z: number, nx: number, nz: number, reach: number): number => {
    let far = Infinity;
    for (const d of [0, reach / 2, reach])
      for (const [a, b] of cells.get(key(Math.floor((x + nx * d) / CELL), Math.floor((z + nz * d) / CELL))) ?? []) {
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        const by = nx * dz - nz * dx;
        if (Math.abs(by) < 1e-6) continue;
        const t = ((a[0] - x) * dz - (a[1] - z) * dx) / by;
        const u = ((a[0] - x) * nz - (a[1] - z) * nx) / by;
        if (t > 0 && t < far && t <= reach && u >= 0 && u <= 1) far = t;
      }
    return far;
  };
  return roads.map((r) => {
    const half = r.width / 2;
    const core = F.mains.includes(r.class) ? F.core.main : F.core.usual;
    if (half <= core) return r;
    const [left, right]: [number[], number[]] = [[], []];
    let [i, gone] = [1, 0];
    const lens = r.points.map((p, k) => (k ? Math.hypot(p[0] - r.points[k - 1]![0], p[1] - r.points[k - 1]![1]) : 0));
    const total = lens.reduce((s, l) => s + l, 0);
    for (let s = 0; s <= total + step; s += step) {
      const at = Math.min(s, total);
      while (i < r.points.length - 1 && at > gone + lens[i]!) gone += lens[i++]!;
      const [a, b] = [r.points[i - 1]!, r.points[i]!];
      const l = lens[i]! || 1;
      const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const [x, z] = [a[0] + ux * (at - gone), a[1] + uz * (at - gone)];
      // To the right of (ux, uz) is (-uz, ux): z goes south.
      for (const [list, side] of [[left, -1], [right, 1]] as const) {
        const wall = wallAt(x, z, -uz * side, ux * side, half + F.wide);
        // (One this near the middle is a house the road goes through.)
        list.push(wall < 1 ? core : Math.min(half, Math.max(F.core.least, wall - F.sill), Math.max(core, wall - F.wide)));
      }
    }
    // Small steps back in the row are gone over straight, as the bake does it.
    const n = Math.round(F.even / step);
    const even = (l: number[]): number[] => over(over(l, n, Math.min), n, Math.max);
    const kerbs = { step, left: even(left), right: even(right) };
    return [...kerbs.left, ...kerbs.right].some((h) => h < half - 0.05) ? { ...r, kerbs } : r;
  });
}
