import { describe, expect, it } from 'vitest';
import { roofOf, roofThings } from '../scripts/lib/roofs';
import { CITY_DETAIL as D } from '../src/config';
import { inRing } from '../scripts/lib/buildings';
import type { Pt } from '../src/map/geom2d';
import { TILES } from '../src/map/tiles';

// GFX-MAP, step 244: from above, a flat roof was one dark sheet with a single box on it.
const slab = (w: number, d: number): Pt[] => [[0, 0], [w, 0], [w, d], [0, d]];
const U: Pt = [1, 0];
const V: Pt = [0, 1];
describe('flat roofs', () => {
  it('are of several stuffs, and not mostly the dark one', () => {
    const all = Array.from({ length: 600 }, (_, i) => roofOf(i * 7919 + 3, false));
    const by = new Map<string, number>();
    for (const r of all) by.set(r.tile, (by.get(r.tile) ?? 0) + 1);
    expect(by.size).toBeGreaterThanOrEqual(5);
    for (const [tile, n] of by) {
      expect(TILES).toContain(tile);
      expect(n / 600).toBeLessThan(0.35);
    }
    const k = all.map((r) => r.k);
    expect(Math.max(...k) - Math.min(...k)).toBeGreaterThan(0.2);
  });
  it('carry things that stand on the roof, clear of its edge and of each other', () => {
    let some = 0;
    for (let id = 1; id < 200; id++) {
      const ring = slab(16 + (id % 30), 14 + (id % 17));
      const things = roofThings(ring, id, U, V);
      if (things.length > 1) some++;
      expect(things.length).toBeLessThanOrEqual(D.roofThings.most);
      const box = things.map((t) => ({ x0: t.c[0] - t.hu, x1: t.c[0] + t.hu, y0: t.c[1] - t.hv, y1: t.c[1] + t.hv }));
      for (const b of box) for (const q of [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]] as Pt[]) expect(inRing(q, ring)).toBe(true);
      for (let i = 0; i < box.length; i++) for (let j = 0; j < i; j++) {
        const [a, b] = [box[i]!, box[j]!];
        expect(a.x1 < b.x0 || b.x1 < a.x0 || a.y1 < b.y0 || b.y1 < a.y0).toBe(true);
      }
    }
    expect(some).toBeGreaterThan(60);
  });
  it('are left bare when small, and the same each time', () => {
    expect(roofThings(slab(6, 6), 5, U, V)).toEqual([]);
    expect(roofThings(slab(30, 20), 12, U, V)).toEqual(roofThings(slab(30, 20), 12, U, V));
  });
});
