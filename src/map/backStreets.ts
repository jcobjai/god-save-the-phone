import { BACK_STREET } from '../config';
import { Cells, Spots } from './cells';
import { edgeDepth } from './edge';
import { isPeopleStreet } from './peopleStreet';
import type { CollisionData, CollisionWall, NavData, NavProp } from './types';

/**
 * GFX-MAP, step 34: the narrow streets were bare walls and paving. Here is what stands in them on any day of the week:
 * bins and sacks put out against the wall. Worked out at load from the roads and the building walls, never baked, and
 * the same every time. Nothing here can be hit: they are added to the props, which have no collision.
 */

const CELL = 24;
type Seg = readonly [number, number, number, number];

/** The same number from 0 to 1 for the same place, every time. */
export const chance = (x: number, z: number, salt: number): number => {
  const h = Math.sin(Math.round(x * 10) * 12.9898 + Math.round(z * 10) * 78.233 + salt * 37.719) * 43758.5453;
  return h - Math.floor(h);
};

export const toSeg = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};

/** Wall segments, bucketed, so that a look sideways from the road tests a handful and not all of them. */
export class Walls {
  private readonly cells = new Map<number, Seg[]>();

  constructor(walls: readonly CollisionWall[]) {
    for (const w of walls) {
      const r = w.ring;
      for (let i = 0; i < r.length; i += 2) {
        const s: Seg = [r[i]!, r[i + 1]!, r[(i + 2) % r.length]!, r[(i + 3) % r.length]!];
        for (let cx = Math.floor(Math.min(s[0], s[2]) / CELL); cx <= Math.floor(Math.max(s[0], s[2]) / CELL); cx++)
          for (let cz = Math.floor(Math.min(s[1], s[3]) / CELL); cz <= Math.floor(Math.max(s[1], s[3]) / CELL); cz++) {
            const key = cx * 65536 + cz;
            const l = this.cells.get(key);
            if (l) l.push(s);
            else this.cells.set(key, [s]);
          }
      }
    }
  }

  /** (No generator: it is asked some hundred thousand times while the game loads.) */
  private near(x0: number, z0: number, x1: number, z1: number, visit: (s: Seg) => void): void {
    for (let cx = Math.floor(Math.min(x0, x1) / CELL); cx <= Math.floor(Math.max(x0, x1) / CELL); cx++)
      for (let cz = Math.floor(Math.min(z0, z1) / CELL); cz <= Math.floor(Math.max(z0, z1) / CELL); cz++) {
        const l = this.cells.get(cx * 65536 + cz);
        if (l) for (const s of l) visit(s);
      }
  }

  /** How far from (x, z) along (dx, dz), a unit vector, the first wall is; Infinity if none within `reach`. */
  hit(x: number, z: number, dx: number, dz: number, reach: number): number {
    let best = Infinity;
    this.near(x, z, x + dx * reach, z + dz * reach, ([ax, az, bx, bz]) => {
      const ex = bx - ax;
      const ez = bz - az;
      const den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-9) return;
      const t = ((ax - x) * ez - (az - z) * ex) / den;
      const u = ((ax - x) * dz - (az - z) * dx) / den;
      if (t > 0 && t <= reach && u >= 0 && u <= 1 && t < best) best = t;
    });
    return best;
  }

  /** Whether a wall crosses the line from a to b. */
  cut(a: readonly [number, number], b: readonly [number, number]): boolean {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return len > 1e-9 && Number.isFinite(this.hit(a[0], a[1], (b[0] - a[0]) / len, (b[1] - a[1]) / len, len));
  }

  /** The nearest wall to (x, z), if within `reach`. */
  gap(x: number, z: number, reach: number): number {
    let best = Infinity;
    this.near(x - reach, z - reach, x + reach, z + reach, ([ax, az, bx, bz]) => {
      best = Math.min(best, toSeg(x, z, ax, az, bx, bz));
    });
    return best;
  }
}

const known = new WeakMap<object, Walls>();
/** The same, sorted once for each list: a dozen kinds of things are put down by the whole map's walls. */
export function wallsOf(walls: readonly CollisionWall[]): Walls {
  let w = known.get(walls);
  if (!w) known.set(walls, (w = new Walls(walls)));
  return w;
}

/** Lines to be kept clear of, each by so much (m), by where they are. */
export class Clear {
  private readonly cells = new Cells<{ s: Seg; keep: number }>(16);

