import { describe, expect, it } from 'vitest';
import { TOYS, beachBall, toyFace } from '../src/slice/toyBoxes';
import { made, room } from './lib/rooms';

// GFX-MAP, step 612: every box in a toy shop had the same spot on it, whatever was in it.
const q = room(6, 4);
describe('a box in a toy shop', () => {
  it('has a picture of what is in it, each its own, inside its edges and not off its face', () => {
    expect(TOYS).toBeGreaterThanOrEqual(8);
    const seen = new Set<string>();
    for (let n = 0; n < TOYS; n++) for (const [w, h] of [[0.18, 0.34], [0.36, 0.18]] as const) {
      const m = made((k) => toyFace(k, q.shade, n, 0, 1, -3, w, h, 0x2f63b8), q);
      for (const p of m.parts) {
        expect(p.b.min.x).toBeGreaterThanOrEqual(-w / 2 - 1e-6);
        expect(p.b.max.x).toBeLessThanOrEqual(w / 2 + 1e-6);
        expect(p.b.min.y).toBeGreaterThanOrEqual(1);
        expect(p.b.max.y).toBeLessThanOrEqual(1 + h);
        expect(p.b.max.z).toBeLessThan(-2.99);
      }
      expect(m.tris).toBeLessThan(95);
      if (w < h) seen.add(Array.from(m.parts[0]!.g.getAttribute('position').array as Float32Array).map((v) => v.toFixed(3)).join());
    }
    expect(seen.size).toBe(TOYS);
  });
  it('and the balls are in six stripes, round', () => {
    const m = made((k) => beachBall(k, q.shade, 0, 1, -3, 0.1, 2), q);
    expect(m.tris).toBeLessThan(150);
    const c = m.parts[0]!.g.getAttribute('color');
    expect(new Set(Array.from({ length: c.count }, (_, i) => `${(c.getX(i) / (c.getZ(i) + 0.01)).toFixed(1)}`)).size).toBeGreaterThan(2);
  });
});
