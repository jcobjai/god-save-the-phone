import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { pointInRing } from '../src/map/geom2d';
import { STAGE } from '../src/map/stage';
import type { NavData } from '../src/map/types';
import { bedPlants, flowerBed, inset } from '../src/slice/beds';
import { Kit } from '../src/slice/kit';
import { leafBlades } from '../src/slice/tree';

// GFX-MAP, step 162: the squares' flower beds are on the map, and were grass like the rest.
const ring: [number, number][] = [[10, 10], [18, 10], [18, 14], [10, 14]];

describe('a flower bed', () => {
  it('has an edge that goes in by as much as it is told, whichever way round it was drawn', () => {
    for (const r of [ring, [...ring].reverse()]) {
      const xs = inset(r, 0.5).map((p) => p[0]);
      const zs = inset(r, 0.5).map((p) => p[1]);
      expect([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]).toEqual([10.5, 17.5, 10.5, 13.5].map((v) => expect.closeTo(v, 5)));
    }
  });
  it('is planted all over in bands, each its colour, and nothing grows through the hedge', () => {
    const p = bedPlants(ring, 1);
    expect(p.length).toBeGreaterThan(200);
    expect(p.every((q) => pointInRing([q.x, q.z], inset(ring, GFX.beds.hedge.wide)))).toBe(true);
    expect(new Set(p.map((q) => q.band)).size).toBeGreaterThanOrEqual(3);
    expect(bedPlants(ring, 1)).toEqual(p);
    // The same way in from the edge, the same band.
    const by = p.map((q) => ({ d: Math.min(q.x - 10, 18 - q.x, q.z - 10, 14 - q.z), band: q.band }));
    for (const a of by) for (const b of by) if (a.d < b.d - 0.3) expect(a.band).toBeLessThanOrEqual(b.band);
  });
  it('stands on the grass, no higher than a knee, and is not dear', () => {
    const k = new Kit();
    flowerBed(k, ring, 1, 0.14);
    let [lo, hi, tris] = [Infinity, -Infinity, 0];
    for (const m of k.pack(false)) {
      tris += m.position.length / 9;
      for (let i = 1; i < m.position.length; i += 3) [lo, hi] = [Math.min(lo, m.position[i]!), Math.max(hi, m.position[i]!)];
    }
    // (A leaf low on the hedge may hang into the grass.)
    expect(Math.abs(lo - 0.14)).toBeLessThan(0.09);
    expect(hi).toBeLessThan(0.14 + 0.75);
    expect(hi).toBeGreaterThan(0.14 + 0.35);
    expect(tris).toBeLessThan(20000);
  });
  // Step 257: the hedge was a smooth green kerb with specks on it, and the flowers were folded paper.
  it('has a hedge of sprigs all over, as the trees have, and round petals', () => {
    const k = new Kit();
    flowerBed(k, ring, 1, 0.14);
    const crown = k.pack(false).filter((p) => p.name === 'crown');
    const sprigs = crown.reduce((n, p) => n + p.uv.filter((v, i) => i % 2 === 0 && v < -0.5).length / 6, 0);
    // About as much leaf as there is hedge to cover, over the top and down both sides.
    const long = 2 * (8 + 4) - 4 * GFX.beds.hedge.wide;
    expect(sprigs).toBeGreaterThan(long * 150);
    const one = new Kit();
    leafBlades(one, [{ at: [0, 0, 0], out: [0, 1, 0], along: [0, 0, 1], size: 1, tone: 1 }], () => 1, 0xffffff, 'leaf', true);
    const p = one.pack(false)[0]!.position;
    let [wide, at] = [0, 0];
    for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]!) > wide) [wide, at] = [Math.abs(p[i]!), p[i + 2]!];
    expect(at).toBeGreaterThan(0.6);
    expect(wide).toBeGreaterThan(0.38);
  });
  const NAV = `public/${STAGE.mapDir}/nav.json`;
  it.skipIf(!existsSync(NAV))('and the map has them: two in Soho Square, three in Golden Square', () => {
    const { beds } = JSON.parse(readFileSync(NAV, 'utf8')) as NavData;
    const about = (x: number, z: number): number => beds!.filter((b) => Math.hypot(b[0]![0] - x, b[0]![1] - z) < 40).length;
    expect([about(215, -130), about(-134, 262)]).toEqual([2, 3]);
  });
});
