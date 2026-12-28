import { describe, expect, it } from 'vitest';
import { type Paths, offsetPolylines, toExPolygons, union } from '../scripts/lib/clip';
import { roundAll } from '../scripts/lib/corners';
import { settsOf } from '../scripts/lib/setts';
import { BAKE } from '../src/config';
import { type Pt, pointInRing } from '../src/map/geom2d';

// GFX-MAP, step 140: a setted street ended in half a disc, out in the middle of the street it met.
const inside = (p: Paths, q: Pt): boolean => toExPolygons(p).some((e) => pointInRing(q, e.outer) && !e.holes.some((h) => pointInRing(q, h)));
type Line = { pts: Pt[]; w: number };
const all = (...l: Line[]): Paths => {
  const road = l.reduce<Paths>((a, s) => union(a, offsetPolylines([s.pts], s.w / 2, 0.05)), []);
  return union(road, roundAll(road, BAKE.corner, () => true));
};

describe('where setts end', () => {
  const main: Line = { pts: [[-30, 0], [30, 0]], w: 8 };
  const lane: Line = { pts: [[0, 0], [0, 30]], w: 5 };
  const got = settsOf([lane], [main], all(main, lane), BAKE.setts);
  it('is a straight line along the street they meet, all the way across', () => {
    for (const x of [-2.3, -1, 0, 1, 2.3]) {
      expect(inside(got, [x, 3.8])).toBe(false);
      expect(inside(got, [x, 4.2])).toBe(true);
    }
  });
  it('and they fill the round corners of their own street', () => {
    const road = all(main, lane);
    const spot: Pt = [2.8, 4.25];
    expect(inside(road, spot)).toBe(true);
    expect(inside(got, spot)).toBe(true);
  });
  it('is square across where the same street goes on in tar', () => {
    const on: Line = { pts: [[0, 30], [0, 60]], w: 5 };
    const g = settsOf([lane], [main, on], all(main, lane, on), BAKE.setts);
    for (const x of [-2.2, 0, 2.2]) expect([29.8, 30.2].map((y) => inside(g, [x, y]))).toEqual([true, false]);
  });
  it('is the other way about where a tarred alley runs into a setted street, even askew, and however its line is cut up', () => {
    const alley: Line = { pts: [[0, 15], [20, 25]], w: 3 };
    for (const st of [[{ pts: [[0, 0], [0, 15], [0, 30]], w: 5 }], [{ pts: [[0, 0], [0, 15]], w: 5 }, { pts: [[0, 15], [0, 30]], w: 5 }]] as Line[][]) {
      const g = settsOf(st, [main, alley], all(main, ...st, alley), BAKE.setts);
      for (const p of [[0.5, 15], [2.2, 14], [2.2, 17.5], [-2, 15]] as Pt[]) expect(inside(g, p), String(p)).toBe(true);
      expect(inside(g, [6, 18])).toBe(false);
      // At its other end it is as before.
      expect(inside(g, [0, 3.8])).toBe(false);
    }
  });
  it('leaves a street alone that meets no tar', () => {
    const g = settsOf([lane], [], all(lane), BAKE.setts);
    expect(inside(g, [0, 0.2])).toBe(true);
    expect(inside(g, [0, 29.8])).toBe(true);
  });
});
