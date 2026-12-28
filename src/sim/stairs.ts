import { GFX, STAIRS, TIDY } from '../config';
import type { NavEdge, NavGraph, NavProp } from '../map/types';

/** A stair head as something in the way: a box on the ground, turned with its prop. */
export interface StairBlock {
  /** Its middle. */
  x: number;
  z: number;
  /** The prop's bearing (the model is turned by `-h` about Y). */
  h: number;
  /** Half its width and half its length. */
  hx: number;
  hz: number;
  /** Its own +X and +Z, in the world. */
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

/** One for every way down that the map says which way it faces. */
export function stairBlocks(nav: { props: readonly NavProp[] }): StairBlock[] {
  const out: StairBlock[] = [];
  const mid = (STAIRS.z0 + STAIRS.z1) / 2;
  for (const p of nav.props) {
    if (p.type !== 'station' || p.h === undefined) continue;
    const c = Math.cos(p.h);
    const s = Math.sin(p.h);
    out.push({ x: p.x - s * mid, z: p.z + c * mid, h: p.h, hx: STAIRS.half, hz: (STAIRS.z1 - STAIRS.z0) / 2, ax: c, az: s, bx: -s, bz: c });
  }
  return out;
}

/** Step 223: and one for everything else that stands on a pavement (`TIDY.half`, `STAIRS.things.half`). */
export function thingBlocks(props: readonly NavProp[]): StairBlock[] {
  return props.flatMap((p) => {
    // (Step 332: a rack with a bicycle on it is as long as the bicycle.)
    const half = p.type === 'bike_rack' && p.s ? GFX.locked.half : TIDY.half[p.type] ?? STAIRS.things.half[p.type];
    if (!half) return [];
    const h = p.h ?? 0;
    const [c, s] = [Math.cos(h), Math.sin(h)];
    return [{ x: p.x, z: p.z, h, hx: half[0], hz: half[1], ax: c, az: s, bx: -s, bz: c }];
  });
}

/** Whether a point is in it, or within `margin` m of it (negative: well inside). */
export function inBlock(b: StairBlock, x: number, z: number, margin = 0): boolean {
  const dx = x - b.x;
  const dz = z - b.z;
  return Math.abs(dx * b.ax + dz * b.az) < b.hx + margin && Math.abs(dx * b.bx + dz * b.bz) < b.hz + margin;
}

/**
 * For somebody at (x, z) walking along (fx, fz): how far to step sideways (m, positive to the right) to pass it by the
 * nearer side. 0 when it is alongside and already cleared (stay out); null when it is not in the way at all.
 * `stepped` is how far to the right they have stepped already: the side is chosen from where they would be without it,
 * so that nobody changes their mind half way round. `room`: how early it is seen, and how much is left beside it.
 */
export function roundBlock(b: StairBlock, x: number, z: number, fx: number, fz: number, stepped = 0, room: { ahead: number; clear: number; margin: number } = STAIRS): number | null {
  const dx = b.x - x;
  const dz = b.z - z;
  const along = dx * fx + dz * fz;
  const ha = b.hx * Math.abs(b.ax * fx + b.az * fz) + b.hz * Math.abs(b.bx * fx + b.bz * fz);
  if (along - ha > room.ahead || along < -ha) return null;
  const lat = dx * -fz + dz * fx;
  const wide = b.hx * Math.abs(b.ax * -fz + b.az * fx) + b.hz * Math.abs(b.bx * -fz + b.bz * fx) + room.clear;
  if (Math.abs(lat) >= wide + room.margin && Math.abs(lat + stepped) >= wide + room.margin) return null;
  const left = lat + stepped > 0;
  if (Math.abs(lat) >= wide && left === lat > 0) return 0;
  return left ? lat - wide : lat + wide;
}

/** How much of a line (m) lies inside any of the blocks. */
function lengthInside(points: readonly (readonly [number, number])[], blocks: readonly StairBlock[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(len / 0.1));
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[1] + (b[1] - a[1]) * t;
      if (blocks.some((k) => inBlock(k, x, z))) sum += len / n;
    }
  }
  return sum;
}

/**
 * The walkers' graph without the stairs themselves: the map draws each flight as a footway that stops at the bottom, and
 * people sent down one walked across the well and back. A dead end with `STAIRS.flight` m or more inside a block goes;
 * nodes keep their numbers.
 */
export function withoutStairs<E extends NavEdge>(graph: NavGraph<E>, blocks: readonly StairBlock[]): NavGraph<E> {
  if (!blocks.length) return graph;
  const degree = new Map<number, number>();
  for (const e of graph.edges) for (const n of [e.a, e.b]) degree.set(n, (degree.get(n) ?? 0) + 1);
  return { nodes: graph.nodes, edges: graph.edges.filter((e) => !((degree.get(e.a) === 1 || degree.get(e.b) === 1) && lengthInside(e.points, blocks) >= STAIRS.flight)) };
}
