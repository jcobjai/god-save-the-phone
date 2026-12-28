import * as THREE from 'three';
import { expect, it } from 'vitest';
import { COUNTER, cornerCounter, squeezy } from '../src/slice/cornerCounter';
import { made, room } from './lib/rooms';

// GFX-MAP, step 697: a corner shop's counter was a green box with a black board propped on it.
const at = (n: number) => made((k, q) => cornerCounter(k, q.shade, 2, -2, n), room(6, 4));
it('keeps to its place, with room for whoever serves and whoever waits', () => {
  for (const n of [0, 4, 9, 60]) {
    const { parts, tris } = at(n);
    expect(tris).toBeLessThan(1500);
    const all = parts.reduce((b, p) => b.union(p.b), new THREE.Box3());
    expect(all.min.x).toBeGreaterThan(2 - COUNTER.w / 2 - 0.05);
    expect(all.max.x).toBeLessThan(2 + COUNTER.w / 2 + 0.05);
    expect(all.max.z).toBeLessThan(-2 + COUNTER.d / 2 + 0.31);
    expect(all.min.z).toBeGreaterThan(-2 - COUNTER.d / 2 - 0.05);
    expect(all.max.y).toBeLessThan(1.45);
  }
});
it('is not stocked twice the same', () => {
  expect(new Set([0, 4, 9, 60, 12].map((n) => at(n).tris)).size).toBeGreaterThan(2);
});
it('has bottles that stand on their shelf, for less than they were', () => {
  const { parts, tris } = made((k) => squeezy(k, 1, 0.5, -3, 0xc8322c, 0.2, 3), room(6, 4));
  expect(tris).toBeLessThan(32);
  const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
  expect(b.min.y).toBeCloseTo(0.5, 3);
  expect(b.max.y).toBeCloseTo(0.7, 3);
});
