import { expect, it } from 'vitest';
import * as THREE from 'three';
import { fryers, fryHouse, poster, POSTERS } from '../src/slice/fryHouse';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 670: a chicken shop hung a moonlit tree and an empty theatre on bare walls; its fryers were boxes under three grey boxes.
const span = (l: { b: THREE.Box3 }[]): THREE.Box3 => l.reduce((u, p) => u.union(p.b), new THREE.Box3());
it('has four posters, each inside its frame', () => {
  const seen = new Set<string>();
  for (let n = 0; n < POSTERS; n++) {
    const { parts, tris } = made((k) => poster(k, n, 0.64, 0.85), room(4, 3));
    const b = span(parts);
    expect(b.max.x).toBeLessThanOrEqual(0.3201);
    expect(b.max.y).toBeLessThanOrEqual(0.4251);
    expect(b.min.z).toBeGreaterThanOrEqual(-1e-6);
    expect(b.max.z).toBeLessThan(0.05);
    expect(tris).toBeLessThan(260);
    seen.add(`${tris}`);
  }
  expect(seen.size).toBe(POSTERS);
});
it('keeps its walls in the room, and out of the end that is open', () => {
  const walls = (k: Parameters<typeof fryHouse>[0], q: ReturnType<typeof room>): void => fryHouse(k, q.shade, { ...q, open: [false, false] }, 0xd9c48a);
  for (const q of sizes) expect(misplaced(walls, q).filter((s) => s.startsWith('through')).slice(0, 2)).toEqual([]);
  expect(made((k, q) => fryHouse(k, q.shade, { ...q, open: [true, false] }, 0xd9c48a), room(6, 4)).parts.some((p) => p.b.max.x < 1)).toBe(false);
});
it('fryers stand in a row against the wall, their baskets over the oil and under the hood', () => {
  for (const n of [2, 3]) {
    const { parts, tris } = made((k, q) => fryers(k, q.shade, 3, -4, n), room(6, 4));
    const b = span(parts);
    expect(b.max.x - b.min.x).toBeGreaterThan(n * 0.7);
    expect(b.max.x - b.min.x).toBeLessThan(n * 0.72 + 0.1);
    expect(b.min.z).toBeGreaterThanOrEqual(-4);
    expect(b.max.z).toBeLessThan(-4 + 0.75);
    expect(b.max.y).toBeLessThan(2.1);
    expect(tris).toBeLessThan(420 * n);
  }
});
