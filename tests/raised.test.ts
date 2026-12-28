import { describe, expect, it } from 'vitest';
import type { Prism } from '../scripts/lib/buildings';
import { clearShops } from '../scripts/lib/raised';
import { GROUND, KERB } from '../src/map/frontGrid';

// GFX-MAP, step 281: storeys mapped "from the first floor up" began at 3 m, over the board of the shop below them (4.12 m to its top).
describe('storeys over a shop', () => {
  const box = (id: number, y0: number, y1: number, x = 0): Prism => ({ id, outer: [[x, 0], [x + 10, 0], [x + 10, 10], [x, 10]], holes: [], y0, y1, tags: {} });
  const lifted = (...p: Prism[]): number[] => {
    clearShops(p);
    return p.map((q) => q.y0);
  };
  const top = KERB + GROUND;
  it('begin where its storey ends', () => expect(lifted(box(1, 0, 33), box(2, 3, 33))).toEqual([0, top]));
  it('and over a way through', () => expect(lifted(box(2, 3, 33))).toEqual([top]));
  it('but not off a lower house, which would leave them in the air', () => {
    expect(lifted(box(1, 0, 3), box(2, 3, 33))).toEqual([0, 3]);
    // (One that only stands beside it does not matter.)
    expect(lifted(box(1, 0, 3, 10), box(2, 3, 33))).toEqual([0, top]);
  });
  it('and nothing else moves', () => expect(lifted(box(1, 0, 12), box(2, 6, 12), box(3, 2.2, 12), box(4, 3, 4.5))).toEqual([0, 6, 2.2, 3]));
});
