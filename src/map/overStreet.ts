import { OVER_STREET } from '../config';
import { Walls } from './backStreets';
import { edgeDepth, inRing } from './edge';
import type { CollisionWall, NavData, XZ } from './types';

/** A wire from wall to wall over a street. */
export interface Wire {
  a: XZ;
  b: XZ;
  street: string;
}

/** What `wiresOver` goes by (`OVER_STREET`, or `GFX.curtain` of step 655, which has only the west of its street: `west`). */
export interface Over { streets: readonly string[]; every: number; clear: number; edge: number; up: number; tall: number; span: readonly [number, number]; west?: number }

/** GFX-MAP, step 371: where wires hang across the great streets: square to each, every so many metres, from a tall wall to a tall wall. */
export function wiresOver(nav: NavData, wallList: readonly CollisionWall[], O: Over = OVER_STREET): Wire[] {
  // (Whatever is as high as the wire is in its way; it can hang only on what is taller.)
  const any = new Walls(wallList.filter((w) => w.y1 > O.up - 1.5 && w.y0 < O.up + 0.5));
  const houses = wallList.filter((w) => w.y1 >= O.tall && w.y0 < O.up - 0.5);
  const tall = new Walls(houses);
  const out: Wire[] = [];
  const mid = (w: Wire): XZ => [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2];
  const nodes = nav.roads.nodes.map((p, n) => ({ p, joins: new Set(nav.roads.edges.filter((e) => e.a === n || e.b === n).map((e) => e.name)).size })).filter((n) => n.joins > 1);
  for (const street of O.streets)
    for (const e of nav.roads.edges) {
      if (e.name !== street) continue;
      for (let i = 1; i < e.points.length; i++) {
        const [p, q] = [e.points[i - 1]!, e.points[i]!];
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (len < 1) continue;
        const [tx, tz] = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
        for (let d = 0.5; d < len; d += 1) {
          const [x, z] = [p[0] + tx * d, p[1] + tz * d];
          if (O.west !== undefined && x > O.west) continue;
          const [l, r] = [any.hit(x, z, -tz, tx, O.span[1]), any.hit(x, z, tz, -tx, O.span[1])];
          if (l + r < O.span[0] || l + r > O.span[1]) continue;
          if (Math.abs(tall.hit(x, z, -tz, tx, O.span[1]) - l) > 0.05 || Math.abs(tall.hit(x, z, tz, -tx, O.span[1]) - r) > 0.05) continue;
          const wire: Wire = { a: [x - tz * l, z + tx * l], b: [x + tz * r, z - tx * r], street };
          const m = mid(wire);
          if (edgeDepth(nav.bounds, m[0], m[1]) < O.edge || nodes.some(({ p: n }) => Math.hypot(n[0] - x, n[1] - z) < O.clear)) continue;
          if (out.some((o) => Math.hypot(mid(o)[0] - m[0], mid(o)[1] - m[1]) < O.every)) continue;
          // There is a house behind either end, not the thin of a corner.
          if (![[-(l + 0.3)], [r + 0.3]].every(([s]) => houses.some((w) => inRing(w.ring, x + tz * s!, z - tx * s!)))) continue;
          out.push(wire);
        }
      }
    }
  return out;
}
