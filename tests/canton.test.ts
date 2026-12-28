import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { CANTON, canton, cantonOf, steamers, teaWall } from '../src/slice/canton';
import { lookOf } from '../src/slice/dining';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 431: some 250 Chinese restaurants all had the same roast ducks.
it('each has a window of its own', () => {
  const of = (n: string): string => CANTON[cantonOf(lookOf(`sg:${n}`))]!.name;
  expect(of('JADE TEAPOT')).toBe('tea');
  expect(of('WUN TON PALACE')).toBe('dumplings');
  expect(of('LUCKY LANTERN')).toBe('lanterns');
  expect(shopType('chinese').names).toHaveLength(3);
});
it('and keeps to the room', () => {
  for (const [i, { name }] of CANTON.entries()) {
    for (const q of sizes) expect(misplaced((k, r) => void canton(k, r, i), q).slice(0, 2), name).toEqual([]);
    const { tris } = made((k, q) => void canton(k, q, i), room(8, 4.2));
    expect(tris, name).toBeGreaterThan(400);
    expect(tris, name).toBeLessThan(11500);
  }
});
// Step 568: the tea on the wall was in drums with a blank square for a label.
it('its tea is in caddies with a gilt lid, a leaf on each', () => {
  const { parts } = made((k, q) => void canton(k, q, CANTON.findIndex((c) => c.name === 'tea')), room(8, 4.2));
  const wall = parts.filter((p) => p.m === 'shop' && p.b.min.z < -3.9 && p.b.min.y > 1.3 && p.b.max.x - p.b.min.x < 0.2 && p.b.max.y - p.b.min.y < 0.25);
  const caddies = wall.filter((p) => p.b.max.y - p.b.min.y > 0.19 && p.b.max.x - p.b.min.x > 0.14).length;
  expect(caddies).toBeGreaterThan(12);
  // A lid, a round label and three leaves to each.
  expect(wall.length).toBe(caddies * 6);
});
// Step 589: the wun ton shop's wall was bare but for one shelf, and in a shallow shop quite bare.
it('the wun ton shop has a wall of china and ladles, a shallow one too', () => {
  const kind = CANTON.findIndex((c) => c.name === 'dumplings');
  for (const depth of [0.8, 1.1, 1.5, 4.2]) {
    const { parts } = made((k, q) => void canton(k, q, kind), room(6, depth));
    const wall = parts.filter((p) => p.m === 'shop' && p.b.min.z < -depth + 0.3 && p.b.max.z < -depth + 0.45);
    expect(wall.filter((p) => p.b.min.y > 2.1 && p.b.max.y < 2.6 && p.b.max.x - p.b.min.x > 0.2 && p.b.max.x - p.b.min.x < 0.3).length, `${depth}`).toBeGreaterThan(10);
    expect(wall.filter((p) => p.b.max.y < 1.29 && p.b.min.y > 0.7).length, `${depth}`).toBeGreaterThan(8);
  }
});

// Step 619: behind a dumpling shop's counter stood plain drums for tea and balls for pots.
it('a dumpling shop has its tea in the same caddies, pots with a lid and a spout, blue plates above', () => {
  const m = made((k, q) => teaWall(k, q), room(8, 4));
  expect(new Set(m.parts.map((p) => p.m))).toEqual(new Set(['shop']));
  expect(m.tris).toBeLessThan(7500);
  expect(m.tris).toBeGreaterThan(2500);
  for (const q of sizes) expect(misplaced((k, r) => teaWall(k, r), q).slice(0, 2)).toEqual([]);
});
it('and its steamers are round, woven in two shades, with pleated buns on the top one', () => {
  const { parts, tris } = made((k, q) => steamers(k, q.shade, 0, 0.62, -0.48, 4, 1), room(8, 4));
  expect(tris).toBeLessThan(700);
  const at = parts.flatMap(({ g }) => Array.from({ length: g.getAttribute('position').count }, (_, i) => [g.getAttribute('position').getX(i), g.getAttribute('position').getY(i), g.getAttribute('position').getZ(i) + 0.48] as const));
  // Round: at the front its outline is never far inside the circle.
  const R = Math.max(...at.map(([x, , z]) => Math.hypot(x, z)));
  const angles = [...new Set(at.filter(([x, , z]) => z > 0 && Math.hypot(x, z) > R - 0.002).map(([x, , z]) => Math.atan2(z, x).toFixed(3)))].map(Number).sort((a, b) => a - b);
  for (let i = 1; i < angles.length; i++) expect(angles[i]! - angles[i - 1]!).toBeLessThan(0.3);
  expect(Math.max(...at.map((p) => p[1]))).toBeGreaterThan(0.62 + 4 * 0.125);
  expect(Math.min(...at.map((p) => p[1]))).toBeGreaterThanOrEqual(0.6199);
});
