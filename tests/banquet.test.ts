import { describe, expect, it } from 'vitest';
import { banquet, ROUND } from '../src/slice/banquet';
import { made, room } from './lib/rooms';

// GFX-MAP, step 598: a Chinese restaurant's table was a white drum with five-sided cups on it and a ball for a teapot.
const q = room(5, 4);
const table = (n: number) => made((k) => banquet(k, q.shade, 0, 0, n), q);
describe('a round table for four', () => {
  it('stands on the floor under a cloth that falls in folds', () => {
    const { parts } = table(0);
    expect(Math.min(...parts.map((p) => p.b.min.y))).toBeGreaterThanOrEqual(-0.001);
    const cloth = parts.find((p) => p.b.max.x - p.b.min.x > 1.05 && p.b.min.y < 0.6)!;
    const at = cloth.g.getAttribute('position');
    const hem = Array.from({ length: at.count }, (_, i) => [at.getX(i), at.getY(i), at.getZ(i)]).filter((p) => p[1]! < 0.6).map((p) => Math.hypot(p[0]!, p[2]!));
    expect(Math.max(...hem) - Math.min(...hem)).toBeGreaterThan(0.02);
  });
  it('nothing on it hangs over the edge or in the air', () => {
    for (let n = 0; n < 4; n++) for (const { b } of table(n).parts) if (b.min.y > 0.7) {
      expect(Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z)).toBeLessThan(ROUND);
      expect(b.min.y).toBeLessThan(0.86);
      expect(b.max.y).toBeLessThan(1.05);
    }
  });
  it('two side by side are not laid the same, and none is dear', () => {
    const cost = [0, 1, 2, 3].map((n) => table(n).tris);
    for (const c of cost) expect(c).toBeLessThan(1500);
    expect(new Set(cost).size).toBeGreaterThan(1);
  });
});
