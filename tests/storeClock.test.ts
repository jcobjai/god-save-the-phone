import * as THREE from 'three';
import { expect, it } from 'vitest';
import { GFX } from '../src/config';
import type { Building } from '../src/slice/front';
import { clockAt, storeClock } from '../src/slice/storeClock';
import { made, room } from './lib/rooms';

// GFX-MAP, step 646: a street of department stores had nothing on it to tell one end from the other.
const store = (i: number, more: Partial<Building> = {}): Building => ({
  a: [i * 6, 0], b: [i * 6 + 5.6, 0], h: 19, wall: 'portland', wallColor: 0xffffff, bays: 3, storeys: 4, winW: 1.1,
  win: { dress: 'key', panes: [2, 2], frame: 0, stone: 'portland', stoneColor: 0 }, trim: 'portland', trimColor: 0, top: 'bracket',
  shop: { id: 't_department', paint: 0, accent: 0, sign: 'sgX', goods: 'counters', door: 0.5, lights: 3, riser: 0.4 }, ...more,
});
const one = (n: number) => made((k) => storeClock(k, 2, 5, n), room(8, 4));
it('one store in some has one, between two windows, and no other shop', () => {
  const at = Array.from({ length: 200 }, (_, i) => clockAt(5.6, store(i)));
  const some = at.filter((x) => x !== undefined);
  expect(some.length).toBeGreaterThan(20);
  const which = at.flatMap((x, i) => (x === undefined ? [] : [i * 6]));
  which.slice(1).forEach((x, i) => expect(x - which[i]!).toBeGreaterThan(GFX.storeClock.every - 7));
  const [bay, m] = [(5.6 - 0.7) / 3, 0.35];
  for (const x of some) for (let i = 0; i < 3; i++) expect(Math.abs(x! - (m + bay * (i + 0.5)))).toBeGreaterThan(0.55);
  for (let i = 0; i < 200; i++) {
    expect(clockAt(5.6, store(i, { shop: { ...store(i).shop, goods: 'rails' } }))).toBeUndefined();
    expect(clockAt(5.6, store(i, { h: 8 }))).toBeUndefined();
  }
});
it('hangs from the wall, over heads and inside the kerb, and is not dear', () => {
  const { parts, tris } = one(3);
  const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
  expect(b.min.z).toBeGreaterThanOrEqual(-0.01);
  expect(b.max.z).toBeLessThan(1.7);
  expect(b.min.y).toBeGreaterThan(4.4);
  expect(tris).toBeLessThan(2000);
});
it('no two say the same', () => {
  const hands = (n: number): string => one(n).parts.filter((p) => p.m === 'shop').map(({ b }) => b.min.toArray().concat(b.max.toArray()).map((v) => v.toFixed(2)).join()).join(' ');
  expect(new Set([1, 2, 3, 4, 5].map(hands)).size).toBe(5);
});
