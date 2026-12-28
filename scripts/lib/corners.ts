import { type Pt, pointInRing, signedArea } from '../../src/map/geom2d';
import { BAKE } from '../../src/config';
import { type ExPolygon, type Paths, UNITS, cleaned, difference, offsetRegion, toExPolygons, toPath, union } from './clip';

const HAIR = 0.03;

/** Whether `p` is in the ring or within `d` m of its edge. */
export function nearPiece(p: Pt, ring: readonly Pt[], d: number): boolean {
  return pointInRing(p, ring) || ring.some((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const [x, y] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)));
    return Math.hypot(a[0] + x * t - p[0], a[1] + y * t - p[1]) < d;
  });
}

/**
 * GFX-MAP, step 84: what a road gains where two of its kerbs meet in a point, to turn there on an arc of `radius` m. `keep`
 * says which corners may go (nothing standing there, nobody's way across it). Pieces larger than `most` m2 are no corner but
 * a pavement too narrow to have an arc on both sides, and stay as they are; ones under `least` are not worth their triangles.
 */
export function roundCorners(road: Paths, rule: { radius: number; least: number; most: number; arc: number }, keep: (piece: ExPolygon) => boolean): Paths {
  const closed = offsetRegion(offsetRegion(road, rule.radius, rule.arc), -rule.radius, rule.arc);
  // Grown and shrunk again a straight kerb is a hair off where it was: those slivers go, and a corner's piece overlaps the road a little.
  const solid = cleaned(offsetRegion(offsetRegion(difference(closed, road), -HAIR, rule.arc), HAIR + 0.01, rule.arc), HAIR);
  return toExPolygons(solid)
    .filter((p) => {
      const a = Math.abs(signedArea(p.outer));
      return !p.holes.length && a >= rule.least && a <= rule.most && keep(p);
    })
    .map((p) => toPath(p.outer));
}

/** Step 138: the same, and where the full arc may not go, the widest of `smaller` radii that may. */
export function roundAll(road: Paths, rule: Parameters<typeof roundCorners>[1] & { smaller: readonly number[] }, keep: (piece: ExPolygon, radius: number) => boolean): Paths {
  let got = roundCorners(road, rule, (p) => keep(p, rule.radius));
  for (const radius of rule.smaller) {
    const k = (radius / rule.radius) ** 2;
    got = union(got, roundCorners(union(road, got), { radius, least: rule.least * k, most: rule.most * k, arc: rule.arc }, (p) => keep(p, radius)));
  }
  return got;
}

/** Step 242: how far a corner's piece keeps from walls and from people's way (m): an arc wider than `wide.over` leaves a pavement to walk on. */
export function cornerRoom(radius: number): { wall: number; walk: number } {
  const c = BAKE.corner;
  return radius > c.wide.over ? { wall: c.wide.wall, walk: c.wide.walk } : { wall: c.wall, walk: 0 };
}

/**
 * Step 139: the road without what joining its pieces left along the kerb: burrs of a few centimetres, and spurs and notches
 * narrower than `radius` twice. (A third of the outline's points were such, and the painted lines followed every one.)
 */
export function smoothKerb(road: Paths, rule: { radius: number; arc: number; hair: number }): Paths {
  const by = (p: Paths, d: number): Paths => offsetRegion(offsetRegion(p, d, rule.arc), -d, rule.arc);
  return cleaned(by(by(road, -rule.radius), rule.radius), rule.hair);
}

/**
 * Step 154: every angle of the outline over `turn` (rad) taken off, in bends of about `bend`: along an arc from a point on
 * the piece before to one as far along the piece after, half of the shorter at most, and passing the old point by no more
 * than `stray` m; no piece much under `piece` m (the grid is a centimetre: shorter ones point anywhere). A round corner made of three straight pieces comes out round; a sharp one loses its point only.
 */
export function softKerb(road: Paths, rule: { turn: number; bend: number; stray: number; piece: number }): Paths {
  const soft = road.map((ring) => {
    const out: typeof ring = [];
    ring.forEach((q, i) => {
      const a = ring[(i + ring.length - 1) % ring.length]!;
      const b = ring[(i + 1) % ring.length]!;
      const [u, v, x, y] = [q.X - a.X, q.Y - a.Y, b.X - q.X, b.Y - q.Y];
      const [before, after] = [Math.hypot(u, v), Math.hypot(x, y)];
      const turn = Math.abs(Math.atan2(u * y - v * x, u * x + v * y));
      if (turn <= rule.turn || !before || !after) {
        out.push(q);
        return;
      }
      // An arc that leaves the one piece and joins the other straight on; its middle passes the point at `back` x tan(turn / 4).
      const back = Math.min(before / 2, after / 2, (rule.stray * UNITS) / Math.tan(turn / 4));
      const r = back / Math.tan(turn / 2);
      const [fx, fy] = [u / before, v / before];
      const way = Math.sign(u * y - v * x);
      const n = Math.max(2, Math.min(Math.ceil(turn / rule.bend), Math.floor((r * turn) / (rule.piece * UNITS))));
      for (let k = 0; k <= n; k++) {
        const t = (turn * k) / n;
        const [on, off] = [r * Math.sin(t) - back, way * r * (1 - Math.cos(t))];
        out.push({ X: Math.round(q.X + fx * on - fy * off), Y: Math.round(q.Y + fy * on + fx * off) });
      }
    });
    // Where two arcs meet in the middle of a piece, one point is enough.
    return out.filter((q, i) => {
      const p = out[(i + out.length - 1) % out.length]!;
      return Math.hypot(q.X - p.X, q.Y - p.Y) >= (rule.piece * UNITS) / 2;
    });
  });
  return union(soft, []);
}
