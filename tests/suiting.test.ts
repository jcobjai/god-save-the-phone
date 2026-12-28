import { describe, expect, it } from 'vitest';
import { LENGTHS, lengthsOf, PER } from '../src/slice/suiting';
import { made, room } from './lib/rooms';

// GFX-MAP, step 588: a tailor's wall was a hundred plain grey boxes with a white ticket.
const shade = (): number => 1;
describe('the cloth on a tailor\'s shelves', () => {
  it('is of four kinds, each within its place and under the shelf above', () => {
    expect(LENGTHS.length).toBe(4);
    for (const [i, what] of LENGTHS.entries()) {
      const { parts, tris } = made((k) => lengthsOf(k, shade, i, 0, 0, 0, 0x23262e, 0x8a8478), room(5, 3));
      expect(tris, what).toBeGreaterThan(40);
      expect(tris, what).toBeLessThan(150);
      for (const { b } of parts) {
        expect(Math.max(-b.min.x, b.max.x), what).toBeLessThanOrEqual(PER / 2);
        expect(b.min.y, what).toBeGreaterThanOrEqual(-0.001);
        expect(b.max.y, what).toBeLessThan(0.38);
        expect(b.max.z - b.min.z, what).toBeLessThan(0.32);
      }
    }
  });
  it('has stripes and checks in it, paler or darker than the cloth itself', () => {
    const { parts } = made((k) => lengthsOf(k, shade, LENGTHS.indexOf('striped'), 0, 0, 0, 0x23262e, 0x8a8478), room(5, 3));
    expect(parts.filter(({ b }) => b.max.x - b.min.x < 0.012 && b.max.y - b.min.y > 0.06).length).toBeGreaterThanOrEqual(6);
  });
});
