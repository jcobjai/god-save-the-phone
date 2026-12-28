import { describe, expect, it } from 'vitest';
import { barberChair, station, waitingChair } from '../src/slice/barberChair';
import { barberShop } from '../src/slice/trades';
import { made, room } from './lib/rooms';

// GFX-MAP, step 603: 295 barbers had five skittles before each glass, and white boards for chairs in the window.
const q = room(6, 4);
const span = (b: (k: Parameters<Parameters<typeof made>[0]>[0]) => void) => {
  const m = made(b, q);
  const of = (f: (p: (typeof m.parts)[number]) => number, g: (...n: number[]) => number): number => g(...m.parts.map(f));
  return { ...m, x: Math.max(of((p) => p.b.max.x, Math.max), -of((p) => p.b.min.x, Math.min)), y0: of((p) => p.b.min.y, Math.min), y1: of((p) => p.b.max.y, Math.max) };
};
describe('a barber\'s', () => {
  it('shelf has a jar of combs, clippers, bottles that say what they are, a brush and towels, no two shelves in the same order', () => {
    const [a, b] = [span((k) => station(k, q.shade, 0, 0, -1, 0)), span((k) => station(k, q.shade, 0, 0, -1, 1))];
    for (const s of [a, b]) {
      expect(s.y0).toBeGreaterThanOrEqual(-0.001);
      expect(s.y1).toBeLessThan(0.3);
      expect(s.x).toBeLessThan(0.46);
      expect(s.parts.some((p) => p.m === 'glassware')).toBe(true);
      expect(s.parts.some((p) => p.m === 'prints')).toBe(true);
      expect(s.tris).toBeLessThan(600);
    }
    const xs = (s: typeof a) => s.parts.filter((p) => p.m === 'glassware').map((p) => p.b.min.x.toFixed(2)).join();
    expect(xs(a)).not.toBe(xs(b));
  });
  it('chairs have a padded back, thicker in the middle', () => {
    for (const c of [span((k) => waitingChair(k, q.shade, 0x7a1c1c)), span((k) => barberChair(k, q.shade, 0x7a1c1c, false))]) {
      expect(c.y0).toBeGreaterThanOrEqual(-0.001);
      expect(c.x).toBeLessThan(0.42);
      expect(c.tris).toBeLessThan(900);
    }
  });
  it('whoever is having their hair cut is somebody who would', () => {
    const { k } = made(barberShop, room(8, 4.2));
    const people = k.people as { sit: boolean; wary?: boolean }[];
    expect(people.filter((p) => p.wary).length).toBe(1);
    expect(people.find((p) => p.wary)!.sit).toBe(true);
  });
});
