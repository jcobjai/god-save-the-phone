import { VERSUS } from '../config';
import type { Area } from './areas';
import type { LocalRect } from './projection';
import type { NavGraph, RoadEdge, XZ } from './types';

/** How far round the streets of a match it is known how far off they are (m): further than anybody asks. */
const ROUND = 40;
/** ...worked out for points this far apart (m). */
const CELL = 1;

/**
 * VERSUS (D-048): the streets of a match as a shape: everything within `VERSUS.area.beside` of the middle of one of its roads. Its edge
 * is where the barriers stand: straight across a side street, as it runs along the street that is ridden, and never across that one.
 */
export class Streets {
  /** Its roads and no others. */
  readonly roads: NavGraph<RoadEdge>;
  readonly rect: LocalRect;
  private readonly x0: number;
  private readonly z0: number;
  private readonly w: number;
  private readonly h: number;
  private readonly field: Float32Array;

  constructor(roads: NavGraph<RoadEdge>, readonly area: Pick<Area, 'roads'>) {
    this.roads = { nodes: roads.nodes, edges: area.roads.map((i) => roads.edges[i]!) };
    const D = VERSUS.area.beside;
    const R = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (const e of this.roads.edges)
      for (const [x, z] of e.points) {
        R.minX = Math.min(R.minX, x - D);
        R.maxX = Math.max(R.maxX, x + D);
        R.minZ = Math.min(R.minZ, z - D);
        R.maxZ = Math.max(R.maxZ, z + D);
      }
    this.rect = R;
    this.x0 = Math.floor(R.minX - ROUND);
    this.z0 = Math.floor(R.minZ - ROUND);
    this.w = Math.ceil((R.maxX + ROUND - this.x0) / CELL) + 1;
    this.h = Math.ceil((R.maxZ + ROUND - this.z0) / CELL) + 1;
    this.field = new Float32Array(this.w * this.h).fill((D + ROUND) ** 2);
    const far = D + ROUND;
    for (const e of this.roads.edges)
      for (let i = 1; i < e.points.length; i++) {
        const [[ax, az], [bx, bz]] = [e.points[i - 1]!, e.points[i]!];
        const [dx, dz] = [bx - ax, bz - az];
        const l2 = dx * dx + dz * dz || 1;
        const [i0, i1] = [Math.max(0, Math.floor(Math.min(ax, bx) - far - this.x0)), Math.min(this.w - 1, Math.ceil(Math.max(ax, bx) + far - this.x0))];
        const [j0, j1] = [Math.max(0, Math.floor(Math.min(az, bz) - far - this.z0)), Math.min(this.h - 1, Math.ceil(Math.max(az, bz) + far - this.z0))];
        for (let j = j0; j <= j1; j++)
          for (let k = i0; k <= i1; k++) {
            const [px, pz] = [this.x0 + k * CELL - ax, this.z0 + j * CELL - az];
            const t = Math.max(0, Math.min(1, (px * dx + pz * dz) / l2));
            const d = (px - dx * t) ** 2 + (pz - dz * t) ** 2;
            const c = j * this.w + k;
            if (d < this.field[c]!) this.field[c] = d;
          }
      }
    for (let c = 0; c < this.field.length; c++) this.field[c] = D - Math.sqrt(this.field[c]!);
  }

  /** How far in from the edge of them (m): negative beyond it. */
  depth(x: number, z: number): number {
    const u = (x - this.x0) / CELL;
    const v = (z - this.z0) / CELL;
    const i = Math.floor(u);
    const j = Math.floor(v);
    if (i < 0 || j < 0 || i >= this.w - 1 || j >= this.h - 1) return -ROUND;
    const f = this.field;
    const c = j * this.w + i;
    const [s, t] = [u - i, v - j];
    return (f[c]! * (1 - s) + f[c + 1]! * s) * (1 - t) + (f[c + this.w]! * (1 - s) + f[c + this.w + 1]! * s) * t;
  }

  /** Which way is in, at a point near the edge (a unit, into `out`). */
  inward(x: number, z: number, out: { x: number; z: number }): void {
    const [dx, dz] = [this.depth(x + 1, z) - this.depth(x - 1, z), this.depth(x, z + 1) - this.depth(x, z - 1)];
    const len = Math.hypot(dx, dz) || 1;
    out.x = dx / len;
    out.z = dz / len;
  }

  /** The edge of them, as closed lines. */
  outline(): XZ[][] {
    const { field: f, w } = this;
    // Where it crosses the lines between the points, joined up square by square.
    const next = new Map<number, number[]>();
    const at = new Map<number, XZ>();
    const cross = (c: number, down: boolean): number | null => {
      const o = down ? c + w : c + 1;
      const [a, b] = [f[c]!, f[o]!];
      if (a > 0 === b > 0) return null;
      const key = c * 2 + (down ? 1 : 0);
      const t = a / (a - b);
      const [i, j] = [c % w, Math.floor(c / w)];
      at.set(key, [this.x0 + (i + (down ? 0 : t)) * CELL, this.z0 + (j + (down ? t : 0)) * CELL]);
      return key;
    };
    const join = (a: number, b: number): void => {
      for (const [p, q] of [[a, b], [b, a]] as const) {
        const l = next.get(p);
        if (l) l.push(q);
        else next.set(p, [q]);
      }
    };
    for (let j = 0; j < this.h - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        const c = j * w + i;
        const k = [cross(c, false), cross(c + 1, true), cross(c + w, false), cross(c, true)].filter((v): v is number => v !== null);
        if (k.length === 2) join(k[0]!, k[1]!);
        else if (k.length === 4) {
          // Two corners in, across from each other: apart.
          const first = f[c]! > 0;
          join(k[0]!, first ? k[3]! : k[1]!);
          join(k[2]!, first ? k[1]! : k[3]!);
        }
      }
    const seen = new Set<number>();
    const out: XZ[][] = [];
    for (const start of next.keys()) {
      if (seen.has(start)) continue;
      const line: XZ[] = [];
      for (let k: number | undefined = start; k !== undefined; k = next.get(k)!.find((q) => !seen.has(q))) {
        seen.add(k);
        line.push(at.get(k)!);
      }
      out.push(line);
    }
    return out;
  }
}
