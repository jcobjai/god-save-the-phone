import { expect, it } from 'vitest';
import { BETWEEN, between, betweenGlasses } from '../src/slice/barberWall';
import { barberShop } from '../src/slice/trades';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 713: between a barber's glasses there was bare wall.
it('has something else in every gap for four in a row, each narrower than the gap and not too dear', () => {
  const seen = new Set<string>();
  BETWEEN.forEach((name, n) => {
    const { parts, tris } = made((k) => between(k, 0, 0, n, 0x7a1c1c), room(6, 4));
    expect(tris, name).toBeLessThan(420);
    expect(tris, name).toBeGreaterThan(60);
    for (const { b } of parts) {
      expect(Math.max(b.max.x, -b.min.x), name).toBeLessThan(0.225);
      expect(b.min.z, name).toBeGreaterThanOrEqual(0);
      expect(b.max.z, name).toBeLessThan(0.26);
      // Over the bottles on the bench, under the top of the glasses.
      expect(b.min.y, name).toBeGreaterThan(1.12);
      expect(b.max.y, name).toBeLessThan(2.3);
    }
    seen.add(String(tris));
  });
  expect(seen.size).toBe(BETWEEN.length);
});
it('leaves the glasses alone, and is in every shop with two chairs', () => {
  for (const q of sizes) expect(misplaced(barberShop, q).slice(0, 2)).toEqual([]);
  expect(made((k) => betweenGlasses(k, [0, 1.5, 3], -4, 0, 0x7a1c1c), room(6, 4)).tris).toBeGreaterThan(120);
  expect(made((k) => betweenGlasses(k, [0], -4, 0, 0x7a1c1c), room(6, 4)).tris).toBe(0);
});
