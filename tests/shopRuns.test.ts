import { describe, expect, it } from 'vitest';
import nav from '../public/assets/map/nav.json';
import { oneShop } from '../src/map/shopRuns';
import type { NavShop } from '../src/map/types';

// Step 264: one shop over two walls had one awning green and the next red, and from far off its name on each.
describe('one shop from far off', () => {
  const s = (x0: number, z0: number, x1: number, z1: number, name: string, canvas: NavShop[6]): NavShop => [x0, z0, x1, z1, 'books', name, canvas];
  it('has one name and one awning along its wall, in whatever order the walls come', () => {
    const l = [s(5, 0, 10, 0, 'A', 2), s(0, 0, 5, 0, 'A', 0), s(10, 0, 15, 0, 'A', 1), s(15, 0, 20, 0, 'B', 3)];
    const out = oneShop(l, 18);
    expect(out.map((o) => o.named)).toEqual([true, false, false, true]);
    expect(out.map((o) => o.canvas)).toEqual([2, 2, 2, 3]);
  });
  it('is another shop round a corner, or over the road', () => {
    const out = oneShop([s(0, 0, 5, 0, 'A', 0), s(5, 0, 5, 5, 'A', 1), s(5, 0, 0, 0, 'A', 3)], 18);
    expect(out.map((o) => o.named)).toEqual([true, true, true]);
    expect(out.map((o) => o.canvas)).toEqual([0, 1, 3]);
  });
  it('a ring of walls ends', () => {
    expect(oneShop([s(0, 0, 0.1, 0, 'A', 0), s(0.1, 0, 0, 0.01, 'A', 1)], 18)).toHaveLength(2);
  });
  it('the baked map is so', () => {
    for (const n of [nav] as unknown as { shops: NavShop[] }[]) {
      const out = oneShop(n.shops, 18);
      expect(n.shops.filter((q, i) => q[6] !== out[i]!.canvas)).toHaveLength(0);
    }
  });
});
