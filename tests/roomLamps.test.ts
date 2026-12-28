import { expect, it } from 'vitest';
import * as THREE from 'three';
import { shopType } from '../src/map/shops';
import { lookOf } from '../src/slice/dining';
import { ceilingOf, lampOf, LAMPS } from '../src/slice/roomLamps';
import type { ShopSpec } from '../src/slice/shops';
import { made, room, sizes } from './lib/rooms';

// GFX-MAP, step 666: twelve hundred restaurants, pubs, bars and chicken shops had one and the same black cone of seven sides.
const hang = (goods: ShopSpec['goods'], look: number, open: readonly [boolean, boolean] = [false, false]) => (k: Parameters<typeof ceilingOf>[0], q: ReturnType<typeof room>): void => void ceilingOf(k, goods, look, { ...q, open }, 0xd8c4a0, () => 1);
const MINE = [['restaurant', 'restaurant'], ['pub', 'pub'], ['bar', 'bar'], ['chicken', 'fryer']] as const;
const cases = MINE.flatMap(([type, goods]) => shopType(type).names.map((n) => [goods, lookOf(`sg:${n}`), n] as const));
it('hangs every kind somewhere, and leaves other trades alone', () => {
  expect(new Set(cases.map(([g, l]) => lampOf(g, l))).size).toBe(LAMPS.length);
  expect(made(hang('books', 3), room(6, 4)).parts.length).toBe(0);
});
it('is all of it in the room and over the heads of those in it, for few triangles', () => {
  for (const [goods, look, name] of cases) {
    for (const q of sizes) for (const { b } of made(hang(goods, look), q).parts) {
      expect(b.min.y, name).toBeGreaterThan(2.3);
      expect(b.max.y, name).toBeLessThanOrEqual(3.1001);
      expect(b.min.x, name).toBeGreaterThanOrEqual(q.x0 - 0.001);
      expect(b.max.x, name).toBeLessThanOrEqual(q.x1 + 0.001);
      expect(b.min.z, name).toBeGreaterThanOrEqual(-q.depth - 0.001);
      expect(b.max.z, name).toBeLessThan(0);
    }
    expect(made(hang(goods, look), room(8, 4.2)).tris, name).toBeLessThan(3500);
  }
});
it('has a light under every one of them', () => {
  for (const [goods, look, name] of cases) {
    const bulbs = made(hang(goods, look), room(8, 4.2)).parts.filter((p) => p.m === 'bulb');
    if (lampOf(goods, look) === 'drum') continue;
    expect(new Set(bulbs.map((p) => p.b.getCenter(new THREE.Vector3()).x.toFixed(0))).size, name).toBeGreaterThanOrEqual(2);
  }
});
it('puts no cornice where there is no wall', () => {
  const ends = (open: readonly [boolean, boolean]): number => made(hang('restaurant', 3, open), room(6, 4)).tris;
  expect(ends([true, false])).toBeLessThan(ends([false, false]));
});
