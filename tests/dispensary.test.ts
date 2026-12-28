import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { chemist } from '../src/slice/cabinets';
import { lookOf } from '../src/slice/dining';
import { dispensaryOf } from '../src/slice/dispensary';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 434: three chemists were one chemist.
const names = shopType('chemist').names;
it('one has great jars, one a pill, one mostly shampoo', () => {
  expect(new Set(names.map((n) => dispensaryOf(lookOf(`sg:${n}`)))).size).toBe(3);
});
it('kept inside the room and cheap enough', () => {
  for (const n of names) {
    const look = lookOf(`sg:${n}`);
    for (const q of sizes) expect(misplaced(chemist, { ...q, look }).slice(0, 2), n).toEqual([]);
    expect(made(chemist, { ...room(8, 4.2), look }).tris, n).toBeLessThan(17500);
  }
});
