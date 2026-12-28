import { expect, it } from 'vitest';
import { lookOf } from '../src/slice/dining';
import { grocerOf } from '../src/slice/grocer';
import { cornerShop } from '../src/slice/trades';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 432: some 350 corner shops had the same crates of fruit.
const names = ['MILK, FOUR POUNDS', 'LATE & LATER', 'OXLEY MARKET'];
it('go by their names', () => {
  expect(names.map((n) => grocerOf(lookOf(`sg:${n}`)))).toEqual(['milk', 'late', undefined]);
});
it('and keep to the room', () => {
  for (const n of names) {
    const look = lookOf(`sg:${n}`);
    for (const q of sizes) expect(misplaced(cornerShop, { ...q, look }).slice(0, 2), n).toEqual([]);
    const { parts, tris } = made(cornerShop, { ...room(8, 4.2), look });
    expect(tris, n).toBeLessThan(17000);
    if (n === 'LATE & LATER') expect(parts.some((p) => p.m === 'turn')).toBe(true);
  }
});
// Step 566: its crisps and tins were blocks of one colour with a blank label, and so was what stood by the till.
it('Late & Later says on its crisps and tins what they are', () => {
  const { parts } = made(cornerShop, { ...room(14, 4.2), look: lookOf('sg:LATE & LATER') });
  const inWindow = parts.filter((p) => p.m === 'prints' && p.b.min.z > -0.85 && p.b.min.y > 0.5);
  // Twelve bags in a stand; fifteen tins, each of four pieces.
  expect(inWindow.length).toBeGreaterThan(70);
  const blank = parts.filter((p) => p.m === 'shop' && p.b.min.z > -0.52 && p.b.max.z < -0.4 && p.b.max.x - p.b.min.x < 0.095 && p.b.max.x - p.b.min.x > 0.045 && p.b.max.y - p.b.min.y < 0.075 && p.b.max.y - p.b.min.y > 0.055 && p.b.max.z - p.b.min.z < 0.01);
  expect(blank).toEqual([]);
});
