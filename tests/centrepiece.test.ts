import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { Rng } from '../src/core/rng';
import { CENTRES, centreOf, hungOf, placeOf } from '../src/slice/centrepiece';
import { dining, lookOf } from '../src/slice/dining';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 425: every restaurant, the commonest shop on both maps, had the same looking-glass in the middle of its back wall.
const names = shopType('restaurant').names.map((n) => lookOf(`sg:${n}`));
it('differ in what is on the wall, and in what hangs over the tables', () => {
  expect(new Set(names.map(centreOf)).size).toBe(CENTRES.length);
  // In the middle of the wider window, not behind the door.
  for (const door of [0.2, 0.5, 0.8]) for (const n of [3, 5, 6]) { const i = placeOf(0, 9, 9 * door - 0.5, 9 * door + 0.5, n); expect(Math.abs(((i + 0.5) * 9) / n - 9 * door)).toBeGreaterThan(1.3); }
  expect(new Set(names.map(hungOf)).size).toBeGreaterThanOrEqual(3);
});
it('keep all of it in the room, whatever it is', () => {
  for (const c of CENTRES.keys()) {
    const look = Array.from({ length: 1e5 }, (_, i) => i * 131).find((n) => centreOf(n) === c && hungOf(n) === c % 4)!;
    const build = (k: Parameters<typeof dining>[0], q: Parameters<typeof dining>[1]): void => dining(k, q, new Rng(5));
    for (const q of sizes) expect(misplaced(build, { ...q, look }).slice(0, 2), CENTRES[c]).toEqual([]);
    const { tris } = made(build, room(9, 4.2, 0.5, look));
    expect(tris / 9, CENTRES[c]).toBeLessThan(2600);
  }
});
