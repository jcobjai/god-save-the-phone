import { describe, expect, it } from 'vitest';
import { amplifier, drumKit, pedals } from '../src/slice/backline';
import { made, room } from './lib/rooms';

// GFX-MAP, step 611: a guitar shop's amplifiers were blank boxes, its drums cans with a white disc, its counter six coloured bricks.
const q = room(6, 4);
const box = (m: ReturnType<typeof made>) => {
  const [lo, hi] = [[9, 9, 9], [-9, -9, -9]];
  for (const p of m.parts) [p.b.min, p.b.max].forEach((v, i) => [v.x, v.y, v.z].forEach((c, j) => { if (i) hi[j] = Math.max(hi[j]!, c); else lo[j] = Math.min(lo[j]!, c); }));
  return { lo, hi } as { lo: number[]; hi: number[] };
};
describe("a guitar shop's back line", () => {
  it('is amplifiers one could turn up: round speakers behind the cloth, knobs, a handle', () => {
    for (const n of [0, 1, 2]) {
      const m = made((k) => amplifier(k, q.shade, 0, 0, -2, 0.66, 0.6, n), q);
      const { lo, hi } = box(m);
      expect(lo[1]).toBeGreaterThanOrEqual(-0.001);
      expect(hi[1]).toBeLessThan(0.68);
      expect(hi[0]! - lo[0]!).toBeLessThan(0.7);
      expect(m.tris).toBeGreaterThan(90);
      expect(m.tris).toBeLessThan(420);
    }
  });
  it('is a kit of drums: one standing on its side with a crown on its skin, all with hoops, two cymbals', () => {
    const m = made((k) => drumKit(k, q.shade, 0, -2, 0xb01020), q);
    const { lo, hi } = box(m);
    expect(lo[1]).toBeGreaterThanOrEqual(-0.001);
    expect(hi[1]).toBeGreaterThan(1.05);
    expect(hi[1]).toBeLessThan(1.35);
    expect(hi[0]! - lo[0]!).toBeLessThan(1.7);
    expect(m.tris).toBeLessThan(1500);
    const c = m.parts.find((p) => p.m === 'shop')!.g.getAttribute('color');
    expect(new Set(Array.from({ length: c.count }, (_, i) => `${c.getX(i).toFixed(2)},${c.getY(i).toFixed(2)}`)).size).toBeGreaterThan(20);
  });
  it('and pedals to tread on, each with its knobs, switch and lamp', () => {
    const m = made((k) => pedals(k, q.shade, 0, 0.985, -2, 5, 3), q);
    const { lo, hi } = box(m);
    expect(lo[1]).toBeCloseTo(0.985, 2);
    expect(hi[1]).toBeLessThan(1.1);
    expect(m.tris).toBeLessThan(5 * 80);
  });
});
