import { MINIMAP, REACH } from '../config';
import { ReachGrid } from './reach';
import { tubeDoors } from '../sim/tube';
import type { CollisionData, NavData, RoadEdge, XZ } from './types';
import data from './radarData.json';


/** A bar across a road: `edge` where the City Works barriers are, `end` where it simply stops. */
export interface RadarBar {
  x: number;
  z: number;
  /** Direction the road runs in there. */
  tx: number;
  tz: number;
  half: number;
  kind: 'edge' | 'end';
}

export interface RadarPlan {
  /** Stretches of road that lead nowhere, for a bike or anything else. */
  shut: { edge: number; width: number; points: XZ[] }[];
  bars: RadarBar[];
}

/** Planned by scripts/plan-radar.ts; tests/radar.test.ts fails if the map has moved on. */
export const RADAR_PLAN = data as unknown as RadarPlan;

/** How wide the radar paints a road (m). */
export const drawnWidth = (e: RoadEdge): number => Math.max(4 / MINIMAP.scale, e.width * 0.85);
export const isMainRoad = (e: RoadEdge): boolean => e.class.startsWith('primary') || e.class.startsWith('secondary') || e.class.startsWith('tertiary');

/** Rounded, and never -0 (JSON writes it as 0, so the shipped plan would not match). */
const r2 = (v: number): number => Math.round(v * 100) / 100 + 0;

