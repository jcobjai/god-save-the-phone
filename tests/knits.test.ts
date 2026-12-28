import { expect, it } from 'vitest';
import { foldedPile } from '../src/slice/knits';
import { made, room } from './lib/rooms';

// GFX-MAP, step 590: what lay folded in clothes shops was flat bricks of one colour.
const flat = (): number => 1;
const RED = 0xff0000;
it('a pile of folded clothes has a round fold to each, darker beneath, and costs less than the bricks did', () => {
  for (const n of [1, 3, 6]) {
    const { parts, tris } = made((k) => foldedPile(k, flat, 0, 0, 0, 0.26, 0.05, 0.26, Array.from({ length: n }, () => RED), 4), room(5, 3));
    // (Its collar, on the topmost, besides.)
    expect(tris).toBeLessThanOrEqual(n * 12 + 16);
    for (const { b } of parts) {
      expect(Math.max(-b.min.x, b.max.x)).toBeLessThan(0.15);
      expect(b.max.y).toBeLessThan(n * 0.05 + 0.012);
      expect(b.min.y).toBeGreaterThan(-0.001);
      expect(b.max.z).toBeLessThan(0.16);
    }
    const light = parts.flatMap(({ g }) => Array.from({ length: g.getAttribute('color').count }, (_, i) => g.getAttribute('color').getX(i)));
    expect(Math.min(...light) / Math.max(...light)).toBeLessThan(0.6);
  }
});
it('no two lie quite true over one another, and the same pile always lies the same', () => {
  const wide = (): string => made((k) => foldedPile(k, flat, 0, 0, 0, 0.26, 0.05, 0.26, [RED, RED, RED], 9), room(5, 3)).parts.map(({ b }) => b.min.x.toFixed(4)).join();
  expect(new Set(wide().split(',')).size).toBeGreaterThan(2);
  expect(wide()).toBe(wide());
});
