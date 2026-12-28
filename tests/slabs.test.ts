import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { SLABS, slabAt } from '../src/render/slabs';

// GFX-MAP, step 143: the paving was one picture 3.6 m wide, over and over.
const M = GFX.slabs.metres;
describe('every slab is its own', () => {
  it('the picture is laid in full rows of slabs of a mason\'s sizes', () => {
    for (const row of SLABS) {
      expect(row.reduce((s, q) => s + q.w, 0)).toBeCloseTo(1, 6);
      for (const [i, q] of row.entries()) {
        expect(q.w * M).toBeGreaterThan(0.45);
        expect(q.w * M).toBeLessThan(1.7);
        expect(q.x).toBeCloseTo((row[i - 1] ? row[i - 1]!.x + row[i - 1]!.w : row[0]!.x), 6);
      }
    }
  });
  it('known from anywhere on it, across the seam of the picture too, and unlike the one after and its own copy', () => {
    for (let k = 0; k < 400; k++) {
      const [x, z] = [k * 0.731 - 90, k * 0.417 + 13];
      const q = slabAt(x, z);
      expect(q.a).toBeGreaterThanOrEqual(0);
      expect(q.a).toBeLessThanOrEqual(q.w);
      const same = slabAt(x - q.a + 0.02, z);
      expect(same.id).toBe(q.id);
      expect(slabAt(x - q.a + q.w - 0.02, z).id).toBe(q.id);
      expect(slabAt(x - q.a + q.w + 0.02, z).id).not.toBe(q.id);
      expect(slabAt(x + M, z).id).not.toBe(q.id);
      expect(slabAt(x, z + M).id).not.toBe(q.id);
    }
  });
});
