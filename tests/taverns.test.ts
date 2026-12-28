import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { lookOf } from '../src/slice/dining';
import { tavern, tavernOf } from '../src/slice/taverns';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 433: some 430 pubs were one pub. Each now has over the window what it is called after.
const names = shopType('pub').names;
it('each has its own', () => {
  expect(new Set(names.map((n) => tavernOf(lookOf(`sg:${n}`))!.hang)).size).toBe(names.length);
  expect(tavernOf(77)).toBeUndefined();
});
it('hung inside the room, and over the heads', () => {
  for (const n of names) {
    const look = lookOf(`sg:${n}`);
    for (const q of sizes) expect(misplaced(tavern, { ...q, look }).slice(0, 2), n).toEqual([]);
    const { parts, tris } = made(tavern, { ...room(8, 4.2), look });
    expect(parts.length, n).toBeGreaterThan(3);
    expect(tris, n).toBeLessThan(5000);
    for (const p of parts) expect(p.b.min.y, n).toBeGreaterThan(1.7);
  }
});
