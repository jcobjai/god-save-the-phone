import { KERBSIDE as K } from '../config';
import { halfAt, withKerbs } from './kerbs';
import type { CollisionData, NavData, NavGraph, PavementEdge, RoadEdge, XZ } from './types';

const CELL = 12;
const key = (i: number, j: number): number => (i + 4096) * 8192 + j + 4096;

/** Things with two ends, to look up by place. */
class Segments<T> {
  private readonly cells = new Map<number, { a: XZ; b: XZ; of: T }[]>();
  add(a: XZ, b: XZ, of: T, reach: number): void {
    const s = { a, b, of };
    for (let i = Math.floor((Math.min(a[0], b[0]) - reach) / CELL); i <= Math.floor((Math.max(a[0], b[0]) + reach) / CELL); i++)
      for (let j = Math.floor((Math.min(a[1], b[1]) - reach) / CELL); j <= Math.floor((Math.max(a[1], b[1]) + reach) / CELL); j++) {
        const l = this.cells.get(key(i, j));
        if (l) l.push(s);
        else this.cells.set(key(i, j), [s]);
      }
  }
  near(x: number, z: number): readonly { a: XZ; b: XZ; of: T }[] {
    return this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];
  }
}

/** What a point is to the road it is most in, or nearest to. */
interface Beside {
  /** How far outside its kerb (m), less than 0 in it. */
  out: number;
  /** Away from its middle, and along it. */
  nx: number;
  nz: number;
  tx: number;
  tz: number;
  from: number;
}

/** The map with its people on its pavements. */
export function withKerbside(nav: NavData, collision: CollisionData): NavData {
  const edges = withKerbs(nav.roads.edges, collision.walls);
  return { ...nav, roads: { ...nav.roads, edges }, pavements: kerbside(nav.pavements, edges, collision.walls) };
}

/**
 * GFX-MAP, step 220: the walking lines put on the pavements. They are mapped as drawn by hand, and our roads are as wide as their class says, so many lay
 * in the carriageway. A line along a road goes to the middle of what there is between kerb and wall, `room` says how far to either side of it people may
 * keep, and one that still goes into a road (over it, as a rule) is `low`.
 */
