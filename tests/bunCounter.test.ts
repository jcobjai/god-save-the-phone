import { expect, it } from 'vitest';
import { BENCH, CASE, bench, bunCase, bunCounter } from '../src/slice/bunCounter';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 694: a bun shop's steamers stood on red blocks, and its counter was a dark box with a line along it.
it('keeps to the room and clear of the door', () => {
  for (const q of sizes) for (const build of [bench, (k: Parameters<typeof bench>[0], r: typeof q) => bunCounter(k, r, (r.x0 + r.x1) / 2 + 0.6)]) expect(misplaced(build, q).slice(0, 2)).toEqual([]);
});
it('has a bench under every place in the window, all of one height', () => {
  const { parts, tris } = made(bench, room(8, 4.2, 0.5));
  expect(tris).toBeLessThan(1400);
  for (const x of [0.4, 2, 3.2, 4.9, 7.6]) {
    const top = Math.max(...parts.filter((p) => p.b.min.x < x && p.b.max.x > x).map((p) => p.b.max.y));
    expect(top).toBeCloseTo(BENCH.top, 2);
  }
});
it('has a case with buns in it that is lit, on a counter', () => {
  const { parts, tris } = made((k) => bunCase(k, 3, 1.06, -2.9, 5), room(8, 4.2));
  expect(tris).toBeLessThan(2100);
  expect(parts.some((p) => p.m === 'bulb')).toBe(true);
  for (const p of parts) {
    expect(p.b.min.x).toBeGreaterThan(3 - CASE.w / 2 - 0.01);
    expect(p.b.max.x).toBeLessThan(3 + CASE.w / 2 + 0.01);
  }
  expect(made((k, q) => bunCounter(k, q, 4.6), room(8, 4.2)).parts.filter((p) => p.m === 'bulb').length).toBe(1);
});
