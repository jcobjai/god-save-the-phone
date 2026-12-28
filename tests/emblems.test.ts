import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { lookOf } from '../src/slice/dining';
import { emblem, emblemOf } from '../src/slice/emblems';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 437: bars, bookshops, tailors, hotels and chicken shops, each kind one shop many times over.
/** Step 460: the smallest kinds, whose names are given by street. */
const SMALL = ['BATTER & BANTER', 'MANGAL & MATE', 'TWO WHEELS GOOD', 'NO RECEIPT CYCLES', 'SUGAR SPLINTERS', 'SWEETS, ALLEGEDLY', 'NO PRICES SHOWN', 'MOSTLY VAPES', 'CRACKED GLASS & CO.'];
const names = [...(['bar', 'books', 'tailor', 'hotel', 'chicken', /* step 441: */ 'optician', 'florist', 'shoes', 'records', 'beauty', /* step 443: */ 'jeweller', 'phones', 'toys', 'sport', 'tech', 'tattoo', 'boutique', /* step 447: */ 'bank', 'value', 'basics', 'foodhall', 'guitars', 'moon'] as const).flatMap((t) => shopType(t).names).concat('OXLEY MARKET', 'FRAME OF MIND'), ...SMALL];
it('each name has its own thing hung in the window', () => {
  const all = names.map((n) => emblemOf(lookOf(`sg:${n}`))?.hang);
  expect(all.filter(Boolean).length).toBeGreaterThanOrEqual(names.length - 1);
  expect(new Set(all).size).toBe(names.length);
});
it('inside the room, over the heads, and cheap', () => {
  for (const n of names) {
    const look = lookOf(`sg:${n}`);
    if (!emblemOf(look)) continue;
    for (const q of sizes) expect(misplaced(emblem, { ...q, look }).slice(0, 2), n).toEqual([]);
    const { parts, tris } = made(emblem, { ...room(8, 4.2), look });
    expect(parts.length, n).toBeGreaterThan(2);
    expect(tris, n).toBeLessThan(4500);
    for (const p of parts) expect(p.b.min.y, n).toBeGreaterThan(1.7);
  }
});
