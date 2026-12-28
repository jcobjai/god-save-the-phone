import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { cracks } from '../src/slice/textures';

// GFX-MAP, step 675: the cracks in white stucco wandered about in loops, like the edge of a jigsaw piece, every three metres of wall.
it('a crack gets somewhere, up or down the wall, and dies out', () => {
  for (const seed of [1, 7, 19, 42]) {
    const all = cracks(new Rng(seed));
    for (let k = 0; k < 4; k++) {
      const c = all.filter((p) => p.of === k && p.deep > 0);
      const [first, last] = [c[0]!, c.reduce((a, p) => (Math.abs(p.y - c[0]!.y) > Math.abs(a.y - c[0]!.y) ? p : a))];
      expect(Math.abs(last.y - first.y)).toBeGreaterThan(70);
      expect(Math.abs(last.y - first.y)).toBeGreaterThan(Math.abs(last.x - first.x) * 0.6);
      expect(Math.min(...c.map((p) => p.deep))).toBeLessThan(0.05);
    }
    expect(all.length).toBeLessThan(2600);
  }
});
