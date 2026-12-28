import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { shopType } from '../src/map/shops';
import { DEPARTMENTS, STORE_WALL, department } from '../src/slice/departments';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 438: behind the windows of some 600 department stores was one wall of boxes.
it('five departments, each its own wall, cheap', () => {
  expect(DEPARTMENTS.length).toBe(5);
  DEPARTMENTS.forEach((_, i) => {
    const build: Parameters<typeof made>[0] = (k, q) => department(k, q, i, new Rng(3));
    for (const q of sizes) expect(misplaced(build, q).slice(0, 2), String(i)).toEqual([]);
    const { parts, tris } = made(build, room(8, 4.2));
    expect(parts.length, String(i)).toBeGreaterThan(20);
    expect(tris, String(i)).toBeLessThan(9000);
  });
});
it('the two great stores are not papered alike', () => {
  const names = shopType('department').names;
  expect(new Set(names.map((n) => STORE_WALL[n])).size).toBe(names.length);
});
// Step 578: bolts of cloth had five flat sides of one colour, and looked like planks.
it('a bolt of cloth is round before, and here and there one hangs down over the shelf', () => {
  const { parts, tris } = made((k, q) => department(k, q, 3, new Rng(3)), room(8, 4.2));
  const bolts = parts.filter(({ b }) => b.max.y - b.min.y > 0.5 && b.max.x - b.min.x > 0.1 && b.max.x - b.min.x < 0.16);
  expect(bolts.length).toBeGreaterThan(40);
  for (const { g } of bolts.slice(0, 5)) {
    const n = g.getAttribute('normal');
    expect(new Set(Array.from({ length: n.count }, (_, i) => n.getX(i).toFixed(2))).size).toBeGreaterThanOrEqual(5);
  }
  expect(parts.some(({ b }) => b.min.y < 1.5 && b.max.y > 1.84 && b.max.y < 1.9 && b.max.x - b.min.x > 0.05)).toBe(true);
  expect(tris).toBeLessThan(5200);
});
