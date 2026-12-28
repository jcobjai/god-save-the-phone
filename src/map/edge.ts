import { EDGE } from '../config';
import { Surface, blankSurface } from '../sim/surface';
import { RADAR_PLAN, type RadarBar } from './radarPlan';
import { ReachGrid } from './reach';
import type { LocalRect } from './projection';
import type { CollisionData, NavData, NavGraph, RoadEdge, XZ } from './types';
import data from './edgeData.json';


export type EdgeSide = 'west' | 'east' | 'north' | 'south';
export const EDGE_SIDES: readonly EdgeSide[] = ['west', 'east', 'north', 'south'];

/** A stretch of barrier (centre, bearing into the map, length, ground height). */
export interface EdgePanel {
  x: number;
  z: number;
  h: number;
  w: number;
  y: number;
  side: EdgeSide;
}

export interface EdgePlan {
  panels: EdgePanel[];
  /** Boards over the barriers, one or two to a road. */
  signs: { x: number; z: number; h: number; y: number; side: EdgeSide }[];
  /** Where the works are (nobody is at them). */
  works: { x: number; z: number; h: number; y: number; kind: 'tent' | 'heap' }[];
}

/** Planned by scripts/plan-edge.ts; tests/edge.test.ts fails if the map has moved on. */
export const EDGE_PLAN = data as unknown as EdgePlan;

/** Signed distance to the edge of the world: positive inside, negative beyond it. */
export function edgeDepth(b: LocalRect, x: number, z: number): number {
  const inX = Math.min(x - b.minX, b.maxX - x);
  const inZ = Math.min(z - b.minZ, b.maxZ - z);
  if (inX >= 0 && inZ >= 0) return Math.min(inX, inZ);
  return -Math.hypot(Math.min(0, inX), Math.min(0, inZ));
}

/** Would going from depth `d0` to `d1` run into the closure (from either side of it)? */
export const edgeStops = (d0: number, d1: number, margin: number): boolean => (d0 > 0 ? d1 < d0 && d1 < margin : d1 > d0 && d1 > -margin);

/** The road graph as it is with the closures up: cut off `margin` metres short of them, and nothing beyond. */
export function closedRoads(roads: NavGraph<RoadEdge>, b: LocalRect, margin: number): NavGraph<RoadEdge> {
  const nodes = [...roads.nodes];
  const edges: RoadEdge[] = [];
  const R: LocalRect = { minX: b.minX + margin, maxX: b.maxX - margin, minZ: b.minZ + margin, maxZ: b.maxZ - margin };
  for (const e of roads.edges) {
    if (e.points.every((p) => edgeDepth(R, p[0], p[1]) > 0)) {
      edges.push(e);
      continue;
    }
    // The stretches of it that are on the map.
    let run: XZ[] = [];
    let from = -1;
    const flush = (to: number): void => {
      if (run.length > 1) {
        if (from < 0) from = nodes.push(run[0]!) - 1;
        edges.push({ ...e, a: from, b: to >= 0 ? to : nodes.push(run[run.length - 1]!) - 1, points: run });
      }
      run = [];
      from = -1;
    };
    for (let i = 0; i < e.points.length; i++) {
      const p = e.points[i]!;
      const open = edgeDepth(R, p[0], p[1]) > 0;
      if (i > 0) {
        const o = e.points[i - 1]!;
        const span = clip(R, o, p);
        if (span) {
          if (span[0] > 0) run = [lerp(o, p, span[0])];
          if (span[1] < 1) {
            run.push(lerp(o, p, span[1]));
            flush(-1);
          }
        }
      }
      if (open) {
        if (i === 0) from = e.a;
        run.push(p);
      }
    }
    flush(e.b);
  }
  return { nodes, edges };
}
const lerp = (a: XZ, b: XZ, t: number): XZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** The part of a segment inside a rectangle, as fractions along it. */
function clip(r: LocalRect, a: XZ, b: XZ): [number, number] | null {
  let t0 = 0;
  let t1 = 1;
  for (const [p, d, lo, hi] of [[a[0], b[0] - a[0], r.minX, r.maxX], [a[1], b[1] - a[1], r.minZ, r.maxZ]] as const) {
    if (d === 0) {
      if (p <= lo || p >= hi) return null;
      continue;
    }
    const [u, v] = d > 0 ? [(lo - p) / d, (hi - p) / d] : [(hi - p) / d, (lo - p) / d];
    t0 = Math.max(t0, u);
    t1 = Math.min(t1, v);
  }
  return t0 < t1 ? [t0, t1] : null;
}

/** Which side a point is nearest to. */
export function edgeSide(b: LocalRect, x: number, z: number): EdgeSide {
  const d = [x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z];
  return EDGE_SIDES[d.indexOf(Math.min(...d))]!;
}

const r2 = (v: number): number => Math.round(v * 100) / 100;

