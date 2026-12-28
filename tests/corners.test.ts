import { describe, expect, it } from 'vitest';
import { cornerRoom, nearPiece, roundAll, roundCorners, smoothKerb, softKerb } from '../scripts/lib/corners';
import { type Paths, difference, offsetPolylines, offsetRegion, toExPolygons, union, unionRings, withoutScraps } from '../scripts/lib/clip';
import { BAKE } from '../src/config';
import { type Pt, signedArea } from '../src/map/geom2d';

// GFX-MAP, step 84: where two streets met, the pavement came to a sharp point.
const R = BAKE.corner.radius;
const area = (p: Paths): number => toExPolygons(p).reduce((s, q) => s + Math.abs(signedArea(q.outer)), 0);
const road = (...lines: Pt[][]): Paths => lines.reduce<Paths>((all, l) => union(all, offsetPolylines([l], 3, 0.05)), []);

describe('a street corner is round', () => {
  const cross = road([[-30, 0], [30, 0]], [[0, -30], [0, 30]]);
  it('at all four corners of a crossroads, by an arc of the radius', () => {
    const got = roundCorners(cross, BAKE.corner, () => true);
    expect(toExPolygons(got)).toHaveLength(4);
    // A little more than the true arc leaves: it is drawn in a few straight pieces, on the road's side of it.
    const arc = R * R * (1 - Math.PI / 4);
    expect(area(got) / 4).toBeGreaterThan(arc * 0.98);
    expect(area(got) / 4).toBeLessThan(arc * 1.25);
    // Nothing of the straight kerb moves.
    for (const p of toExPolygons(got)) for (const q of p.outer) expect(Math.max(Math.abs(q[0]), Math.abs(q[1]))).toBeLessThan(3 + R + 0.1);
  });
  it('but not one with something standing on it', () => {
    expect(toExPolygons(roundCorners(cross, BAKE.corner, (p) => p.outer[0]![0] > 0))).toHaveLength(2);
  });
  it('and a narrow pavement between two roads is not taken for a corner', () => {
    const pair = road([[-30, 0], [30, 0]], [[-30, 7.5], [30, 7.5]]);
    expect(toExPolygons(roundCorners(pair, BAKE.corner, () => true))).toHaveLength(0);
  });
});

describe('a corner with something in the way of the full arc (GFX-MAP, step 138)', () => {
  const cross = road([[-30, 0], [30, 0]], [[0, -30], [0, 30]]);
  /** A post this far from the kerbs' meeting point, into the pavement, at the corner of +x +y. */
  const post = (d: number) => (p: { outer: Pt[] }): boolean => !nearPiece([3 + d, 3 + d], p.outer, BAKE.corner.post);
  const size = (d: number): number => area(roundAll(cross, BAKE.corner, post(d)));
  it('turns on a smaller one that clears it, and the other corners keep the full one', () => {
    const [full, less, sharp] = [size(5), size(0.6), size(0.1)];
    expect(less).toBeLessThan(full - 0.1);
    expect(less).toBeGreaterThan(sharp + 0.05);
    expect(sharp).toBeCloseTo((full * 3) / 4, 1);
  });
  it('knows a post beside the middle of an edge, far from both its ends', () => {
    const ring: Pt[] = [[0, 0], [4, 0], [4, 1], [0, 1]];
    expect(([[2, -0.2], [2, 0.5], [2, -0.5]] as Pt[]).map((p) => nearPiece(p, ring, 0.35))).toEqual([true, true, false]);
  });
  it('asks for more room before a wide arc than before a small one (step 242)', () => {
    // Walls 2.4 m back from both kerbs: a wide arc would leave a ledge to walk on at the corner.
    const asked: number[] = [];
    roundAll(cross, BAKE.corner, (_, radius) => (asked.push(radius), false));
    expect([...new Set(asked)]).toEqual([BAKE.corner.radius, ...BAKE.corner.smaller]);
    expect(BAKE.corner.radius).toBeGreaterThanOrEqual(4);
    const room = (r: number): number => cornerRoom(r).wall;
    expect(room(BAKE.corner.radius)).toBeGreaterThanOrEqual(1.5);
    expect(room(2)).toBe(BAKE.corner.wall);
    expect(cornerRoom(2).walk).toBe(0);
    expect(cornerRoom(BAKE.corner.radius).walk).toBeGreaterThan(0.3);
  });
  it('is no different where nothing is in the way', () => {
    expect(area(roundAll(cross, BAKE.corner, () => true))).toBeCloseTo(area(roundCorners(cross, BAKE.corner, () => true)), 2);
  });
  it('still takes no narrow pavement for a corner', () => {
    const pair = road([[-30, 0], [30, 0]], [[-30, 7.5], [30, 7.5]]);
    expect(toExPolygons(roundAll(pair, BAKE.corner, () => true))).toHaveLength(0);
  });
});

