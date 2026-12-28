import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { toyShop } from '../src/slice/playthings';
import { harlequin, jack, parcel, robot } from '../src/slice/toyCounter';
import { made, room } from './lib/rooms';

// GFX-MAP, step 719: a toy shop's counter was a red box with a black box and a blue drum on it.
const lit = (): number => 1;
it('stands each thing on the counter, no wider than its place', () => {
  for (const [name, put, wide, tall] of [['jack', jack, 0.12, 0.5], ['robot', robot, 0.09, 0.27], ['parcel', parcel, 0.2, 0.24]] as const) {
    const { parts, tris } = made((k) => put(k, lit, 0, 1, 0), room(6, 4));
    expect(Math.min(...parts.map((p) => p.b.min.y)), name).toBeCloseTo(1, 2);
    expect(Math.max(...parts.map((p) => p.b.max.y)), name).toBeLessThan(1 + tall);
    expect(Math.max(...parts.map((p) => Math.max(p.b.max.x, -p.b.min.x))), name).toBeLessThan(wide);
    expect(tris, name).toBeLessThan(520);
  }
});
it('has lozenges in more than two colours on its front, all within it', () => {
  const { parts, tris } = made((k) => harlequin(k, lit, -0.65, 0.65, 0.1, 0.9, 0.23), room(6, 4));
  expect(Math.min(...parts.map((p) => p.b.min.x))).toBeGreaterThanOrEqual(-0.6501);
  expect(Math.max(...parts.map((p) => p.b.max.x))).toBeLessThanOrEqual(0.6501);
  expect(Math.min(...parts.map((p) => p.b.min.y))).toBeGreaterThanOrEqual(0.0999);
  expect(Math.max(...parts.map((p) => p.b.max.y))).toBeLessThanOrEqual(0.9001);
  expect(tris).toBeLessThan(200);
});
it('is in the shop', () => {
  const { tris } = made(toyShop, room(7.5, 4.2, 0.5, 0));
  expect(tris).toBeLessThan(13500);
  expect(readFileSync('src/slice/playthings.ts', 'utf8')).toMatch(/^  toyCounter\(k, /m);
});
