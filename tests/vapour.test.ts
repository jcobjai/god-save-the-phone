import { describe, expect, it } from 'vitest';
import { pens, vapours } from '../src/slice/vapour';
import { made, room } from './lib/rooms';

// GFX-MAP, step 613: behind the counter of a vape shop stood two hundred bright bricks.
const q = room(6, 4);
describe('what a vape shop sells', () => {
  it('stands along its shelf by kind: pens in two colours, bottles, boxes with a cloud on', () => {
    const shapes = new Set<string>();
    for (const kind of [0, 1, 2]) {
      const m = made((k) => vapours(k, q.shade, kind, -2, 2, 1, -3.8, 5), q);
      for (const p of m.parts) {
        expect(p.b.min.x).toBeGreaterThanOrEqual(-2);
        expect(p.b.max.x).toBeLessThanOrEqual(2);
        expect(p.b.min.y).toBeGreaterThanOrEqual(0.999);
        expect(p.b.max.y).toBeLessThan(1.3);
        expect(p.b.min.z).toBeGreaterThan(-3.9);
        expect(p.b.max.z).toBeLessThan(-3.7);
      }
      expect(m.tris).toBeLessThan(1250);
      shapes.add(String(m.tris));
      const c = m.parts[0]!.g.getAttribute('color');
      expect(new Set(Array.from({ length: c.count }, (_, i) => `${c.getX(i).toFixed(1)},${c.getY(i).toFixed(1)}`)).size).toBeGreaterThan(12);
    }
    expect(shapes.size).toBe(3);
  });
  it('and three pens to try stand in the window', () => {
    const m = made((k) => pens(k, q.shade, 0, 0.92, -0.4, 1), q);
    expect(m.tris).toBeLessThan(200);
    expect(Math.max(...m.parts.map((p) => p.b.max.y))).toBeLessThan(1.15);
  });
});
