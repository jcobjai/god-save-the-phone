import * as THREE from 'three';
import { expect, it } from 'vitest';
import { VITRINES, plinth, vitrine } from '../src/slice/vitrine';
import { made, room, sizes } from './lib/rooms';

// GFX-MAP, step 643: the counters of some 530 department stores were a white box as long as the window.
const q = room(8, 4.2);
const one = () => made((k) => vitrine(k, () => 1, 1, 7, -1.75, 9), q);
it('a counter keeps to its own ground and is no heavier than what it shows', () => {
  const { parts, tris } = one();
  const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
  expect(b.min.x).toBeGreaterThanOrEqual(1 - 1e-6);
  expect(b.max.x).toBeLessThanOrEqual(7 + 1e-6);
  expect(b.min.z).toBeGreaterThanOrEqual(-2.001);
  expect(b.max.z).toBeLessThan(-1.48);
  expect(b.max.y).toBeCloseTo(0.79, 2);
  expect(tris).toBeLessThan(2600);
});
it('has a hollow with things in it, not the same in two bays side by side', () => {
  const { parts } = one();
  // Something stands behind the front's plane and before the back of the case.
  const within = parts.filter(({ b }) => b.min.y > 0.35 && b.max.y < 0.76 && b.max.z < -1.52 && b.min.z > -1.78);
  expect(within.length).toBeGreaterThan(4);
  const tall = new Set(within.map(({ g }) => g.getAttribute('position').count));
  expect(tall.size).toBeGreaterThan(2);
  expect(VITRINES).toBeGreaterThanOrEqual(5);
});
it('a counter too narrow for a case is only panelled, none at all is nothing', () => {
  expect(made((k) => vitrine(k, () => 1, 2, 2.1, -1.75, 9), q).tris).toBeLessThan(80);
  expect(made((k) => vitrine(k, () => 1, 2, 1.4, -1.75, 9), q).tris).toBe(0);
  for (const r of sizes) expect(made((k) => vitrine(k, r.shade!, r.x0 + 0.6, r.x1 - 0.6, -1.75, r.look), r).tris).toBeLessThan(5000);
});
it('a plinth has a foot and panels', () => {
  const { parts, tris } = made((k) => plinth(k, () => 1, 2, -0.45, 0.5, 0.42, 0.78, 0xf4ede0), q);
  expect(tris).toBeLessThan(80);
  const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
  expect(b.max.y).toBeCloseTo(0.78, 3);
  expect(b.max.x - b.min.x).toBeLessThan(0.53);
});
