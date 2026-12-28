import { halfAt } from '../map/kerbs';
import type { RoadEdge } from '../map/types';

export interface SurfaceHit {
  /** Nearest road and the distance to its centre-line, or edge -1. */
  edge: number;
  distance: number;
  alley: boolean;
  /** On a carriageway patrol vehicles use. */
  road: boolean;
}

/** What kind of ground a point is on, from the road centre-lines (pavement and park count as "not road"). */
export class Surface {
  private readonly grid = new Map<number, { e: number; ax: number; az: number; bx: number; bz: number }[]>();
  private static readonly CELL = 24;

  constructor(private readonly edges: readonly RoadEdge[]) {
    edges.forEach((r, e) => {
      for (let i = 0; i + 1 < r.points.length; i++) {
        const [ax, az] = r.points[i]!;
        const [bx, bz] = r.points[i + 1]!;
        const C = Surface.CELL;
        for (let cx = Math.floor(Math.min(ax, bx) / C); cx <= Math.floor(Math.max(ax, bx) / C); cx++)
          for (let cz = Math.floor(Math.min(az, bz) / C); cz <= Math.floor(Math.max(az, bz) / C); cz++) {
            const k = this.key(cx, cz);
            const list = this.grid.get(k);
            if (list) list.push({ e, ax, az, bx, bz });
            else this.grid.set(k, [{ e, ax, az, bx, bz }]);
          }
      }
    });
  }

  width(edge: number): number {
    return this.edges[edge]!.width;
  }

  /** Step 346: is a point between the kerbs of that road, where they are beside it? */
  within(x: number, z: number, edge: number): boolean {
    const r = this.edges[edge]!;
    let [best, along, side, gone] = [Infinity, 0, 1, 0];
    for (let i = 1; i < r.points.length; i++) {
      const [ax, az] = r.points[i - 1]!;
      const [dx, dz] = [r.points[i]![0] - ax, r.points[i]![1] - az];
      const l = Math.hypot(dx, dz);
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l || 1)));
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d < best) [best, along, side] = [d, gone + l * t, dx * (z - az) - dz * (x - ax)];
      gone += l;
    }
    return best < halfAt(r, along, side);
  }

  private key(cx: number, cz: number): number {
    return (cx + 512) * 4096 + cz + 512;
  }

  /** The nearest road with a name within `reach` metres (at most two cells), or -1 (FB-1211-14). */
  named(x: number, z: number, reach: number): number {
    const C = Surface.CELL;
    const cx = Math.floor(x / C);
    const cz = Math.floor(z / C);
    let best = -1;
    let bestD = reach;
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++)
        for (const s of this.grid.get(this.key(cx + i, cz + j)) ?? []) {
          if (!this.edges[s.e]!.name) continue;
          const dx = s.bx - s.ax;
          const dz = s.bz - s.az;
          const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
          const d = Math.hypot(x - s.ax - dx * t, z - s.az - dz * t) - this.edges[s.e]!.width / 2;
          if (d < bestD) {
            bestD = d;
            best = s.e;
          }
        }
    return best;
  }

  at(x: number, z: number, out: SurfaceHit): SurfaceHit {
    out.edge = -1;
    out.distance = Infinity;
    out.alley = false;
    out.road = false;
    let insideMain = false;
    let insideAlley = false;
    const C = Surface.CELL;
    const cx = Math.floor(x / C);
    const cz = Math.floor(z / C);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const s of this.grid.get(this.key(cx + i, cz + j)) ?? []) {
          const dx = s.bx - s.ax;
          const dz = s.bz - s.az;
          const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
          const d = Math.hypot(x - s.ax - dx * t, z - s.az - dz * t);
          if (d < out.distance) {
            out.distance = d;
            out.edge = s.e;
          }
          const r = this.edges[s.e]!;
          if (d <= r.width / 2 + 0.4) {
            if (r.alley) insideAlley = true;
            else insideMain = true;
          }
        }
    out.road = insideMain;
    out.alley = insideAlley && !insideMain;
    return out;
  }
}

export function blankSurface(): SurfaceHit {
  return { edge: -1, distance: Infinity, alley: false, road: false };
}
