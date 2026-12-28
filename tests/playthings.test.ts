import { expect, it } from 'vitest';
import { SCENES, toyShop } from '../src/slice/playthings';
import { made, misplaced, room, sizes } from './lib/rooms';

it('stays inside its room and out of its door, whatever its size and name (GFX-MAP, step 419)', () => {
  for (const q of sizes) for (let look = 0; look < SCENES.length; look++) expect(misplaced(toyShop, { ...q, look }).slice(0, 2)).toEqual([]);
});
it('has two different scenes in a window of ordinary width, somebody behind the counter, and is not dear', () => {
  for (let look = 0; look < SCENES.length; look++) {
    const { k, tris } = made(toyShop, room(7.5, 4.2, 0.5, look));
    expect(k.people.length).toBeGreaterThan(0);
    expect(tris).toBeLessThan(13500);
  }
  const sizesOf = SCENES.map((_, look) => made(toyShop, room(4.4, 4.2, 0, look)).tris);
  expect(new Set(sizesOf).size).toBe(SCENES.length);
});
