import { expect, it } from 'vitest';
import { phoneSteps, stand, vapeBar } from '../src/slice/vapeBar';
import { made, room } from './lib/rooms';

// GFX-MAP, step 716: a vape shop's counter was a black box with a glaring white lid, a telephone shop's steps were white blocks.
const shade = (): number => 1;
it('has a counter as long as the room lets it, no longer, with a case let into it and a sign on its front', () => {
  for (const L of [1.2, 2.4, 4]) {
    const { parts, tris } = made((k) => vapeBar(k, shade, 0, -3, L, 0xff3ad0, 0x3affc8), room(6, 4));
    for (const { b } of parts) {
      expect(Math.max(b.max.x, -b.min.x)).toBeLessThan(L / 2 + 0.04);
      expect(b.min.y).toBeGreaterThanOrEqual(0);
      expect(b.max.y).toBeLessThan(1.45);
      expect(b.max.z).toBeLessThan(-2.7);
      expect(b.min.z).toBeGreaterThan(-3.32);
    }
    expect(tris).toBeLessThan(1500);
    // What is lit is thin: no lid that glares.
    for (const p of parts) if (p.m === 'bulb') expect(Math.min(p.b.max.y - p.b.min.y, Math.max(p.b.max.z - p.b.min.z, 0.001))).toBeLessThan(0.02);
  }
});
it('has stands and steps where the boxes were', () => {
  const s = made((k) => stand(k, 0, -0.4, 0x3affc8), room(6, 4));
  expect(s.tris).toBeLessThan(120);
  for (const { b } of s.parts) { expect(b.max.y).toBeLessThan(0.918); expect(b.max.x).toBeLessThan(0.181); }
  const { parts, tris } = made((k) => phoneSteps(k, shade, 0, 0x3a8ac0), room(6, 4));
  expect(tris).toBeLessThan(110);
  expect(Math.max(...parts.map((p) => p.b.max.y))).toBeCloseTo(0.82, 2);
  expect(Math.max(...parts.map((p) => p.b.max.x))).toBeLessThan(0.44);
  expect(Math.max(...parts.map((p) => p.b.max.z))).toBeLessThan(-0.21);
});
