import { describe, expect, it } from 'vitest';
import { MeshBuilder } from '../scripts/lib/glb';
import { emitFarBlocks, farHouses } from '../scripts/lib/farTown';
import { CITY_DETAIL } from '../src/config';

// GFX-MAP, step 243: past the barriers stood cubes, all of one height and one brick, square to each other.
const EXT = { minE: -600, maxE: 600, minN: -450, maxN: 450 };
describe('the town past the barriers', () => {
  it('has a row of houses to a block near the edge: of different heights, with roofs and stacks', () => {
    const many = Array.from({ length: 60 }, (_, i) => farHouses(i * 1009 + 7, true));
    for (const h of many) {
      expect(h).toHaveLength(6);
      const y = h.map((q) => q.h);
      expect(Math.max(...y) - Math.min(...y)).toBeGreaterThan(1);
      expect(Math.min(...y)).toBeGreaterThan(8);
      expect(Math.max(...y)).toBeLessThan(CITY_DETAIL.farBlocks.height.max * 1.3);
    }
    const all = many.flat();
    expect(new Set(all.map((q) => q.family)).size).toBeGreaterThan(3);
    for (const share of [all.filter((q) => q.ridge > 0).length / all.length, all.filter((q) => q.stack).length / all.length]) {
      expect(share).toBeGreaterThan(0.2);
      expect(share).toBeLessThan(0.8);
    }
  });
  it('is two to a block further off, where the haze has them', () => {
    expect(farHouses(4, false)).toHaveLength(2);
    expect(farHouses(4, false).some((q) => q.stack || q.ridge)).toBe(false);
  });
  it('stays off the map itself, and costs little', () => {
    const b = new MeshBuilder('far');
    const at: (readonly [number, number])[] = [];
    const n = emitFarBlocks(EXT, (p) => (at.push(p), b));
    expect(n).toBeGreaterThan(500);
    for (const [e, k] of at) expect(e < EXT.minE || e > EXT.maxE || k < EXT.minN || k > EXT.maxN).toBe(true);
    expect(b.triangleCount).toBeLessThan(40_000);
  });
});
