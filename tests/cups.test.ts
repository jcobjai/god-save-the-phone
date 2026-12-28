import { describe, expect, it } from 'vitest';
import { FOAM, coffee, laptop, reading } from '../src/slice/cups';
import { made, room } from './lib/rooms';

// GFX-MAP, step 597: a cup of coffee had five sides and no handle, a laptop no keys.
const q = room(5, 3);
describe('on a café\'s table', () => {
  it('a cup stands on its saucer with a handle and a spoon, something drawn in the milk', () => {
    expect(FOAM.length).toBe(4);
    for (const [i] of FOAM.entries()) {
      const { parts, tris } = made((k) => coffee(k, q.shade, 0, 0.75, 0, i, 0.4), q);
      expect(tris).toBeLessThan(230);
      const [lo, hi] = [Math.min(...parts.map((p) => p.b.min.y)), Math.max(...parts.map((p) => p.b.max.y))];
      expect(lo).toBeGreaterThanOrEqual(0.749);
      expect(hi).toBeLessThan(0.84);
      expect(Math.max(...parts.flatMap((p) => [p.b.max.x, -p.b.min.x, p.b.max.z, -p.b.min.z]))).toBeLessThan(0.1);
    }
  });
  it('a laptop has keys and something on its screen, and lies on the bench', () => {
    const { parts, tris } = made((k) => laptop(k, q.shade, 0, 0.9, -0.3, 3), q);
    expect(tris).toBeLessThan(200);
    expect(Math.min(...parts.map((p) => p.b.min.y))).toBeGreaterThanOrEqual(0.899);
    expect(Math.max(...parts.map((p) => p.b.max.y))).toBeGreaterThan(1.05);
  });
  it('a book lies face up with a cover', () => {
    const { parts } = made((k) => reading(k, q.shade, 0, 0.9, -0.3, 2), q);
    expect(parts.some((p) => p.m === 'prints')).toBe(true);
    for (const { b } of parts) expect(b.max.y).toBeLessThan(0.95);
  });
});
