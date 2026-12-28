import { describe, expect, it } from 'vitest';
import { chest, couch, inks } from '../src/slice/parlour';
import { made, room } from './lib/rooms';

// GFX-MAP, step 595: a tattooist's back counter was one long dark board, the couch a black slab.
const q = room(6, 4);
describe("a tattooist's things", () => {
  it('a chest of drawers fills the wall it is given, handles on every drawer', () => {
    for (const w of [1.2, 2.6, 5.4]) {
      const { parts, tris } = made((k) => chest(k, q.shade, 0, w, -3.75, 0x8a1c22), q);
      expect(Math.min(...parts.map((p) => p.b.min.x))).toBeGreaterThan(-0.03);
      expect(Math.max(...parts.map((p) => p.b.max.x))).toBeLessThan(w + 0.03);
      expect(parts.filter((p) => p.b.max.y - p.b.min.y < 0.03 && p.b.max.x - p.b.min.x < 0.4 && p.b.min.y > 0.1 && p.b.max.y < 0.88).length).toBeGreaterThanOrEqual(Math.round(w / 0.62) * 4);
      expect(tris).toBeLessThan(700 * w);
    }
  });
  it('bottles of ink have a cap and a label, in sixes', () => {
    const { parts } = made((k) => inks(k, q.shade, 1, 0.9, -3.7, 4), q);
    const [lo, hi] = [Math.min(...parts.map((p) => p.b.min.y)), Math.max(...parts.map((p) => p.b.max.y))];
    expect(lo).toBeCloseTo(0.9, 2);
    expect(hi).toBeLessThan(1.2);
    expect(new Set(parts.map((p) => p.g.getAttribute('color').getX(0).toFixed(2))).size).toBeGreaterThan(4);
  });
  it('the couch has seams, and light on its padding', () => {
    const { parts, tris } = made((k) => couch(k, q.shade, 3, -1.7), q);
    expect(tris).toBeLessThan(900);
    const pad = parts.filter((p) => p.m === 'shop').map((p) => { const c = p.g.getAttribute('color'); const l = Array.from({ length: c.count }, (_, i) => c.getX(i)); return Math.max(...l) / Math.max(1e-6, Math.min(...l)); });
    expect(Math.max(...pad)).toBeGreaterThan(1.5);
  });
});
