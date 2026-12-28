import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { lookOf } from '../src/slice/dining';
import { houseOf } from '../src/slice/outfitters';
import { clothesShop } from '../src/slice/trades';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 430: some 390 clothes shops had the same clothes; what they sell now follows from what they are called.
const STOCK = [0x8a3a2f, 0x2f4a66];
const names = shopType('clothes').names;
it('each has a line of its own', () => {
  expect(new Set(names.map((n) => houseOf(lookOf(`sg:${n}`)))).size).toBe(names.length);
  expect(houseOf(12345)).toBeUndefined();
});
it('The Same Jumper sells one jumper, Blok only black', () => {
  expect(houseOf(lookOf('sg:THE SAME JUMPER'))!.range).toHaveLength(1);
  expect(houseOf(lookOf('sg:BLOK'))!.range.every((c) => (c & 255) < 0x30)).toBe(true);
});
it('and all keep to the room', () => {
  for (const n of names) {
    const look = lookOf(`sg:${n}`);
    const build = (k: Parameters<typeof clothesShop>[0], q: Parameters<typeof clothesShop>[1]): void => clothesShop(k, q, STOCK);
    for (const q of sizes) expect(misplaced(build, { ...q, look }).slice(0, 2), n).toEqual([]);
    expect(made(build, { ...room(8, 4.2), look }).tris, n).toBeLessThan(16500);
  }
});
