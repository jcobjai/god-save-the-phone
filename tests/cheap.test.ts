import * as THREE from 'three';
import { expect, it } from 'vitest';
import { beachBall, bargainCounter, pail } from '../src/slice/cheap';
import type { ShopSpec } from '../src/slice/shops';
import { sideShelves } from '../src/slice/sideShelves';
import { made, room } from './lib/rooms';

// GFX-MAP, step 645: what a value shop sells was one-coloured lumps, its counter a blue box, its side shelves planks.
const q = room(6, 4);
const tones = (g: THREE.BufferGeometry): Set<string> => {
  const c = g.getAttribute('color');
  return new Set(Array.from({ length: c.count }, (_, i) => [c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(2)).join()));
};
it('a ball is striped and round, and no dearer than a plain one', () => {
  const { parts, tris } = made((k) => beachBall(k, 2, 1, -1, 0.1, 0xd8322a), q);
  expect(tris).toBeLessThan(110);
  expect(parts.reduce((n, p) => n + tones(p.g).size, 0)).toBeGreaterThan(8);
  const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
  expect(b.max.y - b.min.y).toBeCloseTo(0.2, 2);
});
it('pails sit one in another, each with a rim and the top one open', () => {
  const { parts, tris } = made((k) => pail(k, 2, 1, -1, 0.12, 0.17, [0xd8322a, 0x2f7fd0, 0xf2c22a], 0.09), q);
  expect(tris).toBeLessThan(330);
  const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
  expect(b.min.y).toBeGreaterThanOrEqual(1 - 1e-6);
  expect(b.max.y).toBeGreaterThan(1.34);
});
it('the counter has something hung on its front', () => {
  const { parts, tris } = made((k) => bargainCounter(k, () => 1, 2, -2, 1.5, 0x2f7fd0, 3), q);
  expect(parts.some((p) => p.m === 'prints')).toBe(true);
  expect(tris).toBeLessThan(260);
});
it('the shelves along its side walls say what is on them', () => {
  const s: ShopSpec = { id: 'x', paint: 0x224433, accent: 0xe0c070, sign: 'sgX', goods: 'piles', door: 0.5, lights: 3, riser: 0.5, depth: 4 };
  const { parts } = made((k) => sideShelves(k, { x0: 0, x1: 6, depth: 4, open: [false, false] }, s, 77, () => 1), q);
  expect(parts.filter((p) => p.m === 'prints').length).toBeGreaterThan(20);
});
