import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { sash } from '../src/slice/facade';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 383: a room behind a window on the ground floor had no floor: one looked down at the street's paving.
const style = { dress: 'flat', panes: [3, 2], frame: 0xffffff, stone: 'portland', stoneColor: 0xffffff } as never;
const flats = (y: number, seed: number): { y: number; x0: number; x1: number; z0: number; z1: number }[] => {
  const k = new Kit();
  sash(k, { x: 0, y, w: 1.1, h: 2 }, style, new Rng(seed));
  const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
  return ['room', 'roomLit'].flatMap((n) => parts.get(n) ?? []).map((g) => (g.computeBoundingBox(), g.boundingBox!)).filter((b) => b.max.y - b.min.y < 0.005 && b.max.y < y + 0.01)
    .map((b) => ({ y: b.max.y, x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z }));
};
describe('a room on the ground floor', () => {
  it('has a floor of its own, from wall to wall and from the glass to the back, over the pavement', () => {
    for (let s = 1; s < 40; s++) {
      const l = flats(0.85, s);
      expect(l.length, `${s}`).toBeGreaterThan(0);
      expect(Math.min(...l.map((b) => b.x0))).toBeCloseTo(0, 2);
      expect(Math.max(...l.map((b) => b.x1))).toBeCloseTo(1.1, 2);
      expect(Math.max(...l.map((b) => b.z1))).toBeGreaterThan(-0.25);
      expect(Math.min(...l.map((b) => b.z0))).toBeLessThan(-1.5);
      for (const b of l) expect(b.y).toBeGreaterThan(0.2);
    }
  });
  it('costs nothing upstairs, where no floor is seen', () => {
    for (let s = 1; s < 40; s++) expect(flats(5, s).length).toBe(0);
  });
});
