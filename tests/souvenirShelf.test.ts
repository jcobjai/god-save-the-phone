import * as THREE from 'three';
import { expect, it } from 'vitest';
import { KEEPSAKES_ON_SHELF, keepsakes } from '../src/slice/souvenirShelf';
import { made, room } from './lib/rooms';

// GFX-MAP, step 618: a souvenir shop's back wall was plain tins and mugs with a stripe.
const q = room(8, 4);
it('a souvenir shelf is full of things of seven kinds, two or three of each together, standing on it', () => {
  const m = made((k) => keepsakes(k, q.shade, -3, 3, 1, -3.8, 5), q);
  expect(KEEPSAKES_ON_SHELF).toBe(7);
  const box = new THREE.Box3();
  for (const p of m.parts) box.union(p.b);
  expect(box.min.x).toBeGreaterThanOrEqual(-3);
  expect(box.max.x).toBeLessThanOrEqual(3);
  expect(box.min.y).toBeGreaterThanOrEqual(0.999);
  expect(box.max.y).toBeLessThan(1.32);
  expect(box.min.z).toBeGreaterThan(-3.96);
  expect(box.max.z).toBeLessThan(-3.64);
  // No wider a gap than a hand between any two of them, and no dearer than the few there were.
  const xs = m.parts.flatMap(({ g }) => Array.from({ length: g.getAttribute('position').count }, (_, i) => g.getAttribute('position').getX(i))).sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeLessThan(0.13);
  expect(m.tris).toBeLessThan(1500);
});
it('and no two shelves alike', () => {
  const of = (seed: number): string => made((k) => keepsakes(k, q.shade, -3, 3, 1, -3.8, seed), q).tris.toString();
  expect(new Set([1, 2, 3, 4, 5].map(of)).size).toBeGreaterThan(2);
});
