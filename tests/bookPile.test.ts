import { expect, it } from 'vitest';
import { bookPile, bookTable } from '../src/slice/bookPile';
import { sideShelves } from '../src/slice/sideShelves';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 686: a bookshop's piles were blocks of one colour.
const pile = (n: number, turned: boolean, seed: number) => {
  let h = 0;
  const m = made((k, q) => void (h = bookPile(k, q.shade, 1, 0.72, -0.55, n, turned, seed)), room(6, 4));
  return { ...m, h };
};
it('a pile of books is boards, leaves and backs, with the topmost its picture, on the table it is on', () => {
  for (const turned of [false, true]) for (let seed = 0; seed < 30; seed++) {
    const { parts, tris, h } = pile(5, turned, seed);
    expect(tris).toBeLessThan(5 * 60);
    expect(parts.map((p) => p.m).sort()).toEqual(['prints', 'shop']);
    const [top, body] = [parts.find((p) => p.m === 'prints')!, parts.find((p) => p.m === 'shop')!];
    expect(body.b.min.y).toBeCloseTo(0.72, 3);
    expect(top.b.min.y).toBeCloseTo(0.72 + h + 0.001, 3);
    // No wider than the room it is given beside the next (0.225 m from middle to middle, one lying each way).
    expect(body.b.max.x - body.b.min.x).toBeLessThan(turned ? 0.215 : 0.265);
    const c = body.g.getAttribute('color');
    expect(new Set(Array.from({ length: c.count }, (_, i) => `${c.getX(i).toFixed(2)} ${c.getY(i).toFixed(2)}`)).size).toBeGreaterThan(12);
  }
});
it('no two piles the same', () => {
  expect(new Set(Array.from({ length: 12 }, (_, i) => pile(4, false, i).h.toFixed(5))).size).toBe(12);
});
it('a bookshop has no white shelves', () => {
  for (const look of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const { parts } = made((k, q) => sideShelves(k, { ...q, open: [false, true] }, { id: 't', paint: 0x224433, accent: 0xccaa55, sign: 'x', goods: 'books', door: 0.5, lights: 4, riser: 0.4 }, look, q.shade), room(6, 4));
    // (What goes from the floor to over one's head is the case; books are what is on it.)
    let [n, pale] = [0, 0];
    for (const { g } of parts) for (let i = 0, at = g.getAttribute('position'), c = g.getAttribute('color'); i < at.count; i += 3) {
      const y = [0, 1, 2].map((j) => at.getY(i + j));
      if (Math.max(...y) - Math.min(...y) < 1.5) continue;
      n++;
      if (c.getX(i) > 0.3) pale++;
    }
    expect(n).toBeGreaterThan(2);
    expect(pale).toBe(0);
  }
});
it('and a table of them in the middle, where there is a middle', () => {
  for (const q of sizes) expect(misplaced((k, r) => bookTable(k, r), q).slice(0, 2)).toEqual([]);
  expect(made((k, q) => bookTable(k, q), room(5, 2.2)).tris).toBe(0);
  const { parts, tris } = made((k, q) => bookTable(k, q), room(8, 4.2));
  expect(tris).toBeLessThan(3200);
  expect(parts.filter((p) => p.m === 'prints').length).toBeGreaterThan(6);
});