  add(points: readonly (readonly number[])[], keep: number): this {
    for (let i = 0; i + 1 < points.length; i++) {
      const s: Seg = [points[i]![0]!, points[i]![1]!, points[i + 1]![0]!, points[i + 1]![1]!];
      this.cells.add({ s, keep }, Math.min(s[0], s[2]) - keep, Math.min(s[1], s[3]) - keep, Math.max(s[0], s[2]) + keep, Math.max(s[1], s[3]) + keep);
    }
    return this;
  }

  /** Is (x, z) nearer to one of them than that? */
  hit(x: number, z: number): boolean {
    return this.cells.at(x, z).some(({ s, keep }) => toSeg(x, z, s[0], s[1], s[2], s[3]) < keep);
  }
}

/** Everything it puts out. */
export const HEAPS: ReadonlySet<string> = new Set(['wheelie', 'sacks', 'cartons', 'castoff']);

export function backProps(nav: NavData, wallList: readonly CollisionWall[]): NavProp[] {
  const B = BACK_STREET;
  const walls = wallsOf(wallList);
  const out: NavProp[] = [];
  const round = (v: number): number => Math.round(v * 100) / 100;
  const roads = nav.roads.edges;
  // Not round the corner on a main street's pavement.
  const [junctions, mains, walks] = [new Clear(), new Clear(), new Clear()];
  for (const e of roads) {
    junctions.add(e.points, e.width / 2 + B.junction);
    if (e.width > B.widest || isPeopleStreet(e)) mains.add(e.points, e.width / 2 + B.mainClear);
  }
  for (const e of nav.pavements.edges) walks.add(e.points, B.walk);
  const props = new Spots(B.propClear, nav.props);
  for (const e of roads) {
    if (e.width > B.widest || isPeopleStreet(e)) continue;
    let done = 0;
    let next = B.spacing / 2;
    for (let i = 0; i + 1 < e.points.length; i++) {
      const [a, b] = [e.points[i]!, e.points[i + 1]!];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-6) continue;
      const [tx, tz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      for (; next <= done + len; next += B.spacing) {
        const cx = a[0] + tx * (next - done);
        const cz = a[1] + tz * (next - done);
        for (const s of [1, -1]) {
          if (chance(cx, cz, s) > B.share) continue;
          const [nx, nz] = [-tz * s, tx * s];
          const wall = walls.hit(cx, cz, nx, nz, B.reach);
          // No pavement to stand on, or no wall near enough to stand against (a yard, a square).
          if (!Number.isFinite(wall) || wall - e.width / 2 < B.pavement || wall - e.width / 2 > B.deepest) continue;
          const x = round(cx + nx * (wall - B.off));
          const z = round(cz + nz * (wall - B.off));
          // A corner, a recess or a doorway's return: somewhere it would stand in a wall, or out in the open.
          const gap = walls.gap(x, z, 2);
          if (gap < 0.3 || gap > 0.75) continue;
          // Step 41: nor may a wall cross the ground it covers (a return or a wall at an angle catches a corner, not the middle).
          const corner = (along: number, to: number): [number, number] => [x + tx * along + nx * to, z + tz * along + nz * to];
          const c = [corner(-B.half, B.back), corner(B.half, B.back), corner(B.half, -B.front), corner(-B.half, -B.front)];
          if (c.some((p, q) => walls.cut(p, c[(q + 1) % 4]!))) continue;
          if (
            edgeDepth(nav.bounds, x, z) <= B.edge ||
            junctions.hit(x, z) ||
            mains.hit(x, z) ||
            // Nor on a line people walk: they would go through it.
            walks.hit(x, z) ||
            nav.venues.some((v) => Math.hypot(v.x - x, v.z - z) < B.doorClear) ||
            nav.spawns.some((v) => Math.hypot(v.x - x, v.z - z) < B.spawnClear) ||
            props.near(x, z) ||
            out.some((q) => Math.hypot(q.x - x, q.z - z) < B.propClear)
          )
            continue;
          const [pick, of] = [chance(x, z, 7), chance(x, z, 116)];
          out.push({ type: pick >= B.sacks ? 'wheelie' : of < B.cartons ? 'cartons' : of < B.cartons + B.castoff ? 'castoff' : 'sacks', x, z, h: round(Math.atan2(-nx, nz)) });
        }
      }
      done += len;
    }
  }
  return out;
}

/** The map with the back streets' rubbish out. */
export const withBackStreets = (nav: NavData, collision: CollisionData): NavData => ({ ...nav, props: [...nav.props, ...backProps(nav, collision.walls)] });
