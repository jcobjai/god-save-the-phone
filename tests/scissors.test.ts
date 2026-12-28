import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { lookOf } from '../src/slice/dining';
import { barberOf } from '../src/slice/scissors';
import { lunchHung, lunchOf } from '../src/slice/sandwich';
import { barberShop } from '../src/slice/trades';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 436: three barbers were one barber, three sandwich shops one fridge.
it('each barber cuts its own way', () => {
  const names = shopType('barber').names;
  expect(new Set(names.map((n) => barberOf(lookOf(`sg:${n}`)))).size).toBe(names.length);
  for (const n of names) {
    const look = lookOf(`sg:${n}`);
    for (const q of sizes) expect(misplaced(barberShop, { ...q, look }).slice(0, 2), n).toEqual([]);
    expect(made(barberShop, { ...room(8, 4.2), look }).tris, n).toBeLessThan(15000);
  }
});
it('each lunch shop hangs up what it means', () => {
  const names = shopType('lunch').names;
  expect(new Set(names.map((n) => lunchOf(lookOf(`sg:${n}`)))).size).toBe(names.length);
  for (const n of names) {
    const look = lookOf(`sg:${n}`);
    for (const q of sizes) expect(misplaced(lunchHung, { ...q, look }).slice(0, 2), n).toEqual([]);
    const { parts, tris } = made(lunchHung, { ...room(8, 4.2), look });
    expect(tris, n).toBeLessThan(4000);
    expect(parts.length, n).toBeGreaterThan(3);
    for (const p of parts) expect(p.b.min.y, n).toBeGreaterThan(0.85);
  }
});
