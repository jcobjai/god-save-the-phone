import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { pillarsOf } from '../src/map/pillars';
import type { Underside } from '../src/map/undersides';
import { Kit } from '../src/slice/kit';
import { pillar } from '../src/slice/soffit';
import { streetSolids } from '../src/sim/streetSolids';
import type { NavData } from '../src/map/types';

// GFX-MAP, step 538: four storeys of brick stood out over 550 m² of pavement by Upper St Martin's Lane on nothing at all.
type XZ = readonly [number, number];
const slab = (w: number, d: number, y = 4.4): Underside => ({
  y,
  tris: [[[0, 0], [w, 0], [w, d]], [[0, 0], [w, d], [0, d]]],
  edges: [[[0, 0], [w, 0]], [[w, 0], [w, d]], [[w, d], [0, d]], [[0, d], [0, 0]]],
  way: [1, 0],
  lamps: [],
});
const free = (): boolean => true;
describe('pillars under storeys that stand out (step 538)', () => {
  it('stand in rows under a broad one, none far from the next, all under it', () => {
    const at = pillarsOf(slab(30, 18), () => false, free);
    expect(at.length).toBeGreaterThanOrEqual(8);
    for (const [x, z] of at) expect(x > 0.4 && x < 29.6 && z > 0.4 && z < 17.6, `${x},${z}`).toBe(true);
    for (const p of at) {
      const d = Math.min(...at.filter((q) => q !== p).map((q) => Math.hypot(q[0] - p[0], q[1] - p[1])));
      expect(d).toBeLessThan(GFX.pillars.most + 1.5);
      expect(d).toBeGreaterThan(3);
    }
  });
  it('none under a narrow one, nor one far up, nor by a wall that carries it', () => {
    expect(pillarsOf(slab(20, 2.5), () => false, free)).toEqual([]);
    expect(pillarsOf(slab(30, 18, 12), () => false, free)).toEqual([]);
    const house = (_: number, z: number): boolean => z < 0;
    for (const [, z] of pillarsOf(slab(30, 18), house, free)) expect(z).toBeGreaterThan(GFX.pillars.wall);
  });
  it('none where somebody walks or drives', () => {
    const lane = (x: number, z: number): boolean => Math.abs(z - 9) > 3 && x > 0;
    const at = pillarsOf(slab(30, 18), () => false, lane);
    expect(at.length).toBeGreaterThan(3);
    for (const [x, z] of at) expect(lane(x, z)).toBe(true);
  });
  it('are as solid as they look, and reach from the ground to the beams', () => {
    const pillars: XZ[] = [[3, 4]];
    const nav = { props: [], venues: [], spawns: [], pillars: pillars.map(([x, z]) => ({ x, z, y: 4.4 })) } as unknown as NavData;
    expect(streetSolids(nav).filter((s) => s.x === 3 && s.z === 4 && s.radius === GFX.pillars.radius)).toHaveLength(1);
    const k = new Kit();
    k.lean = true;
    pillar(k, 0, 0, 4.4);
    const y = k.pack(false).flatMap((p) => [...p.position].filter((_, i) => i % 3 === 1));
    expect(Math.min(...y)).toBeLessThan(0.02);
    expect(Math.max(...y)).toBeGreaterThan(4.4 - GFX.soffit.drop - GFX.soffit.beam - 0.05);
    expect(Math.max(...y)).toBeLessThan(4.4);
  });
});
