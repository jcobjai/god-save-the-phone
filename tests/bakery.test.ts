import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { BAKERIES, bakery, bakeryOf } from '../src/slice/bakery';
import { lookOf } from '../src/slice/dining';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 429: some 330 bakeries had the same row of cakes.
it('each have a window of their own', () => {
  expect(new Set(shopType('bakery').names.map((n) => bakeryOf(lookOf(`sg:${n}`)))).size).toBe(BAKERIES.length);
});
it('keep to the room', () => {
  for (const [i, { name }] of BAKERIES.entries()) {
    const look = i << 5;
    expect(bakeryOf(look)).toBe(i);
    for (const q of sizes) expect(misplaced(bakery, { ...q, look }).slice(0, 2), name).toEqual([]);
    const { tris, k } = made(bakery, { ...room(8, 4.2), look });
    expect(k.people.length, name).toBeGreaterThan(1);
    expect(tris, name).toBeLessThan(15000);
  }
});
// Step 578: at Flour Power (Soho -15, -40), 1.53 m deep, the wall behind the window was bare.
it('a shallow one has its shelves too', () => {
  for (const [i, { name }] of BAKERIES.entries()) {
    const { parts } = made(bakery, { ...room(6, 1.5), look: i << 5 });
    expect(parts.filter(({ b }) => b.max.z < -1.1 && b.min.y > 1).length, name).toBeGreaterThan(20);
  }
});
