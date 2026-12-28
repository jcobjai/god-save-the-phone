import { EDGE } from '../../src/config';
import { type Area, AREA_WITHIN } from '../../src/map/areas';
import { type EdgePanel, edgeSide } from '../../src/map/edge';
import type { LocalRect } from '../../src/map/projection';
import { ReachGrid } from '../../src/map/reach';
import { Streets } from '../../src/map/streets';
import { Surface, blankSurface } from '../../src/sim/surface';
import type { CollisionData, NavData, RoadEdge, XZ } from '../../src/map/types';

const r2 = (v: number): number => Math.round(v * 100) / 100;

interface Start { x: number; z: number; heading: number }
/** Where a rider starts: this far in from the corner (m), with this much clear road ahead (m) counting for it. */
const CORNER = { inset: 38, ahead: 24 };
const length = (e: RoadEdge): number => e.points.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - e.points[i]![0], p[1] - e.points[i]![1]), 0);

/** A point so far along a line from one of its ends, and which way it goes there. */
function along(e: RoadEdge, from: number, t: number): { x: number; z: number; fx: number; fz: number } {
  const pts: readonly XZ[] = e.a === from ? e.points : [...e.points].reverse();
  let left = t;
  for (let i = 1; ; i++) {
    const [[ax, az], [bx, bz]] = [pts[i - 1]!, pts[i]!];
    const len = Math.hypot(bx - ax, bz - az);
    if (left <= len || i === pts.length - 1) return { x: ax + ((bx - ax) / len) * left, z: az + ((bz - az) / len) * left, fx: (bx - ax) / len, fz: (bz - az) / len };
    left -= len;
  }
}

/** Can a bike be ridden from one end of a road to the other, keeping to it? */
function rideable(grid: ReachGrid, e: RoadEdge): boolean {
  const near = new Set<number>();
  for (let t = 0; t <= length(e); t += 0.5) {
    const p = along(e, e.a, t);
    grid.disc(p.x, p.z, Math.max(1.5, e.width / 2), (i) => {
      if (grid.cells[i] === 2) near.add(i);
    });
  }
  const at = (p: XZ): number[] => {
    const l: number[] = [];
    grid.disc(p[0], p[1], 1.5, (i) => {
      if (near.has(i)) l.push(i);
    });
    return l;
  };
  const goal = new Set(at(e.points[e.points.length - 1]!));
  const from = at(e.points[0]!);
  return from.some((i) => goal.has(i)) || grid.flood(from, (i) => near.has(i), (i) => goal.has(i));
}

/** D-048: the most road within `rect` of which every bit goes round: no dead end, and no single road that is the only way from one part to another. */
export function roundabouts(roads: NavData['roads'], rect: LocalRect, ok: (i: number) => boolean): number[] {
  const near = new Map<number, [number, number][]>();
  const add = (a: number, b: number, i: number): void => {
    const l = near.get(a);
    if (l) l.push([b, i]);
    else near.set(a, [[b, i]]);
  };
  roads.edges.forEach((e, i) => {
    if (e.a === e.b || !e.points.every(([x, z]) => x > rect.minX && x < rect.maxX && z > rect.minZ && z < rect.maxZ) || !ok(i)) return;
    add(e.a, e.b, i);
    add(e.b, e.a, i);
  });
  const when = new Map<number, number>();
  const low = new Map<number, number>();
  const only = new Set<number>();
  const go = (u: number, via: number): void => {
    when.set(u, when.size);
    low.set(u, when.get(u)!);
    for (const [v, i] of near.get(u)!) {
      if (i === via) continue;
      if (!when.has(v)) {
        go(v, i);
        if (low.get(v)! > when.get(u)!) only.add(i);
        low.set(u, Math.min(low.get(u)!, low.get(v)!));
      } else low.set(u, Math.min(low.get(u)!, when.get(v)!));
    }
  };
  for (const u of near.keys()) if (!when.has(u)) go(u, -1);
  const seen = new Set<number>();
  let best: number[] = [];
  let most = 0;
  for (const u of near.keys()) {
    if (seen.has(u)) continue;
    const group = new Set([u]);
    const edges = new Set<number>();
    for (const q of group)
      for (const [v, i] of near.get(q)!)
        if (!only.has(i)) {
          edges.add(i);
          group.add(v);
        }
    for (const q of group) seen.add(q);
    const sum = [...edges].reduce((n, i) => n + length(roads.edges[i]!), 0);
    if (sum > most) [most, best] = [sum, [...edges].sort((a, b) => a - b)];
  }
  return best;
}

export type AreaPlan = Omit<Area, 'name'>;

/** For each area: its streets, barriers wherever a bike could get out of them, a start towards each corner, facing in, and the longest, widest straight near its middle. */
export function planAreas(nav: NavData, collision: CollisionData, drawn: (x: number, z: number) => boolean): Record<string, AreaPlan> {
  const grid = new ReachGrid(nav, collision, 0.25);
  const surface = new Surface(nav.roads.edges);
  const hit = blankSurface();
  const ground = (x: number, z: number): number => {
    if (drawn(x, z)) return 0;
    surface.at(x, z, hit);
    return hit.road || hit.alley ? 0 : nav.kerbHeight;
  };
  const can = new Map<number, boolean>();
  const ok = (i: number): boolean => can.get(i) ?? can.set(i, rideable(grid, nav.roads.edges[i]!)).get(i)!;
  const out: Record<string, AreaPlan> = {};
  for (const { name, rect } of AREA_WITHIN) {
    const roads = roundabouts(nav.roads, rect, ok);
    const streets = new Streets(nav.roads, { roads });
    out[name] = { roads, ...starts(nav, grid, roads, streets.rect), panels: streets.outline().flatMap((line) => barriers(grid, streets, line, ground)) };
  }
  return out;
}

