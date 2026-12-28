import { type Pt, simplifyRing } from '../../src/map/geom2d';
import { inRing } from './buildings';
import { type Paths, difference, fromPath, intersect, offsetPolylines, offsetRegion, toPath, union, unionRings, withoutScraps } from './clip';

export interface FootwayRules {
  /** A pavement's least width before a wall (m). */
  wide: number;
  /** Steps in the row of houses narrower than twice this are gone over straight (m). */
  even: number;
  /** The least before a house that stands nearer to the middle than that (m). */
  sill: number;
  /** Half the carriageway that is never taken (m): of any street, those with buses, and between two houses over the kerb. */
  core: { usual: number; main: number; least: number };
  /** A street is drawn back from a wall at its end if it goes no further into the house than this (m). */
  back: number;
  mains: readonly string[];
  /** How far its kerb may stray, to run straight for longer (m). */
  stray: number;
  /** Bits of pavement smaller than this are not made, nor of kerb before a house that stands over it (m2). */
  least: number;
  crumb: number;
}

/** Does a line come into a ring? */
function meets(pts: readonly Pt[], ring: readonly Pt[]): boolean {
  const [x0, x1] = [Math.min(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[0]))];
  const [y0, y1] = [Math.min(...ring.map((p) => p[1])), Math.max(...ring.map((p) => p[1]))];
  return pts.some((b, i) => {
    const a = pts[i - 1];
    if (!a || Math.max(a[0], b[0]) < x0 || Math.min(a[0], b[0]) > x1 || Math.max(a[1], b[1]) < y0 || Math.min(a[1], b[1]) > y1) return false;
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25);
    for (let k = 0; k <= n; k++) if (inRing([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], ring)) return true;
    return false;
  });
}

/** How near (m) p is to a line. */
function off(p: Pt, pts: readonly Pt[]): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1]!, pts[i]!];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]));
  }
  return best;
}

const length = (pts: readonly Pt[]): number => pts.reduce((sum, b, i) => (i ? sum + Math.hypot(b[0] - pts[i - 1]![0], b[1] - pts[i - 1]![1]) : 0), 0);

/** The line, `d` m shorter at its last end; null if less than `keep` m of it is left. */
function shorter(pts: readonly Pt[], d: number, keep: number): Pt[] | null {
  const out = [...pts];
  let left = d;
  while (out.length > 1) {
    const [a, b] = [out[out.length - 2]!, out[out.length - 1]!];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L > left) {
      out[out.length - 1] = [b[0] + ((a[0] - b[0]) * left) / L, b[1] + ((a[1] - b[1]) * left) / L];
      break;
    }
    left -= L;
    out.pop();
  }
  return out.length > 1 && length(out) >= keep ? out : null;
}

/**
 * Step 358: the streets, those that end at a house's wall (or in it) with nothing going on from there drawn back, so that
 * the middle kept for traffic (`besideWalls`) leaves room for a pavement across the end. `within`: is there a house at a
 * point, on the ground? (Not under one that is ridden through.)
 */
export function shortOfWalls<S extends { pts: readonly Pt[]; class: string }>(streets: readonly S[], within: (p: Pt) => boolean, F: FootwayRules): S[] {
  const cap = (s: S): number => (F.mains.includes(s.class) ? F.core.main : F.core.usual);
  return streets.map((s) => {
    let pts = [...s.pts];
    for (let e = 0; e < 2; e++) {
      pts.reverse();
      const end = pts[pts.length - 1]!;
      const from = pts[pts.length - 2];
      if (!from || Math.hypot(pts[0]![0] - end[0], pts[0]![1] - end[1]) < 0.3 || streets.some((o) => o !== s && off(end, o.pts) < 0.3)) continue;
      const need = F.wide + cap(s);
      // How far it is from the end to the wall ahead; less than nothing if the end is in the house.
      let room = 0;
      if (within(end)) {
        for (room = -0.1; room > -F.back; room -= 0.1) {
          const p = shorter(pts, -room, 0);
          if (!p || !within(p[p.length - 1]!)) break;
        }
        if (room <= -F.back) continue;
      } else {
        const L = Math.hypot(end[0] - from[0], end[1] - from[1]);
        while (room < need && !within([end[0] + ((end[0] - from[0]) / L) * room, end[1] + ((end[1] - from[1]) / L) * room])) room += 0.1;
      }
      if (room < need) pts = shorter(pts, need - room, 1) ?? shorter(pts, length(pts) - 1, 0) ?? pts;
    }
    return { ...s, pts };
  });
}

/**
 * GFX-MAP, step 345: the carriageways, less a strip along every wall that stands close to one. A street with no width on
 * the map is drawn as wide as its kind, and on the narrow ones that was up to the shops' doors. The middle, that traffic
 * drives on, always stays.
 */
export function besideWalls(road: Paths, streets: readonly { pts: readonly Pt[]; class: string }[], walls: readonly (readonly Pt[])[], F: FootwayRules, arc = 0.12): Paths {
  const before = (rings: readonly (readonly Pt[])[], wide: number, even: number): Paths => offsetRegion(offsetRegion(unionRings(rings), wide + even, arc), -even, arc).map((p) => toPath(simplifyRing(fromPath(p), F.stray)));
  const strip = before(walls, F.wide, F.even);
  const main = streets.filter((s) => F.mains.includes(s.class));
  const core = union(offsetPolylines(streets.filter((s) => !main.includes(s)).map((s) => s.pts), F.core.usual, arc), offsetPolylines(main.map((s) => s.pts), F.core.main, arc));
  // (The pieces taken, then the road without them: so that a crumb is not taken at all.)
  const all = difference(road, core);
  const taken = withoutScraps(difference(all, difference(all, strip)), F.least);
  // Under a house there is no road, but where one goes through it.
  const solid = walls.filter((w) => !streets.some((s) => meets(s.pts, w)));
  const left = difference(road, taken);
  // (Nor is a lane between two such houses ever closed.)
  const lane = offsetPolylines(streets.map((s) => s.pts), F.core.least, arc);
  return difference(left, withoutScraps(intersect(left, union(difference(before(solid, F.sill, F.sill), lane), unionRings(solid))), F.crumb));
}