export function kerbside(graph: NavGraph<PavementEdge>, roads: readonly RoadEdge[], walls: CollisionData['walls'] = []): NavGraph<PavementEdge> {
  const ways = new Segments<{ r: RoadEdge; gone: number }>();
  for (const r of roads) {
    if (r.alley) continue;
    for (let i = 1, gone = 0; i < r.points.length; i++) {
      const [a, b] = [r.points[i - 1]!, r.points[i]!];
      ways.add(a, b, { r, gone }, r.width / 2 + K.most);
      gone += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
  }
  const sides = new Segments<null>();
  for (const w of walls) {
    if (w.y0 > K.headroom) continue;
    const n = w.ring.length;
    for (let i = 0; i < n; i += 2) sides.add([w.ring[i]!, w.ring[i + 1]!], [w.ring[(i + 2) % n]!, w.ring[(i + 3) % n]!], null, 0.5);
  }

  const beside = (x: number, z: number): Beside | null => {
    let best: Beside | null = null;
    for (const { a, b, of } of ways.near(x, z)) {
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const len = Math.hypot(dx, dz) || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (len * len)));
      const [nx, nz] = [x - a[0] - dx * t, z - a[1] - dz * t];
      const from = Math.hypot(nx, nz);
      const out = from - halfAt(of.r, of.gone + t * len, dx * nz - dz * nx);
      if (best && out >= best.out) continue;
      best = { out, nx: nx / (from || 1), nz: nz / (from || 1), tx: dx / len, tz: dz / len, from };
    }
    return best;
  };
  /** From (x, z) to the first wall that way, as far as `reach` m. */
  const wallAt = (x: number, z: number, nx: number, nz: number, reach: number): number => {
    let far = reach;
    for (let d = 0; d < reach + K.step; d += K.step)
      for (const { a, b } of sides.near(x + nx * d, z + nz * d)) {
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        const by = nx * dz - nz * dx;
        if (Math.abs(by) < 1e-6) continue;
        const t = ((a[0] - x) * dz - (a[1] - z) * dx) / by;
        const u = ((a[0] - x) * nz - (a[1] - z) * nx) / by;
        if (t > 0 && t < far && u >= 0 && u <= 1) far = t;
      }
    return far;
  };
  /** Where a point on a line going (dx, dz) belongs, and the room there. */
  const put = (p: XZ, dx: number, dz: number): { at: XZ; room: number } | null => {
    let [x, z] = p;
    let room = Infinity;
    for (let i = 0; i < 4; i++) {
      const b = beside(x, z);
      if (!b || b.out > K.most) break;
      if (i === 0 && (b.from < K.middle || Math.abs(b.tx * dx + b.tz * dz) < K.along)) return null;
      // Looked for from the middle of the road: some houses stand over the kerb.
      const half = b.from - b.out;
      const wide = wallAt(x - b.nx * b.from, z - b.nz * b.from, b.nx, b.nz, half + K.most * 2) - half;
      if (wide < K.least) return null;
      const want = Math.min(K.most, wide / 2);
      if (b.out < want) {
        x += b.nx * (want - b.out);
        z += b.nz * (want - b.out);
      }
      room = Math.min(room, Math.max(0.05, Math.min(Math.max(b.out, want), wide - Math.max(b.out, want)) - K.body));
      if (b.out >= want - 0.01) break;
    }
    if (room === Infinity) return null;
    const after = beside(x, z);
    return (after && after.out < 0) || Math.hypot(x - p[0], z - p[1]) > K.far ? null : { at: [x, z], room };
  };

  const nodes: XZ[] = [...graph.nodes];
  const moved = new Map<number, number>();
  for (const e of graph.edges) {
    if (e.kind !== 'footway' && e.kind !== 'sidewalk') continue;
    const n = e.points.length;
    for (const [node, p, q] of [[e.a, e.points[0]!, e.points[1]!], [e.b, e.points[n - 1]!, e.points[n - 2]!]] as const) {
      if (moved.has(node)) continue;
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const to = put(p, (q[0] - p[0]) / long, (q[1] - p[1]) / long);
      if (!to) continue;
      nodes[node] = to.at;
      moved.set(node, to.room);
    }
  }
  const edges = graph.edges.map((e): PavementEdge => {
    const [first, last] = [nodes[e.a]!, nodes[e.b]!];
    if (e.kind !== 'footway' && e.kind !== 'sidewalk') return moved.has(e.a) || moved.has(e.b) ? { ...e, points: [first, ...e.points.slice(1, -1), last] } : e;
    let room = Math.min(moved.get(e.a) ?? Infinity, moved.get(e.b) ?? Infinity);
    let any = room < Infinity;
    const points: XZ[] = [first];
    for (let i = 1; i < e.points.length; i++) {
      const [a, b] = [e.points[i - 1]!, e.points[i]!];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const n = Math.max(1, Math.ceil(long / K.step));
      for (let k = 1; k <= n; k++) {
        if (i === e.points.length - 1 && k === n) break;
        const p: XZ = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        const to = put(p, (b[0] - a[0]) / long, (b[1] - a[1]) / long);
        if (to) {
          any = true;
          room = Math.min(room, to.room);
          points.push(to.at);
        } else points.push(p);
      }
    }
    points.push(last);
    const kept = any ? points : e.points;
    let low = false;
    for (let i = 1; i < kept.length && !low; i++) {
      const [a, b] = [kept[i - 1]!, kept[i]!];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
      for (let k = 0; k <= n && !low; k++) low = (beside(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n)?.out ?? 1) < 0;
    }
    if (!any && !low) return e;
    return { ...e, points: kept, ...(room < Infinity ? { room } : {}), ...(low ? { low } : {}) };
  });
  return { nodes, edges };
}