/** What the radar should say about every road: which go nowhere, and where they stop. */
export function planRadar(nav: NavData, collision: CollisionData, grid = new ReachGrid(nav, collision, 0.25)): RadarPlan {
  const B = collision.bounds;
  const inside = (p: XZ): boolean => p[0] > B.minX && p[0] < B.maxX && p[1] > B.minZ && p[1] < B.maxZ;
  const { nodes, edges } = nav.roads;
  const bars: RadarBar[] = [];
  const bar = (b: RadarBar): void => {
    if (!bars.some((q) => Math.hypot(q.x - b.x, q.z - b.z) < 2.5)) bars.push({ ...b, x: r2(b.x), z: r2(b.z), tx: r2(b.tx), tz: r2(b.tz), half: r2(b.half) });
  };

  // Every road that runs out at the edge of the world.
  for (const e of edges)
    for (let i = 0; i + 1 < e.points.length; i++) {
      const [a, b] = [e.points[i]!, e.points[i + 1]!];
      if (inside(a) === inside(b)) continue;
      const [p, q] = inside(a) ? [a, b] : [b, a];
      let t = 1;
      for (const [o, lo, hi] of [[0, B.minX, B.maxX], [1, B.minZ, B.maxZ]] as const) {
        if (q[o] < lo) t = Math.min(t, (lo - p[o]) / (q[o] - p[o]));
        if (q[o] > hi) t = Math.min(t, (hi - p[o]) / (q[o] - p[o]));
      }
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [x, z] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      // Only where there is a road to ride up to it.
      let near = false;
      grid.disc(x, z, e.width / 2 + 1.5, (c) => (near ||= grid.cells[c] === 2));
      if (near) bar({ x, z, tx: (q[0] - p[0]) / l, tz: (q[1] - p[1]) / l, half: drawnWidth(e) / 2 + 1, kind: 'edge' });
    }

  // Prune the road graph back from its loose ends; what is left always leads somewhere.
  const live = new Set<number>();
  edges.forEach((e, i) => {
    if (inside(nodes[e.a]!) || inside(nodes[e.b]!)) live.add(i);
  });
  const tails: { i: number; leaf: number }[] = [];
  for (let more = true; more; ) {
    more = false;
    const deg = new Map<number, number>();
    for (const i of live) for (const n of [edges[i]!.a, edges[i]!.b]) deg.set(n, (deg.get(n) ?? 0) + 1);
    for (const i of [...live]) {
      const e = edges[i]!;
      const leaf = [e.a, e.b].find((n) => !inside(nodes[n]!) || deg.get(n) === 1);
      if (leaf === undefined) continue;
      live.delete(i);
      tails.push({ i, leaf });
      more = true;
    }
  }

  // Off the live roads, a stretch goes nowhere if a wall-to-wall line across it cuts its far end off from all of them.
  const goal = new Uint8Array(grid.cells.length);
  const mark = (x: number, z: number): void => grid.disc(x, z, 1, (c) => (goal[c] = 1));
  for (const i of live) for (const p of sample(edges[i]!.points, 0.5)) mark(p[0], p[1]);
  for (const v of nav.venues) if (v.link !== undefined) mark(v.x, v.z);
  for (const d of tubeDoors(nav)) mark(d.x, d.z);

  const shut: RadarPlan['shut'] = [];
  for (const { i, leaf } of tails) {
    const e = edges[i]!;
    const from = leaf === e.b ? [...e.points].reverse() : e.points;
    // Leaf to root, the part on the map.
    const pts = sample(from, 1);
    const first = pts.findIndex((p) => inside(p));
    if (first < 0) continue;
    let last = first;
    while (last + 1 < pts.length && inside(pts[last + 1]!)) last++;
    const run = pts.slice(first, last + 1);
    if (run.length < 2) continue;
    const start: number[] = [];
    for (const p of run.slice(0, 3)) grid.disc(p[0], p[1], Math.max(1.5, e.width / 2), (c) => start.push(c));
    const sealed = (k: number): boolean => {
      const a = run[k - 1]!;
      const b = run[Math.min(run.length - 1, k + 1)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const strip = new Set<number>();
      for (const s of [-1, 1])
        for (let d = 0; d < REACH.across; d += grid.cell * 0.5) {
          const x = run[k]![0] - ((b[1] - a[1]) / l) * s * d;
          const z = run[k]![1] + ((b[0] - a[0]) / l) * s * d;
          const c = grid.at(x, z);
          // Past a wall it is somebody else's street; a lamp post is not a wall.
          if (d > e.width / 2 + 1 && (c < 0 || grid.cells[c] !== 2) && !near(grid, x, z)) break;
          grid.disc(x, z, grid.cell * 1.5, (q) => strip.add(q));
        }
      return !grid.flood(start, (c) => grid.cells[c] === 2 && !strip.has(c), (c) => goal[c] === 1);
    };
    // The sealed stretch runs from the leaf: find how far up it goes.
    let reach = 0;
    for (let k = Math.min(3, run.length - 1); k < run.length; k += 3) if (sealed(k)) reach = k;
    if (reach === 0) continue;
    if (reach + 3 >= run.length) reach = run.length - 1;
    shut.push({ edge: i, width: r2(drawnWidth(e)), points: run.slice(0, reach + 1).filter((_, k, a) => k === 0 || k === a.length - 1 || k % 4 === 0).map(([x, z]): XZ => [r2(x), r2(z)]) });
    // A road with nothing after it, in a wall.
    const n = nodes[leaf]!;
    if (inside(n) && edges.filter((q) => q.a === leaf || q.b === leaf).length === 1) {
      const [p, q] = [run[0]!, run[1]!];
      const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
      bar({ x: p[0], z: p[1], tx: (p[0] - q[0]) / l, tz: (p[1] - q[1]) / l, half: drawnWidth(e) / 2 + 1, kind: 'end' });
    }
  }
  return { shut, bars };
}

/** Is this blocked cell only a post in the open (rideable ground just past it)? */
function near(grid: ReachGrid, x: number, z: number): boolean {
  let n = 0;
  let free = 0;
  grid.disc(x, z, 1.6, (c) => {
    n++;
    if (grid.cells[c] === 2) free++;
  });
  return free > n * 0.6;
}

/** Points along a line, no further apart than `step`. */
export function sample(p: readonly XZ[], step: number): XZ[] {
  const out: XZ[] = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const [a, b] = [p[i]!, p[i + 1]!];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  out.push(p[p.length - 1]!);
  return out;
}
