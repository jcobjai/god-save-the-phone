import { expect, it } from 'vitest';
import { cafeWall } from '../src/slice/cafeWall';
import { roaster } from '../src/slice/roaster';
import { made, room } from './lib/rooms';

// GFX-MAP, step 722: a cafe's roaster was a smooth drum on a black block.
it('is a machine: a fire under it, hoops and bolts, dials, beans in the hopper, on feet', () => {
  const { parts, tris } = made((k) => roaster(k, () => 1, 0, -3), room(6, 4));
  expect(parts.some((p) => p.m === 'bulb')).toBe(true);
  expect(Math.min(...parts.map((p) => p.b.min.y))).toBeCloseTo(0.02, 2);
  expect(Math.max(...parts.map((p) => p.b.max.y))).toBeGreaterThan(3);
  expect(Math.max(...parts.map((p) => Math.max(p.b.max.x, -p.b.min.x)))).toBeLessThan(0.45);
  // Nothing in front of the glass the beans go round behind.
  for (const { b, m } of parts) if (m !== 'turn' && b.max.z > -3 + 0.632 && b.max.y > 1.3 && b.min.y < 1.7) expect(b.max.x < -0.2 || b.min.x > 0.2 || b.max.x - b.min.x > 0.45).toBe(true);
  expect(tris).toBeLessThan(1500);
});
it('is the one the cafes have', async () => {
  expect(typeof cafeWall).toBe('function');
  const { readFileSync } = await import('node:fs');
  expect(readFileSync('src/slice/cafeWall.ts', 'utf8')).toMatch(/^    roaster\(k, q\.shade, x, z\);/m);
});
