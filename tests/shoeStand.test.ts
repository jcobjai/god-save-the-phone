import * as THREE from 'three';
import { expect, it } from 'vitest';
import { STANDS, shoeStand } from '../src/slice/shoeStand';
import { made, room } from './lib/rooms';

// GFX-MAP, step 659: every pair in every shoe shop stood on a drum, red, yellow or blue.
const q = room(8, 4.2);
it('a stand is as high as asked, of three kinds, no wider than its place, and is not dear', () => {
  const kinds = new Set<number>();
  for (let look = 0; look < STANDS.length * 3; look++)
    for (const h of [0.35, 0.48, 0.62]) {
      const { parts, tris } = made((k) => shoeStand(k, 3, -0.42, h, look, 1), q);
      const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
      expect(b.max.y).toBeCloseTo(h, 3);
      expect(b.min.y).toBeCloseTo(0, 3);
      expect(b.max.x - b.min.x).toBeLessThan(0.54);
      expect(tris).toBeLessThan(190);
      if (h === 0.48) kinds.add(tris);
    }
  expect(kinds.size).toBe(3);
});
