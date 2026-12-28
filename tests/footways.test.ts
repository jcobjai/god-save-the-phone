import { describe, expect, it } from 'vitest';
import { offsetPolylines, toExPolygons } from '../scripts/lib/clip';
import { besideWalls, shortOfWalls } from '../scripts/lib/footways';
import { BAKE } from '../src/config';
import type { Pt } from '../src/map/geom2d';

// GFX-MAP, step 345: a street drawn as wide as its kind had its shops' doors on the kerb.
const F = BAKE.footway;
const street = { pts: [[0, -40], [0, 40]] as Pt[], class: 'unclassified' };
const road = offsetPolylines([street.pts], 3.5, 0.02);
const house = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const edge = (walls: Pt[][], n: number, side = 1, s = street): number => {
  let far = 0;
  for (const { outer } of toExPolygons(besideWalls(road, [s], walls, F)))
    for (const [i, a] of outer.entries()) {
      const b = outer[(i + 1) % outer.length]!;
      if (a[1] > n !== b[1] > n) far = Math.max(far, side * (a[0] + ((b[0] - a[0]) * (n - a[1])) / (b[1] - a[1])));
    }
  return far;
};
describe('a pavement before a house that stands close to the road', () => {
  it('is wide enough to walk on, and the other side stays as it was', () => {
    const w = [house(4, -20, 14, 20)];
    expect(edge(w, 0)).toBeCloseTo(4 - F.wide, 1);
    expect(edge(w, 0, -1)).toBeCloseTo(3.5, 1);
    expect(edge([], 0)).toBeCloseTo(3.5, 1);
  });
  it('a house that stands over the kerb has a kerb, and no road under it, unless the road goes through it', () => {
    expect(edge([house(2.4, -20, 14, 20)], 0)).toBeCloseTo(2.4 - F.sill, 1);
    expect(edge([house(2.4, -20, 14, 20)], 0, -1)).toBeCloseTo(3.5, 1);
    expect(edge([house(-10, -5, 10, 5)], 0)).toBeCloseTo(F.core.usual, 1);
  });
  it('never takes the way that cars need, and buses need more', () => {
    const w = [house(3.8, -20, 14, 20), house(-14, -20, -3.8, 20)];
    expect(edge(w, 0)).toBeCloseTo(F.core.usual, 1);
    expect(edge(w, 0, 1, { ...street, class: 'secondary' })).toBeCloseTo(F.core.main, 1);
  });
  it('is not closed between two houses that stand over it', () => {
    const w = [house(1.8, -20, 14, 20), house(-14, -20, -1.8, 20)];
    expect(edge(w, 0)).toBeCloseTo(F.core.least, 1);
    expect(edge(w, 0, -1)).toBeCloseTo(F.core.least, 1);
  });
  it('and keeps its other side where only one house stands over it', () => {
    const w = [house(1.8, -20, 14, 20), house(-14, -20, -2.9, 20)];
    expect(edge(w, 0, -1)).toBeCloseTo(F.core.usual, 1);
  });
  it('does not follow every step in the houses', () => {
    const w = [house(4, -20, 14, -1), house(4.8, -1, 14, 1), house(4, 1, 14, 20)];
    expect(edge(w, 0)).toBeLessThan(4 - F.wide + 0.15);
  });
  // Step 358: a dead end ran up to somebody's door, its yellow lines under the wall.
  it('has a pavement across a dead end, and one that ends in a house stops before it', () => {
    const cul = (y: number): Pt[] => [[0, -40], [0, y]];
    const wall = house(-20, 20, 20, 30);
    const inWall = (p: Pt): boolean => Math.abs(p[0]) < 20 && p[1] > 20 && p[1] < 30;
    const end = (y: number, others: Pt[][] = []): number => {
      const s = shortOfWalls([cul(y), ...others].map((pts) => ({ pts, class: 'service' })), inWall, F);
      const at = toExPolygons(besideWalls(offsetPolylines([cul(y), ...others], 3.5, 0.02), s, [wall], F)).flatMap(({ outer }) => outer.flatMap((a, i) => {
        const b = outer[(i + 1) % outer.length]!;
        return a[0] > 0.1 !== b[0] > 0.1 ? [a[1] + ((b[1] - a[1]) * (0.1 - a[0])) / (b[0] - a[0])] : [];
      }));
      return Math.max(...at);
    };
    for (const y of [18, 19.5, 22]) expect(end(y)).toBeCloseTo(20 - F.wide, 1);
    // Not where another street goes on from its end, nor far from any wall.
    expect(shortOfWalls([{ pts: cul(18), class: 'service' }, { pts: [[-30, 18], [30, 18]], class: 'service' }], inWall, F)[0]!.pts).toEqual(cul(18));
    expect(shortOfWalls([{ pts: cul(8), class: 'service' }], inWall, F)[0]!.pts).toEqual(cul(8));
    // A stub of a few metres off a wide street goes back as well, to its first metre if need be.
    const stub = shortOfWalls([{ pts: [[0, 14], [0, 21]], class: 'service' }], inWall, F)[0]!.pts;
    expect(stub.length).toBe(2);
    expect(Math.abs(stub[1]![1] - (20 - F.wide - F.core.usual))).toBeLessThan(0.15);
    expect(shortOfWalls([{ pts: [[0, 17], [0, 21]], class: 'service' }], inWall, F)[0]!.pts[1]![1]).toBeCloseTo(18, 1);
  });
  it('leaves the kerb alone where there is a pavement already', () => {
    expect(edge([house(5.2, -20, 14, 20)], 0)).toBeCloseTo(3.5, 1);
  });
});
