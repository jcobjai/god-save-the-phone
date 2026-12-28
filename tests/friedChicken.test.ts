import { describe, expect, it } from 'vitest';
import { barStool, chips, piece, sauces } from '../src/slice/friedChicken';
import { made, room } from './lib/rooms';

// GFX-MAP, step 608: under the lamps of 120 fryers lay orange balls, some with a stick in; a box of chips had five.
const q = room(6, 4);
const box = (m: ReturnType<typeof made>) => ({
  x0: Math.min(...m.parts.map((p) => p.b.min.x)), x1: Math.max(...m.parts.map((p) => p.b.max.x)),
  y0: Math.min(...m.parts.map((p) => p.b.min.y)), y1: Math.max(...m.parts.map((p) => p.b.max.y)),
});
describe("a fryer's", () => {
  it('chicken is legs, wings and thighs, lying on the rack, crusted: no two spots of one brown', () => {
    const wide = new Set<string>();
    for (let n = 0; n < 6; n++) {
      const m = made((k) => piece(k, q.shade, 0, 0, -1, n), q);
      const b = box(m);
      expect(b.y0).toBeGreaterThanOrEqual(-0.001);
      expect(b.y1).toBeLessThan(0.1);
      expect(b.x1 - b.x0).toBeLessThan(0.17);
      expect(m.tris).toBeLessThan(130);
      wide.add((b.x1 - b.x0).toFixed(2));
      const c = m.parts[0]!.g.getAttribute('color');
      expect(new Set(Array.from({ length: c.count }, (_, i) => c.getX(i).toFixed(2))).size).toBeGreaterThan(8);
    }
    expect(wide.size).toBeGreaterThan(1);
  });
  it('box is full of chips, and the sauces have a nozzle', () => {
    const c = made((k) => chips(k, q.shade, 0, 1, -0.3, 3), q);
    expect(box(c).y0).toBeGreaterThanOrEqual(0.999);
    expect(box(c).y1).toBeGreaterThan(1.1);
    expect(c.tris).toBeGreaterThan(80);
    expect(c.tris).toBeLessThan(180);
    const s = made((k) => sauces(k, q.shade, 0, 1, -0.3), q);
    expect(box(s).y1).toBeLessThan(1.25);
    expect(s.tris).toBeLessThan(220);
  });
  it('stool has a round pad and a foot', () => {
    const s = made((k) => barStool(k, q.shade, 0, -0.7, 0xc8382c), q);
    expect(box(s).y0).toBeGreaterThanOrEqual(-0.001);
    expect(box(s).y1).toBeCloseTo(0.78, 1);
    expect(s.tris).toBeLessThan(260);
  });
});
