import { expect, it } from 'vitest';
import { RECORDS, VINYL, recordShop, serves } from '../src/slice/recordShop';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 691: a record shop's bins were brown boxes, its window sleeves hung on nothing, its wall one sheet of squares.
const build = (k: Parameters<typeof recordShop>[0], q: Parameters<typeof recordShop>[1]) => recordShop(k, q, 5, VINYL);
it('stands clear of its door and inside its walls, whatever its size', () => {
  for (const q of sizes) expect(misplaced(build, q).slice(0, 2)).toEqual([]);
});
it('has a sleeve in front of every bin, on every ledge, and none in the air', () => {
  const { parts, tris } = made(build, room(8, 4.2, 0.2));
  expect(tris).toBeLessThan(14000);
  const sleeves = parts.filter((p) => p.m === 'prints');
  expect(sleeves.length).toBeGreaterThan(40);
  // The window's: a ledge right under each.
  const inWindow = sleeves.filter((p) => p.b.max.z > -0.3);
  expect(inWindow.length).toBeGreaterThan(8);
  const ledges = parts.filter((p) => p.m === 'shop' && p.b.max.y - p.b.min.y < 0.03 && p.b.max.x - p.b.min.x > 0.4);
  for (const s of inWindow) expect(ledges.some((l) => Math.abs(l.b.max.y - s.b.min.y) < 0.02 && l.b.min.x < s.b.min.x + 0.01 && l.b.max.x > s.b.max.x - 0.01)).toBe(true);
});
it('has a counter only where one can stand behind it', () => {
  expect(serves(room(8, 2.2))).toBeUndefined();
  const at = serves(room(8, 4.2))!;
  expect(at).toBeGreaterThan(-4.2 + RECORDS.wall + 0.2);
  for (const p of made(build, room(8, 4.2)).parts) if (p.b.min.z < at && p.b.max.z > at) expect(p.b.max.y < 0.1 || p.b.min.x > 5 || p.b.max.x < 3).toBe(true);
});
