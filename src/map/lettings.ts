import { LETTINGS } from '../config';
import { Lines } from './avenue';
import { chance } from './backStreets';
import { insides, Spots } from './cells';
import { edgeDepth, inRing } from './edge';
import type { CollisionData, NavData } from './types';

/** Where a board is fixed: on the wall at (x, z), looking out along (nx, nz). */
export interface Letting {
  x: number;
  z: number;
  nx: number;
  nz: number;
}

/** GFX-MAP, step 388: houses with rooms to let: at one end of a street wall, where there is brick between two houses' windows. Worked out at load, never baked. */
export function lettingsOn(nav: NavData, { walls }: CollisionData): Letting[] {
  const L = LETTINGS;
  const roads = new Lines();
  nav.roads.edges.forEach((e, i) => roads.add(e.points, e.width / 2, i));
  const within = insides(walls.filter((w) => w.y1 > L.foot));
  const [trees, posts] = [new Spots(L.tree, nav.props.filter((p) => p.type === 'tree')), new Spots(L.post, nav.props.filter((p) => p.type !== 'tree' && (p.type.includes('lamp') || p.type.includes('light') || p.type.includes('signal'))))];
  const round = (v: number): number => Math.round(v * 100) / 100;
  const found: { p: Letting; rank: number }[] = [];
  for (const w of walls) {
    if (w.y0 > 0.3 || w.hand || w.y1 < L.tall[0]! || w.y1 > L.tall[1]!) continue;
    const n = w.ring.length / 2;
    for (let i = 0; i < n; i++) {
      let a = [w.ring[i * 2]!, w.ring[i * 2 + 1]!] as const;
      let b = [w.ring[((i + 1) % n) * 2]!, w.ring[((i + 1) % n) * 2 + 1]!] as const;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < L.long[0]! || len > L.long[1]!) continue;
      if (chance(a[0] + b[0], a[1] + b[1], 389) < 0.5) [a, b] = [b, a];
      const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const [x, z] = [a[0] + ux * L.inset, a[1] + uz * L.inset];
      let [nx, nz] = [-uz, ux];
      if (inRing(w.ring, x + nx * 0.2, z + nz * 0.2)) [nx, nz] = [-nx, -nz];
      if (!inRing(w.ring, x - nx * 0.2, z - nz * 0.2)) continue;
      if (edgeDepth(nav.bounds, x, z) < L.edge || roads.off(x + nx * 2, z + nz * 2) > L.far) continue;
      if ([0.3, 1.2, 2.5].some((d) => within(x + nx * d, z + nz * d))) continue;
      // To be read from either side: not in a corner.
      if ([-3, 3].some((d) => within(x + nx * 0.8 + ux * d, z + nz * 0.8 + uz * d))) continue;
      const by = (q: { x: number; z: number }, d: number): boolean => Math.hypot(q.x - x, q.z - z) < d;
      if (trees.near(x, z) || posts.near(x, z) || (nav.flags ?? []).some((f) => by({ x: f[0], z: f[2] }, 3))) continue;
      if ((nav.scaffolds ?? []).some((s) => by({ x: (s.a[0] + s.b[0]) / 2, z: (s.a[1] + s.b[1]) / 2 }, 14))) continue;
      found.push({ p: { x: round(x), z: round(z), nx: round(nx * 100) / 100, nz: round(nz * 100) / 100 }, rank: chance(x, z, 388) });
    }
  }
  found.sort((p, q) => p.rank - q.rank);
  const out: Letting[] = [];
  for (const { p } of found) if (out.length < L.most && out.every((o) => Math.hypot(o.x - p.x, o.z - p.z) >= L.apart)) out.push(p);
  return out;
}
