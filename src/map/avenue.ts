import { AVENUE } from '../config';
import { chance, toSeg } from './backStreets';
import { Cells, insides, Spots } from './cells';
import { CUT_LIST } from './cuts';
import { edgeDepth } from './edge';
import type { CollisionData, CollisionWall, NavData, NavProp, XZ } from './types';

const CELL = 16;
type Line = { s: readonly [number, number, number, number]; half: number; of: number };
/** Lines by where they are, so that a place looks at the few by it. */
export class Lines {
  private readonly cells = new Cells<Line>(CELL);

  add(points: readonly (readonly number[])[], half = 0, of = -1): void {
    for (let i = 0; i + 1 < points.length; i++) {
      const line: Line = { s: [points[i]![0]!, points[i]![1]!, points[i + 1]![0]!, points[i + 1]![1]!], half, of };
      const [x0, z0, x1, z1] = line.s;
      this.cells.add(line, Math.min(x0, x1) - CELL, Math.min(z0, z1) - CELL, Math.max(x0, x1) + CELL, Math.max(z0, z1) + CELL);
    }
  }

  /** How far the nearest is, less its half width (up to 16 m or so): of all but `not`. */
  off(x: number, z: number, not = -2): number {
    let d: number = CELL;
    for (const l of this.cells.at(x, z)) if (l.of !== not) d = Math.min(d, toSeg(x, z, ...l.s) - l.half);
    return d;
  }
}

/**
 * GFX-MAP, step 370: trees along the pavements that are broad enough for them, by the kerb: they were bare from one corner to
 * the next. Worked out at load, never baked; the same ones every time.
 */
export function avenueTrees(nav: NavData, walls: readonly CollisionWall[]): NavProp[] {
  const A = AVENUE;
  const out: NavProp[] = [];
  const [roads, walks, crossings, cuts, houses] = [new Lines(), new Lines(), new Lines(), new Lines(), new Lines()];
  nav.roads.edges.forEach((e, i) => roads.add(e.points, e.width / 2, i));
  for (const e of nav.pavements.edges) (e.kind === 'crossing' ? crossings : walks).add(e.points);
  for (const c of CUT_LIST) cuts.add(c.path);
  const inside = insides(walls);
  for (const { ring } of walls) {
    const points = Array.from({ length: ring.length / 2 }, (_, i): XZ => [ring[i * 2]!, ring[i * 2 + 1]!]);
    houses.add([...points, points[0]!]);
  }
  const round = (v: number): number => Math.round(v * 100) / 100;
  const near = (l: readonly { x: number; z: number }[], x: number, z: number, d: number): boolean => l.some((q) => Math.abs(q.x - x) < d && Math.abs(q.z - z) < d && Math.hypot(q.x - x, q.z - z) < d);
  const [props, trees, own] = [new Spots(A.prop, nav.props), new Spots(A.tree, nav.props.filter((p) => p.type === 'tree')), new Spots<NavProp>(A.apart * 0.8)];
  const met = new Map<number, number[]>();
  nav.roads.edges.forEach((e, i) => [e.a, e.b].forEach((n) => met.set(n, [...(met.get(n) ?? []), i])));
  // The next bit of the same street goes on from here: that is no junction.
  const goesOn = (i: number, x: number, z: number): boolean => {
    const e = nav.roads.edges[i]!;
    for (const [node, o] of [[e.a, e.points[0]!], [e.b, e.points[e.points.length - 1]!]] as const)
      if (Math.hypot(o[0] - x, o[1] - z) < A.junction + e.width && met.get(node)!.some((j) => j !== i && nav.roads.edges[j]!.name !== e.name)) return false;
    return true;
  };
  nav.roads.edges.forEach((e, i) => {
    if (e.alley) return;
    const stone = A.stone.includes(e.name);
    for (const side of [1, -1]) {
      let [done, next] = [0, A.apart / 2];
      for (let q = 0; q + 1 < e.points.length; q++) {
        const [a, b] = [e.points[q]!, e.points[q + 1]!];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 1e-6) continue;
        const [tx, tz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
        for (; next <= done + len; next += A.step) {
          const x = round(a[0] + tx * (next - done) - tz * side * (e.width / 2 + A.kerb));
          const z = round(a[1] + tz * (next - done) + tx * side * (e.width / 2 + A.kerb));
          if (houses.off(x, z) < A.wall || walks.off(x, z) < A.walk || crossings.off(x, z) < A.crossing || cuts.off(x, z) < A.cut) continue;
          if (roads.off(x, z) < A.kerb - 0.05) continue;
          if (edgeDepth(nav.bounds, x, z) <= A.edge || props.near(x, z) || trees.near(x, z) || own.near(x, z)) continue;
          if (A.views.some(([vx, vz, r]) => Math.hypot(vx - x, vz - z) < r)) continue;
          if (near(nav.venues, x, z, A.door) || near(nav.spawns, x, z, A.spawn)) continue;
          if (inside(x, z) || !goesOn(i, x, z)) continue;
          if (chance(x, z, 370) < A.share) {
            // (A seat looks at the houses.)
            const put: NavProp = stone ? { type: chance(x, z, 382) < A.seats ? 'bench' : 'planter', x, z, h: round(Math.atan2(tz * -side, tx * -side)) } : { type: 'tree', x, z, h: round(chance(x, z, 371) * Math.PI * 2) };
            out.push(put);
            own.add(put);
          }
          next += A.apart - A.step;
        }
        done += len;
      }
    }
  });
  return out;
}

/** The map with trees along its broad pavements. */
export const withAvenue = (nav: NavData, collision: CollisionData): NavData => ({ ...nav, props: [...nav.props, ...avenueTrees(nav, collision.walls)] });
