import { CITY_DETAIL } from '../../src/config';
import { type Pt, hash01 } from '../../src/map/geom2d';
import { inRing } from './buildings';

/** An attic storey standing on a roof: its middle, half its size along the street wall (`u`) and across it, how high its wall is. */
export interface Attic {
  c: Pt;
  u: Pt;
  n: Pt;
  hu: number;
  hv: number;
  h: number;
}

/**
 * GFX-MAP, step 282: the pavilions along a long block's roof. The streets' great blocks ended in one straight line a
 * hundred metres long; real ones are broken by attics over the middle and the ends. One to so many metres of street
 * wall, back from the edge (the streets rebuild what is nearer), wherever the roof has room.
 */
export function attics(walls: readonly { a: Pt; c: Pt; n: Pt; len: number }[], outer: readonly Pt[], id: number, holes: readonly (readonly Pt[])[] = [], free: (q: Pt) => boolean = () => true): Attic[] {
  const A = CITY_DETAIL.attic;
  const out: Attic[] = [];
  walls.forEach((w, k) => {
    if (w.len < A.from) return;
    const u: Pt = [(w.c[0] - w.a[0]) / w.len, (w.c[1] - w.a[1]) / w.len];
    const count = Math.max(1, Math.round(w.len / A.every));
    const h = A.wall[0] + hash01(id, 71) * (A.wall[1] - A.wall[0]);
    // Alternate ones are wider, by house: a middle and two wings, or all alike.
    const wide = hash01(id, 72) * A.wider;
    const hu = (A.width[0] + hash01(id * 5 + k, 73) * (A.width[1] - A.width[0])) / 2;
    for (let i = 0; i < count; i++) {
      const d = ((i + 0.5) / count) * w.len;
      const q: Attic = { u, n: w.n, hu: i % 2 ? hu : hu + wide / 2, hv: A.deep / 2, h, c: [0, 0] };
      const back = A.back + q.hv;
      q.c = [w.a[0] + u[0] * d - w.n[0] * back, w.a[1] + u[1] * d - w.n[1] * back];
      const at = (s: number, t: number): Pt => [q.c[0] + u[0] * s + w.n[0] * t, q.c[1] + u[1] * s + w.n[1] * t];
      const room = [-1, 0, 1].every((s) => [-1, 0, 1].every((t) => {
        const p = at(s * (q.hu + A.clear), t * (q.hv + A.clear));
        return inRing(p, outer) && !holes.some((r) => inRing(p, r)) && free(p);
      }));
      const reach = Math.hypot(q.hu, q.hv);
      if (room && !out.some((o) => Math.hypot(o.c[0] - q.c[0], o.c[1] - q.c[1]) < reach + Math.hypot(o.hu, o.hv))) out.push(q);
    }
  });
  return out;
}

/** Step 284: where a turret stands on a house: over the first corner where two of its street walls meet, set back from both. */
export function turret(walls: readonly { a: Pt; c: Pt; n: Pt; len: number }[], outer: readonly Pt[], holes: readonly (readonly Pt[])[] = [], free: (q: Pt) => boolean = () => true): Pt | null {
  const { turret: T, attic: A } = CITY_DETAIL;
  /** Where the walls' lines, moved in by `d`, cross. */
  const cross = (v: (typeof walls)[number], w: (typeof walls)[number], d: number): Pt => {
    const det = v.n[0] * w.n[1] - v.n[1] * w.n[0];
    const [p, q] = [v.a[0] * v.n[0] + v.a[1] * v.n[1] - d, w.a[0] * w.n[0] + w.a[1] * w.n[1] - d];
    return [(p * w.n[1] - q * v.n[1]) / det, (v.n[0] * q - w.n[0] * p) / det];
  };
  for (const v of walls)
    for (const w of walls) {
      if (v === w || v.len < T.wall || w.len < T.wall || v.n[0] * w.n[1] - v.n[1] * w.n[0] < 0.75) continue; // (Less than nothing: the corner of a yard.)
      const x = cross(v, w, 0);
      const to = (q: Pt): number => Math.hypot(q[0] - x[0], q[1] - x[1]);
      if (to(v.c) > T.gap || to(w.a) > T.gap) continue;
      const c = cross(v, w, A.back + T.r);
      const room = Array.from({ length: 8 }, (_, i): Pt => [c[0] + Math.cos((i * Math.PI) / 4) * (T.r + A.clear), c[1] + Math.sin((i * Math.PI) / 4) * (T.r + A.clear)]);
      if (room.every((q) => inRing(q, outer) && !holes.some((h) => inRing(q, h)) && free(q))) return c;
    }
  return null;
}
