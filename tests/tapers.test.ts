import { describe, expect, it } from 'vitest';
import { offsetPolylines, toExPolygons, union, unionRings } from '../scripts/lib/clip';
import { tapers } from '../scripts/lib/tapers';
import { BAKE } from '../src/config';
import type { Pt } from '../src/map/geom2d';

// GFX-MAP, step 100: where a street changes its width from one stretch to the next, the kerb jumped sideways in one step.
const wide = { pts: [[0, 0], [0, 40]] as Pt[], width: 8 };
const thin = { pts: [[0, 40], [0, 90]] as Pt[], width: 6 };
const none = (): boolean => false;
const region = (rings: readonly Pt[][]) => union(union(offsetPolylines([wide.pts], 4, 0.05), offsetPolylines([thin.pts], 3, 0.05)), unionRings(rings));
/** How far out the road reaches to the east at height n. */
const reach = (rings: readonly Pt[][], n: number): number => {
  const out = toExPolygons(region(rings))[0]!.outer;
  let far = 0;
  for (const [i, a] of out.entries()) {
    const b = out[(i + 1) % out.length]!;
    if (a[1] > n !== b[1] > n) far = Math.max(far, a[0] + ((b[0] - a[0]) * (n - a[1])) / (b[1] - a[1]));
  }
  return far;
};

describe('a street that changes its width', () => {
  it('does so over some metres, on both sides, the narrower stretch giving way', () => {
    const got = tapers([wide, thin], BAKE.taper, none);
    const long = BAKE.taper.slope;
    expect(reach(got, 38)).toBeCloseTo(4, 1);
    expect(reach(got, 40 + long / 2)).toBeCloseTo(3.5, 1);
    expect(reach(got, 40 + long + 0.6)).toBeCloseTo(3, 1);
    expect(tapers([], BAKE.taper, none)).toEqual([]);
  });
  it('whichever way either stretch was drawn', () => {
    const back = { ...thin, pts: [...thin.pts].reverse() };
    expect(reach(tapers([back, wide], BAKE.taper, none), 40 + BAKE.taper.slope / 2)).toBeCloseTo(3.5, 1);
  });
  it('follows the street round a bend', () => {
    const bent = { pts: [[0, 40], [0, 42], [30, 60]] as Pt[], width: 6 };
    const got = tapers([wide, bent], BAKE.taper, none);
    expect(toExPolygons(unionRings(got)).length).toBe(1);
  });
  it('not where a wall stands in the way, round a corner into another street, or for a hand\'s breadth', () => {
    expect(tapers([wide, thin], BAKE.taper, (p) => p[0] > 3.2)).toEqual([]);
    expect(tapers([wide, { pts: [[0, 40], [40, 40]], width: 6 }], BAKE.taper, none)).toEqual([]);
    expect(tapers([wide, { ...thin, width: 7.8 }], BAKE.taper, none)).toEqual([]);
  });
});
