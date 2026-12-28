import { Rng } from '../src/core/rng';
import { shopfront } from '../src/slice/shops';
import { describe, expect, it } from 'vitest';
import { BAKERIES, bakery } from '../src/slice/bakery';
import { BAKES, SHELVED, shelfOfBakes } from '../src/slice/bakeryShelf';
import { Kit } from '../src/slice/kit';
import { made, room } from './lib/rooms';

// GFX-MAP, step 560: two bakeries in three had nothing baked behind the counter, four rows of one plain box.
const shade = () => 1;
describe('the shelves behind a baker\'s counter', () => {
  it('have nine kinds of thing, each within its place', () => {
    for (const what of BAKES) {
      const { parts, tris } = made((k) => shelfOfBakes(k, shade, what, 0, 0, 0, 7), room(5, 3));
      expect(tris, what).toBeGreaterThan(20);
      expect(tris, what).toBeLessThan(190);
      for (const { b } of parts) {
        expect(Math.max(-b.min.x, b.max.x), what).toBeLessThanOrEqual(0.31);
        expect(b.min.y, what).toBeGreaterThanOrEqual(-0.001);
        expect(b.max.y, what).toBeLessThan(0.36);
        expect(b.min.z, what).toBeGreaterThanOrEqual(-0.145);
      }
    }
  });
  it('never have the same twice side by side, nor right above', () => {
    for (const list of Object.values(SHELVED)) for (let row = 0; row < 4; row++) for (let i = 0; i < 12; i++) {
      const at = (r: number, j: number) => list[(j + r * 2) % list.length];
      expect(at(row, i)).not.toBe(at(row, i + 1));
      expect(at(row, i)).not.toBe(at(row + 1, i));
    }
  });
  it('are in the pastry shop and the cake shop, and not too dear', () => {
    for (const [i, { name }] of BAKERIES.entries()) {
      const { parts, tris } = made(bakery, { ...room(8, 4.2), look: i << 5 });
      expect(tris, name).toBeLessThan(15000);
      expect(parts.some((p) => p.m === 'prints'), name).toBe(name !== 'bread');
    }
  });
  // Step 587: the bread shop had one round loaf and one tin loaf, a hand apart, the length of four shelves.
  it('are in the bread shop too: five kinds, close together', () => {
    expect(SHELVED.bread.length).toBe(5);
    const { parts, tris } = made(bakery, { ...room(8, 4.2), look: 0 });
    expect(tris).toBeLessThan(15000);
    const shelf = parts.filter(({ b }) => b.min.y > 1.12 && b.max.y < 1.5 && b.max.z < -3.8 && b.max.x < 5.6);
    let bare = 0;
    for (let x = 0.75; x < 5.2; x += 0.05) if (!shelf.some(({ b }) => b.min.x <= x && b.max.x >= x)) bare++;
    expect(bare).toBeLessThan(18);
  });
  it('are still there from over the street, in few pieces', () => {
    const k = new Kit();
    k.lite = { size: 0.3 } as Kit['lite'];
    for (const what of BAKES) shelfOfBakes(k, shade, what, 0, 0, 0, 7);
    const n = ((k as unknown as { liteParts: Map<string, unknown[]> }).liteParts.get('shop') ?? []).length;
    expect(n).toBeGreaterThanOrEqual(BAKES.length);
    expect(n).toBeLessThan(BAKES.length * 3);
  });
});

// Step 577: on every café's counter lay two heaps of nine flat lumps.
it('a café has croissants in a basket and a cake under glass on its counter', () => {
  const k = new Kit();
  k.lean = true;
  const seen = new Set<number>();
  const box = k.box.bind(k);
  k.box = (...a) => { if (Math.abs(a[2] - 1.065) < 0.001) seen.add(a[7] ?? 0); box(...a); };
  shopfront(k, 7, { id: 't_coffee', paint: 1, accent: 2, sign: 'sg:SLOW DRIP', goods: 'coffee', door: 0.5, lights: 4, riser: 0.35, depth: 4 }, new Rng(7));
  expect(seen.has(0x9a7440)).toBe(true);
});
