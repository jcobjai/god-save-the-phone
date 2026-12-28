import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { lookOf } from '../src/slice/dining';
import { souvenirs, souvenirsOf } from '../src/slice/tat';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 435: three souvenir shops were one souvenir shop.
const names = shopType('gifts').names;
it('two have windows of their own, one keeps the bears', () => {
  expect(new Set(names.map((n) => souvenirsOf(lookOf(`sg:${n}`)))).size).toBe(3);
});
it('kept inside the room and cheap enough', () => {
  for (const n of names) {
    const look = lookOf(`sg:${n}`);
    const kind = souvenirsOf(look);
    if (!kind) continue;
    const build: typeof souvenirs = (k, q) => souvenirs(k, q);
    for (const q of sizes) expect(misplaced(build, { ...q, look }).slice(0, 2), n).toEqual([]);
    const { tris, parts } = made(build, { ...room(8, 4.2), look });
    expect(parts.length, n).toBeGreaterThan(20);
    expect(tris, n).toBeLessThan(10000);
  }
});
