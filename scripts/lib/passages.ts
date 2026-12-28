import { BAKE } from '../../src/config';
import { type Pt } from '../../src/map/geom2d';
import { type Paths, difference, intersect, offsetPolylines, toExPolygons, union, unionRings } from './clip';
import type { ExPolygon } from './clip';
import type { Prism } from './buildings';

/** Where one building is ridden through at ground level: a mews arch, a yard entry. */
export interface Archway {
  /** Is this point in the way through? */
  inside: (q: Pt) => boolean;
  /** Footprint left standing at ground level, and the ceiling over the way through. */
  standing: ExPolygon[];
  ceiling: ExPolygon[];
}

const distTo = (q: Pt, a: Pt, c: Pt): number => {
  const dx = c[0] - a[0];
  const dy = c[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2));
  return Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t);
};

/**
 * Small roads (and passages mapped as going through a building) whose centre-line goes through a mapped building do so under an arch. Buildings that a road merely brushes
 * are left whole.
 */
export function planArchways(prisms: readonly Prism[], roads: readonly { pts: readonly Pt[]; class: string }[], footways: readonly (readonly Pt[])[], contains: (p: Prism, q: Pt) => boolean): Map<number, Archway> {
  const A = BAKE.arch;
  const out = new Map<number, Archway>();
  const lines = [...roads.filter((r) => A.classes.includes(r.class)).map((r) => ({ pts: r.pts, hw: A.halfWidth })), ...footways.map((pts) => ({ pts, hw: A.footHalfWidth }))];
  const boxes = lines.map(({ pts, hw }) => ({
    pts,
    hw,
    e0: Math.min(...pts.map((q) => q[0])), e1: Math.max(...pts.map((q) => q[0])), n0: Math.min(...pts.map((q) => q[1])), n1: Math.max(...pts.map((q) => q[1])),
  }));
  for (const p of prisms) {
    if (p.y0 > 2.5 || p.y1 - p.y0 < A.minHeight) continue;
    const e0 = Math.min(...p.outer.map((q) => q[0]));
    const e1 = Math.max(...p.outer.map((q) => q[0]));
    const n0 = Math.min(...p.outer.map((q) => q[1]));
    const n1 = Math.max(...p.outer.map((q) => q[1]));
    const through: { pts: readonly Pt[]; hw: number }[] = [];
    for (const l of boxes) {
      if (l.e1 < e0 || l.e0 > e1 || l.n1 < n0 || l.n0 > n1) continue;
      let hit = 0;
      for (let i = 0; i + 1 < l.pts.length; i++) {
        const a = l.pts[i]!;
        const c = l.pts[i + 1]!;
        const steps = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / A.step));
        for (let k = 0; k < steps; k++) if (contains(p, [a[0] + ((c[0] - a[0]) * (k + 0.5)) / steps, a[1] + ((c[1] - a[1]) * (k + 0.5)) / steps])) hit++;
      }
      if (hit > 0) through.push(l);
    }
    if (through.length === 0) continue;
    const corridor: Paths = [A.halfWidth, A.footHalfWidth].map((hw) => offsetPolylines(through.filter((t) => t.hw === hw).map((t) => t.pts), hw, 0.02)).reduce((a, b) => union(a, b));
    const foot = difference(unionRings([p.outer]), p.holes.length ? unionRings(p.holes) : []);
    out.set(p.id, {
      inside: (q) => through.some((l) => l.pts.some((a, i) => i + 1 < l.pts.length && distTo(q, a, l.pts[i + 1]!) < l.hw)),
      standing: toExPolygons(difference(foot, corridor)),
      ceiling: toExPolygons(intersect(foot, corridor)),
    });
  }
  return out;
}
