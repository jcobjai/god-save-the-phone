import * as THREE from 'three';
import { expect, it } from 'vitest';
import { caddy, coldWall, crisps } from '../src/slice/coldWall';
import { made, room, sizes } from './lib/rooms';

// GFX-MAP, step 709: a lunch shop's cabinet was white on white, and its counter a plain block.
const box = (parts: { b: THREE.Box3 }[]): THREE.Box3 => parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
it('has an edge and tickets to every shelf, inside its cabinet, whatever the room', () => {
  for (const q of sizes) {
    const { parts, tris } = made(coldWall, q);
    const b = box(parts);
    expect(b.min.x).toBeGreaterThan(q.x0 + 0.15);
    expect(b.max.x).toBeLessThan(q.x1 - 0.15);
    expect(b.min.z).toBeGreaterThan(-q.depth + 0.07);
    expect(b.max.z).toBeLessThan(-q.depth + 0.83);
    expect(parts.filter((p) => p.m === 'bulb').length).toBe(4);
    expect(tris).toBeLessThan(170 * (q.x1 - q.x0) + 120);
  }
});
it('has a rack of crisps that stands on the floor, and forks on the counter', () => {
  const rack = made((k) => crisps(k, 0, 0, 0.62, 3), room(6, 4));
  const b = box(rack.parts);
  expect(b.min.y).toBeGreaterThanOrEqual(0);
  expect(b.max.y).toBeLessThan(0.98);
  expect(b.max.z).toBeLessThan(0.24);
  expect(b.min.z).toBeGreaterThanOrEqual(0);
  expect(rack.tris).toBeLessThan(330);
  const forks = box(made((k) => caddy(k, 0, 1, 0), room(6, 4)).parts);
  expect(forks.min.y).toBeGreaterThan(0.999);
  expect(forks.max.x - forks.min.x).toBeLessThan(0.24);
});
