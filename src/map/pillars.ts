import type * as THREE from 'three';
import { GFX } from '../config';
import { isPost } from '../slice/behind';
import { inRing } from '../slice/over';
import { Lines } from './avenue';
import { CUT_LIST } from './cuts';
import { across, holds, undersidesOf, type Underside } from './undersides';
import type { CollisionWall, NavData, XZ } from './types';

/**
 * GFX-MAP, step 538: where a broad piece of a house stands out over open ground with nothing under it, pillars: under every so
 * many of its beams (`slice/soffit.ts`), a row along each open edge and more between where that is far. `wall`: is (x, z) in a
 * wall that stands on the ground; `free`: nobody walks or drives there and nothing stands there.
 */
export function pillarsOf(u: Underside, wall: (x: number, z: number) => boolean, free: (x: number, z: number) => boolean): XZ[] {
  const P = GFX.pillars;
  if (u.y > P.high) return [];
  const area = u.tris.reduce((s, [a, b, c]) => s + Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2, 0);
  if (area < P.area) return [];
  const [dx, dz] = [-u.way[1], u.way[0]];
  const [ox, oz] = u.edges[0]![0];
  const s = u.tris.flatMap((t) => t.map(([x, z]) => (x - ox) * u.way[0] + (z - oz) * u.way[1]));
  const [lo, hi] = [Math.min(...s), Math.max(...s)];
  const n = Math.max(1, Math.round((hi - lo) / GFX.soffit.every));
  const step = Math.max(1, Math.round(P.most / ((hi - lo) / n)));
  const byWall = (x: number, z: number): boolean => Array.from({ length: 12 }, (_, i) => (i / 6) * Math.PI).some((a) => [0.5, 1].some((r) => wall(x + Math.cos(a) * P.wall * r, z + Math.sin(a) * P.wall * r)));
  const out: XZ[] = [];
  // From the middle beam both ways, so that both ends are alike.
  for (let i = Math.floor(n / 2) % step || step; i < n; i += step) {
    const d = lo + ((hi - lo) * i) / n;
    const p: XZ = [ox + u.way[0] * d, oz + u.way[1] * d];
    for (const [a, b] of across(u, p, [dx, dz])) {
      if (b - a < P.least) continue;
      const m = Math.max(1, Math.ceil((b - a - 2 * P.inset) / P.most));
      for (let j = 0; j <= m; j++) {
        const t = a + P.inset + ((b - a - 2 * P.inset) * j) / m;
        const [x, z] = [p[0] + dx * t, p[1] + dz * t];
        if (wall(x, z) || byWall(x, z) || !free(x, z)) continue;
        if (out.every((q) => Math.hypot(q[0] - x, q[1] - z) > P.apart)) out.push([Math.round(x * 100) / 100, Math.round(z * 100) / 100]);
      }
    }
  }
  return out;
}

/** Worked out at load, never baked; the same ones every time. */
export function withPillars(nav: NavData, walls: readonly CollisionWall[], city: THREE.Object3D): NavData {
  const P = GFX.pillars;
  const [roads, walks] = [new Lines(), new Lines()];
  for (const e of nav.roads.edges) roads.add(e.points, e.width / 2);
  for (const e of nav.pavements.edges) walks.add(e.points);
  for (const c of CUT_LIST) walks.add(c.path, P.cut);
  const low = walls.filter((w) => w.y0 <= 1);
  const near = (l: readonly { x: number; z: number }[], x: number, z: number, d: number): boolean => l.some((p) => Math.hypot(p.x - x, p.z - z) < d);
  const doors = [...nav.venues, ...nav.spawns];
  const things = nav.props.filter((p) => p.y === undefined || p.y < 1);
  // What has posts of its own already (the piazza's arcade) wants no more.
  const posts = low.filter((w) => isPost(w, GFX.behind));
  const carried = (u: Underside): boolean => posts.filter((w) => [0, 2, 4].some((i) => holds(u.tris, w.ring[i]!, w.ring[i + 1]!))).length > 1;
  const pillars = undersidesOf(city, walls).filter((u) => !carried(u)).flatMap((u) =>
    pillarsOf(u, (x, z) => low.some((w) => inRing(w.ring, x, z)), (x, z) => roads.off(x, z) > P.kerb && walks.off(x, z) > P.walk && !near(things, x, z, P.prop) && !near(doors, x, z, P.door)).map(([x, z]) => ({ x, z, y: u.y })),
  );
  return { ...nav, pillars };
}