describe('the kerb has no burrs (GFX-MAP, step 139)', () => {
  /** Bends of over 25 degrees one way and back within 1.2 m, and edges under 12 cm. */
  const faults = (p: Paths): { jogs: number; short: number; points: number } => {
    const out = { jogs: 0, short: 0, points: 0 };
    for (const q of toExPolygons(p))
      for (const r of [q.outer, ...q.holes]) {
        const at = (i: number): Pt => r[(i + r.length) % r.length]!;
        const turn = (i: number): number => {
          const [a, b, c] = [at(i - 1), at(i), at(i + 1)];
          const [u, v, x, y] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
          return Math.atan2(u * y - v * x, u * x + v * y);
        };
        r.forEach((a, i) => {
          const l = Math.hypot(at(i + 1)[0] - a[0], at(i + 1)[1] - a[1]);
          out.points++;
          if (l < 0.12) out.short++;
          if (turn(i) * turn(i + 1) < 0 && Math.min(Math.abs(turn(i)), Math.abs(turn(i + 1))) > 0.44 && l < 1.2) out.jogs++;
        });
      }
    return out;
  };
  // Streets that meet askew, as London's do.
  const cross = road([[-30, 0], [30, 4]], [[-3, -30], [5, 30]], [[-20, 30], [30, -22]]);
  const rounded = union(cross, roundAll(cross, BAKE.corner, () => true));
  const smooth = smoothKerb(rounded, BAKE.smooth);
  it('where a round corner was joined on', () => {
    expect(faults(rounded).short).toBeGreaterThan(5);
    expect(faults(smooth).short).toBe(0);
    expect(faults(smooth).jogs).toBe(0);
    expect(faults(smooth).points).toBeLessThan(faults(rounded).points);
  });
  it('nor a notch or a spur in it, and the road is where it was', () => {
    const sq = (x: number, y: number, w: number, h: number): Pt[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    const notched = difference(unionRings([sq(0, 0, 40, 7), sq(10, 6.9, 0.5, 0.5)]), unionRings([sq(20, 6.6, 0.5, 0.5)]));
    const got = smoothKerb(notched, BAKE.smooth);
    expect(faults(got).jogs).toBe(0);
    expect(area(difference(got, unionRings([sq(0, 0, 40, 7)])))).toBeLessThan(0.05);
    expect(area(got)).toBeGreaterThan(279);
    expect(Math.abs(area(smooth) - area(rounded))).toBeLessThan(area(rounded) * 0.005);
  });
});

describe('no pinholes in the road (GFX-MAP, step 95)', () => {
  it('fills a hole too small to be a pavement and keeps a real island, and drops a scrap of road', () => {
    const sq = (x: number, y: number, s: number): Pt[] => [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
    const road = difference(unionRings([sq(0, 0, 30), sq(50, 0, 0.2)]), unionRings([sq(5, 5, 0.3), sq(15, 15, 4)]));
    const [poly, ...more] = toExPolygons(withoutScraps(road, 1));
    expect(more).toHaveLength(0);
    expect(poly!.holes).toHaveLength(1);
    expect(Math.abs(signedArea(poly!.holes[0]!))).toBeCloseTo(16, 1);
  });
});

// Step 154: a corner was turned in three or four straight pieces, and the kerb and both its yellow lines showed every one.
describe('a corner turns without angles to be seen', () => {
  const most = (p: Paths): number => {
    let got = 0;
    for (const q of toExPolygons(p))
      for (const ring of [q.outer, ...q.holes])
        ring.forEach((c, i) => {
          const [a, b] = [ring.at(i - 1)!, ring[(i + 1) % ring.length]!];
          const [u, v, x, y] = [c[0] - a[0], c[1] - a[1], b[0] - c[0], b[1] - c[1]];
          if (Math.max(Math.abs(c[0]), Math.abs(c[1])) < 12) got = Math.max(got, Math.abs(Math.atan2(u * y - v * x, u * x + v * y)));
        });
    return (got * 180) / Math.PI;
  };
  const cross = road([[-30, 0], [30, 4]], [[-3, -30], [5, 30]]);
  const kerb = smoothKerb(union(cross, roundAll(cross, BAKE.corner, () => true)), BAKE.smooth);
  const soft = softKerb(kerb, BAKE.soft);
  it('no more than 20 degrees at a time, where it was 40', () => {
    expect(most(kerb)).toBeGreaterThan(38);
    expect(most(soft)).toBeLessThan(20);
  });
  it('and the kerb is where it was, to a few centimetres', () => {
    expect(area(difference(soft, offsetRegion(kerb, BAKE.soft.stray + 0.01, 0.01)))).toBeLessThan(0.001);
    expect(area(difference(offsetRegion(kerb, -BAKE.soft.stray - 0.01, 0.01), soft))).toBeLessThan(0.001);
  });
  it('a corner left sharp for want of room loses its point and no more; holes too', () => {
    const sq = (x: number, y: number, s: number): Pt[] => [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
    const got = softKerb(difference(unionRings([sq(-5, -5, 10)]), unionRings([sq(-2, -2, 4)])), BAKE.soft);
    expect(toExPolygons(got)[0]!.holes).toHaveLength(1);
    expect(most(got)).toBeLessThan(40);
    expect(Math.abs(area(got) - Math.abs(signedArea(toExPolygons(got)[0]!.holes[0]!)) - 84)).toBeLessThan(0.3);
  });
});
