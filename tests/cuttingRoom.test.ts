import * as THREE from 'three';
import { expect, it } from 'vitest';
import { CLOTHS, clothWall, cuttingTable } from '../src/slice/cuttingRoom';
import { made, room } from './lib/rooms';

// GFX-MAP, step 657: a tailor's was a dark wall with small dark things on it, and a table on four pegs.
const q = room(8, 4.2);
const lit = () => 1;
const bounds = (parts: ReturnType<typeof made>['parts']) => parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
it('the shelves stand in a wall of wood, between its ends, under the ceiling', () => {
  const { parts, tris } = made((k) => clothWall(k, lit, 0.4, 7.6, -4.2), q);
  const b = bounds(parts);
  expect(b.min.x).toBeGreaterThan(0.25);
  expect(b.max.x).toBeLessThan(7.75);
  expect(b.min.z).toBeGreaterThanOrEqual(-4.2);
  expect(b.max.z).toBeLessThan(-3.6);
  expect(b.max.y).toBeLessThan(2.95);
  expect(tris).toBeLessThan(260);
});
it('the table is panelled, with cloth over its edge that does not reach the floor', () => {
  const { parts, tris } = made((k) => cuttingTable(k, lit, 4, -2.35, 2.2, CLOTHS[1], 5), q);
  const b = bounds(parts);
  expect(b.max.x - b.min.x).toBeLessThan(2.45);
  expect(b.max.y).toBeLessThan(1.2);
  expect(b.max.z).toBeLessThan(-1.75);
  expect(tris).toBeLessThan(620);
  expect(made((k) => cuttingTable(k, lit, 4, -2.35, 0.4, CLOTHS[1], 5), q).tris).toBe(0);
});