/** Barriers along every bit of the edge a bike can get to, with boards and works where the roads are. */
export function planEdge(nav: NavData, collision: CollisionData, grid = new ReachGrid(nav, collision, 0.25), bars: readonly RadarBar[] = RADAR_PLAN.bars, /** Step 242: the road as it is drawn, which at a corner is wider than the street. */ drawn: (x: number, z: number) => boolean = () => false): EdgePlan {
  const B = collision.bounds;
  const surface = new Surface(nav.roads.edges);
  const hit = blankSurface();
  const panels: EdgePanel[] = [];
  const frames: Record<EdgeSide, { len: number; h: number; at: (t: number, inwards: number) => [number, number] }> = {
    west: { len: B.maxZ - B.minZ, h: Math.PI / 2, at: (t, i) => [B.minX + i, B.minZ + t] },
    east: { len: B.maxZ - B.minZ, h: -Math.PI / 2, at: (t, i) => [B.maxX - i, B.minZ + t] },
    north: { len: B.maxX - B.minX, h: Math.PI, at: (t, i) => [B.minX + t, B.minZ + i] },
    south: { len: B.maxX - B.minX, h: 0, at: (t, i) => [B.minX + t, B.maxZ - i] },
  };
  const ground = (x: number, z: number): number => {
    surface.at(x, z, hit);
    return hit.road || hit.alley ? 0 : nav.kerbHeight;
  };
  for (const side of EDGE_SIDES) {
    const f = frames[side];
    const runs: [number, number][] = [];
    for (let t = grid.cell / 2; t < f.len; t += grid.cell) {
      // Also right at the line: a wall meeting it on a slant can leave a sliver open nearer it than `look` (STAGE-DIALS).
      if (!grid.has(...f.at(t, EDGE.look)) && !grid.has(...f.at(t, EDGE.lineLook))) continue;
      const last = runs[runs.length - 1];
      if (last && t - last[1] < EDGE.bridge) last[1] = t;
      else runs.push([t, t]);
    }
    for (const [a, b] of runs) {
      // To the walls on either side: the fill stops short of them by the bike's own width.
      const t0 = Math.max(0, a - EDGE.lap);
      const t1 = Math.min(f.len, b + EDGE.lap);
      const n = Math.max(1, Math.ceil((t1 - t0) / EDGE.panel));
      const w = (t1 - t0) / n;
      for (let k = 0; k < n; k++) {
        const [x, z] = f.at(t0 + (k + 0.5) * w, -EDGE.setBack);
        panels.push({ x: r2(x), z: r2(z), h: r2(f.h), w: r2(w), y: drawn(r2(x), r2(z)) ? 0 : ground(...f.at(t0 + (k + 0.5) * w, 0.2)), side });
      }
    }
  }
  const signs: EdgePlan['signs'] = [];
  const works: EdgePlan['works'] = [];
  const built = (x: number, z: number): boolean => collision.walls.some((w) => w.y0 < 2.5 && inRing(w.ring, x, z));
  for (const q of bars) {
    if (q.kind !== 'edge') continue;
    const side = edgeSide(B, q.x, q.z);
    const f = frames[side];
    const ax = Math.cos(f.h);
    const az = Math.sin(f.h);
    const nx = Math.sin(f.h);
    const nz = -Math.cos(f.h);
    // Wide roads have a board either side, clear of the middle; narrow ones have one.
    for (const k of q.half > 3.8 ? [-1, 1] : [0]) {
      const x = q.x + ax * k * (q.half - 1.6) - nx * EDGE.setBack;
      const z = q.z + az * k * (q.half - 1.6) - nz * EDGE.setBack;
      if (signs.some((s) => Math.hypot(s.x - x, s.z - z) < EDGE.sign.width + 0.4) || built(x + ax, z + az) || built(x - ax, z - az)) continue;
      if (!panels.some((p) => Math.hypot(p.x - x, p.z - z) < EDGE.panel)) continue;
      // (Out past a corner it would be on the other side's line.)
      if (edgeSide(collision.bounds, x, z) !== side) continue;
      signs.push({ x: r2(x), z: r2(z), h: r2(f.h), y: drawn(r2(x), r2(z)) ? 0 : ground(q.x, q.z), side });
    }
    // Further back than the camera ever goes.
    for (const [kind, out, along] of [['heap', EDGE.works, -1.3], ['tent', EDGE.works + 2.6, 1.5]] as const) {
      // Step 259: over to the other side if it is the road there and not here (streets are drawn narrower than they are ridden).
      const spots = [along, 0, -along, along * 2, -along * 2].map((t) => [q.x - nx * out + ax * t, q.z - nz * out + az * t] as const);
      const [x, z] = spots.find(([sx, sz]) => [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]].every(([dx, dz]) => drawn(sx + dx!, sz + dz!)) && ground(sx, sz) === 0) ?? spots[0]!;
      if (q.half < 3 || works.some((w) => Math.hypot(w.x - x, w.z - z) < 6)) continue;
      if ([[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].some(([dx, dz]) => built(x + dx!, z + dz!)) || ground(x, z) !== 0) continue;
      works.push({ x: r2(x), z: r2(z), h: r2(f.h), y: drawn(r2(x), r2(z)) ? 0 : nav.kerbHeight, kind });
    }
  }
  return { panels, signs, works };
}

export function inRing(r: readonly number[], x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) odd = !odd;
  }
  return odd;
}
