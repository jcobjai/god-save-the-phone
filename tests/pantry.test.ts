import { describe, expect, it } from 'vitest';
import { CHEESES, FRUIT, cheese, heap, jam } from '../src/slice/pantry';
import { made, room } from './lib/rooms';

// GFX-MAP, step 609: a food hall sold faceted balls, yellow discs and a hundred tins without a word on them.
const q = room(6, 4);
const tones = (m: ReturnType<typeof made>): number => {
  const c = m.parts.find((p) => p.m === 'shop')!.g.getAttribute('color');
  return new Set(Array.from({ length: c.count }, (_, i) => `${c.getX(i).toFixed(2)},${c.getY(i).toFixed(2)}`)).size;
};
const y = (m: ReturnType<typeof made>): [number, number] => [Math.min(...m.parts.map((p) => p.b.min.y)), Math.max(...m.parts.map((p) => p.b.max.y))];
describe('a food hall', () => {
  it('heaps fruit one can name: each kind its own shape, lit from above', () => {
    expect(FRUIT.length).toBeGreaterThanOrEqual(5);
    const tall = new Set<string>();
    FRUIT.forEach((_, n) => {
      const m = made((k) => heap(k, q.shade, n, 0, 0.56, -0.5, 0.5, 0.4), q);
      expect(y(m)[0]).toBeGreaterThanOrEqual(0.555);
      expect(y(m)[1]).toBeLessThan(0.98);
      expect(m.tris).toBeLessThan(760);
      expect(tones(m)).toBeGreaterThan(10);
      tall.add(y(m)[1].toFixed(2));
    });
    expect(tall.size).toBeGreaterThan(2);
  });
  it('cuts its cheeses', () => {
    CHEESES.forEach((_, n) => {
      const m = made((k) => cheese(k, q.shade, n, 0, 0.97, -2.25, 0.15), q);
      expect(y(m)[0]).toBeGreaterThanOrEqual(0.969);
      expect(y(m)[1]).toBeLessThan(1.3);
      expect(m.tris).toBeLessThan(150);
      expect(tones(m)).toBeGreaterThan(5);
    });
  });
  it('puts up jam with a cloth on its lid and a name on its front', () => {
    const m = made((k) => jam(k, q.shade, 0, 1, -3, 4), q);
    expect(m.parts.some((p) => p.m === 'prints')).toBe(true);
    expect(m.tris).toBeLessThan(110);
  });
});
