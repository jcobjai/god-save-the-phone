import { OVER_STREET, SCAFFOLD } from '../config';
import { Lines } from './avenue';
import { chance } from './backStreets';
import { CUT_LIST } from './cuts';
import { edgeDepth, inRing } from './edge';
import type { CollisionData, NavData, NavScaffold, XZ } from './types';

/** Its poles on the pavement: how many bays, and where each pole stands (x, z). */
export function polesOf({ a, b }: NavScaffold): { bays: number; at: XZ[] } {
  const S = SCAFFOLD;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const bays = Math.max(2, Math.round(len / S.bay));
  const [tx, tz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const at: XZ[] = [];
  for (let i = 0; i <= bays; i++) for (const out of [S.inner, S.outer]) at.push([a[0] + (tx * len * i) / bays - tz * out, a[1] + (tz * len * i) / bays + tx * out]);
  return { bays, at };
}

/**
 * GFX-MAP, step 377: houses with builders in: a straight wall by a road, tall enough, with room on the pavement for poles that
 * nobody walks through and nothing standing there already. Worked out at load, never baked; the same ones every time.
 */
export function scaffoldsOn(nav: NavData, { walls }: CollisionData): NavScaffold[] {
  const S = SCAFFOLD;
  const [roads, walks, cuts] = [new Lines(), new Lines(), new Lines()];
  nav.roads.edges.forEach((e, i) => roads.add(e.points, e.width / 2, i));
  for (const e of nav.pavements.edges) walks.add(e.points);
  for (const c of CUT_LIST) cuts.add(c.path);
  const great = new Lines();
  for (const e of nav.roads.edges) if (OVER_STREET.streets.includes(e.name)) great.add(e.points, e.width / 2);
  const round = (v: number): number => Math.round(v * 100) / 100;
  const found: { s: NavScaffold; rank: number }[] = [];
  for (const w of walls) {
    if (w.y0 > 0.3 || w.y1 < S.tall[0]! || w.y1 > S.tall[1]!) continue;
    const n = w.ring.length / 2;
    for (let i = 0; i < n; i++) {
      let a: XZ = [w.ring[i * 2]!, w.ring[i * 2 + 1]!];
      let b: XZ = [w.ring[((i + 1) % n) * 2]!, w.ring[((i + 1) % n) * 2 + 1]!];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < S.long[0]! || len > S.long[1]!) continue;
      const m: XZ = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (edgeDepth(nav.bounds, m[0], m[1]) < S.edge || S.not.some(([x, z, r]) => Math.hypot(m[0] - x, m[1] - z) < r)) continue;
      // Its street is on the side that is not the house's: x along it from a, z out from it.
      if (inRing(w.ring, m[0] - ((b[1] - a[1]) / len) * 0.3, m[1] + ((b[0] - a[0]) / len) * 0.3)) [a, b] = [b, a];
      const [tx, tz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const s: NavScaffold = {
        a: [round(a[0] + tx * S.inset), round(a[1] + tz * S.inset)],
        b: [round(b[0] - tx * S.inset), round(b[1] - tz * S.inset)],
        h: round(w.y1),
      };
      const on = (along: number, out: number): XZ => [a[0] + tx * along - tz * out, a[1] + tz * along + tx * out];
      const kerbs = [0.1, 0.5, 0.9].map((q) => roads.off(...on(len * q, S.outer)));
      if (kerbs.some((d) => d < S.kerb || d > S.far) || great.off(...m) < 12) continue;
      if (polesOf(s).at.some(([x, z]) => walks.off(x, z) < S.walk || cuts.off(x, z) < S.cut)) continue;
      // Clear all along it, up to a little beyond, of other houses and of whatever stands on the pavement.
      const inside = (x: number, z: number, more: number, deep: number): boolean => {
        const [dx, dz] = [x - a[0], z - a[1]];
        const [u, v] = [dx * tx + dz * tz, -dx * tz + dz * tx];
        return u > -more && u < len + more && v > -0.5 && v < deep;
      };
      if (nav.props.some((p) => inside(p.x, p.z, p.type === 'tree' ? S.tree : S.prop, S.outer + (p.type === 'tree' ? S.tree : S.prop)))) continue;
      if (nav.venues.some((p) => inside(p.x, p.z, 2, 6)) || nav.spawns.some((p) => inside(p.x, p.z, 3, 8))) continue;
      if ((nav.shops ?? []).some((q) => q[6] && inside((q[0] + q[2]) / 2, (q[1] + q[3]) / 2, 0.5, 0.8))) continue;
      const blocked = walls.some((o) => {
        for (const along of [0.4, len / 2, len - 0.4]) for (const out of [0.4, S.outer + 0.3]) if (inRing(o.ring, ...on(along, out))) return true;
        return false;
      });
      if (!blocked) found.push({ s, rank: chance(m[0], m[1], 377) });
    }
  }
  found.sort((p, q) => p.rank - q.rank);
  const out: NavScaffold[] = [];
  for (const { s } of found) if (out.length < S.most && out.every((o) => Math.hypot(o.a[0] - s.a[0], o.a[1] - s.a[1]) > S.apart)) out.push(s);
  return out;
}

export const withScaffolds = (nav: NavData, collision: CollisionData): NavData => ({ ...nav, scaffolds: scaffoldsOn(nav, collision) });
