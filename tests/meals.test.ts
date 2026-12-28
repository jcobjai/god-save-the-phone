import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { describe, expect, it } from 'vitest';
import { dining, lookOf } from '../src/slice/dining';
import { DISHES, dishOf, laid, hasWine } from '../src/slice/meals';
import { made, room } from './lib/rooms';

// GFX-MAP, step 596: supper was a flattened ball on a plate with six corners, the wine glass a lampshade.
const q = room(5, 3);
const place = (dish: number | null, n = 0) => made((k) => laid(k, q.shade, { dish, n, napkin: 0x7a2f2a }), q);
describe('a place laid at a table', () => {
  it('has a round plate and one of six dishes on it, each its own shape and colours', () => {
    expect(DISHES.length).toBe(6);
    const seen = new Set<string>();
    for (const [i] of DISHES.entries()) {
      const { parts, tris } = place(i);
      expect(tris, DISHES[i]).toBeLessThan(330);
      const p = parts.reduce((a, b) => (a.g.getAttribute('position').count > b.g.getAttribute('position').count ? a : b));
      const c = p.g.getAttribute('color');
      const tones = new Set(Array.from({ length: c.count }, (_, j) => [c.getX(j), c.getY(j), c.getZ(j)].map((v) => v.toFixed(2)).join()));
      expect(tones.size).toBeGreaterThan(8);
      seen.add(`${tris}`);
      for (const { b } of parts) {
        expect(b.min.y).toBeGreaterThanOrEqual(-0.001);
        expect(b.max.y).toBeLessThan(0.18);
        expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z)).toBeLessThan(0.21);
      }
    }
    expect(seen.size).toBeGreaterThan(3);
  });
  it('a napkin stands on the plate of a place nobody has taken', () => {
    expect(place(null).tris).toBeLessThan(230);
    expect(Math.max(...place(null).parts.map((p) => p.b.max.y))).toBeGreaterThan(0.09);
  });
  it('a steakhouse serves steak; others three dishes each, not all the same three', () => {
    for (let n = 0; n < 9; n++) expect(DISHES[dishOf(lookOf('sg:ANGRY STEAKHOUSE'), n)]).toBe('steak');
    const sets = ['LA SCALETTA', 'THE GILDED FORK', 'SMALL PLATES', 'OLIVE & EMBER', 'THE LATE TABLE', 'SAFFRON STAIRS'].map((s) => new Set(Array.from({ length: 12 }, (_, n) => dishOf(lookOf(`sg:${s}`), n))));
    for (const s of sets) expect(s.size).toBe(3);
    expect(new Set(sets.map((s) => [...s].sort().join())).size).toBeGreaterThan(2);
  });
});
// Step 607: every glass was wine, before whoever sat there.
it('half the places have water, and only at the others does it matter who sits down', () => {
  const k = new Kit();
  k.lean = true;
  dining(k, { x0: 0, x1: 9, d0: 4, d1: 5, depth: 4.2, shade: () => 1, look: 12345 }, new Rng(7));
  const wary = k.people.filter((p) => p.wary);
  expect(wary.length).toBeGreaterThan(0);
  expect(k.people.filter((p) => p.sit && !p.wary).length).toBeGreaterThan(0);
  expect(k.people.filter((p) => p.apron).every((p) => !p.wary)).toBe(true);
  expect(Array.from({ length: 12 }, (_, n) => hasWine(n)).filter(Boolean)).toHaveLength(6);
});