/** The barriers along a closed line: wherever a bike gets to it, a wheel's reach beyond. */
function barriers(grid: ReachGrid, streets: Streets, line: readonly XZ[], ground: (x: number, z: number) => number): EdgePanel[] {
  const sums = [0];
  for (let i = 0; i < line.length; i++) {
    const [p, q] = [line[i]!, line[(i + 1) % line.length]!];
    sums.push(sums[i]! + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  const all = sums[line.length]!;
  let from = 0;
  const at = (d: number): XZ => {
    const t = (((d + from) % all) + all) % all;
    let i = 0;
    for (let a = line.length; i < a - 1; ) {
      const m = (i + a) >> 1;
      if (sums[m]! <= t) i = m;
      else a = m;
    }
    const [p, q] = [line[i]!, line[(i + 1) % line.length]!];
    const k = (t - sums[i]!) / (sums[i + 1]! - sums[i]! || 1);
    return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  };
  /** Which way is in, between two points of it. */
  const inward = (p: XZ, q: XZ): [number, number] => {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [nx, nz] = [(q[1] - p[1]) / len, -(q[0] - p[0]) / len];
    const [x, z] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    return streets.depth(x + nx, z + nz) > streets.depth(x - nx, z - nz) ? [nx, nz] : [-nx, -nz];
  };
  const open = (d: number): boolean => {
    const [x, z] = at(d);
    const [nx, nz] = inward(at(d - 0.5), at(d + 0.5));
    return [EDGE.lineLook, EDGE.look].some((k) => grid.has(x + nx * k, z + nz * k)) || grid.has(x, z);
  };
  // From a wall, so that no closure is cut in two.
  while (from < all && open(0)) from += 1;
  const runs: [number, number][] = [];
  for (let d = 0; d < all; d += grid.cell) {
    if (!open(d)) continue;
    const last = runs[runs.length - 1];
    if (last && d - last[1] < EDGE.bridge) last[1] = d;
    else runs.push([d, d]);
  }
  return runs.flatMap(([a, b]) => {
    const [t0, t1] = [a - EDGE.lap, b + EDGE.lap];
    const n = Math.max(1, Math.ceil((t1 - t0) / EDGE.panel));
    return Array.from({ length: n }, (_, k) => {
      const [p, q] = [at(t0 + ((t1 - t0) * k) / n), at(t0 + ((t1 - t0) * (k + 1)) / n)];
      const [nx, nz] = inward(p, q);
      const [x, z] = [r2((p[0] + q[0]) / 2 - nx * EDGE.setBack), r2((p[1] + q[1]) / 2 - nz * EDGE.setBack)];
      return { x, z, h: Math.round(Math.atan2(nx, -nz) * 1000) / 1000, w: r2(Math.hypot(q[0] - p[0], q[1] - p[1])), y: ground(x, z), side: edgeSide(streets.rect, x, z) };
    });
  });
}

function starts(nav: NavData, grid: ReachGrid, roads: readonly number[], rect: LocalRect): { start: Start; starts: Start[] } {
  const [cx, cz] = [(rect.minX + rect.maxX) / 2, (rect.minZ + rect.maxZ) / 2];
  let start: Start = { x: cx, z: cz, heading: 0 };
  const I = CORNER.inset;
  const corners = [[rect.minX + I, rect.minZ + I], [rect.maxX - I, rect.minZ + I], [rect.maxX - I, rect.maxZ - I], [rect.minX + I, rect.maxZ - I]].map(([x, z]) => ({ x: x!, z: z!, best: -Infinity, start: null as Start | null }));
  let best = -Infinity;
  for (const i of roads) {
    const e = nav.roads.edges[i]!;
    if (e.alley) continue;
    for (const from of [e.a, e.b])
      for (let t = 0; t < length(e); t += 3) {
        const { x, z, fx, fz } = along(e, from, t);
        const clear = (d: number): boolean => [-1.6, 0, 1.6].every((k) => grid.has(x + fx * d - fz * k, z + fz * d + fx * k));
        if (![-5, -4, -3, -2, -1, 0].every(clear)) continue;
        // Along its own road, and no further than the end of that one.
        const room = length(e) - t;
        let ahead = 0;
        while (ahead < Math.min(45, room) && clear(ahead + 1)) ahead++;
        const here: Start = { x: r2(x), z: r2(z), heading: Math.round(Math.atan2(fx, -fz) * 1000) / 1000 };
        for (const c of corners) {
          const inward = (fx * (cx - x) + fz * (cz - z)) / (Math.hypot(cx - x, cz - z) || 1);
          const worth = Math.min(ahead, CORNER.ahead) + inward * 8 - Math.hypot(x - c.x, z - c.z) * 0.8;
          if (ahead < 8 || inward < 0.1 || worth <= c.best) continue;
          c.best = worth;
          c.start = here;
        }
        const score = ahead + e.width * 1.5 - Math.hypot(x - cx, z - cz) * 0.4;
        if (score <= best) continue;
        best = score;
        start = here;
      }
  }
  return { start, starts: corners.map((c) => c.start!) };
}
