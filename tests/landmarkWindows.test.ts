import { describe, expect, it } from 'vitest';
import type { Building } from '../src/slice/front';
import { LOOKS, signed } from '../src/slice/signature';

// GFX-MAP, step 375: a landmark took a stone wall in place of the brick house the map had there, and kept that house's red bricks over its windows.
const house = { a: [0, 0], b: [9, 0], h: 18, wall: 'brickStock', wallColor: 0xffffff, trim: 'portland', trimColor: 0xe2dac8, bays: 4, storeys: 3, winW: 1.1, quoins: false, giant: false, bands: false, boxes: false, top: 'none', win: { dress: 'flat', panes: [3, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xe2dac8, arch: 0xb0563a }, shop: { id: 't_x', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 } } as unknown as Building;
const ctx = { mats: new Map(), sign: () => 'paint' } as never;
describe('a landmark', () => {
  for (const id of Object.keys(LOOKS))
    it(`${id} has bricks over its windows only in a brick wall`, () => {
      for (const dress of ['flat', 'arch', 'pediment'] as const)
        for (const main of [true, false]) {
          const b = signed({ ...house, win: { ...house.win, dress } }, { a: [0, 0], b: [9, 0], h: 18, length: 9, sig: { id, main, n: 0 } } as never, ctx);
          if (!/brick|terracotta/.test(b.wall)) expect(['flat', 'arch'], b.wall).not.toContain(b.win.dress);
          else if (dress !== 'pediment' && b.wall === house.wall) expect(b.win.dress).toBe(dress);
        }
    });
});
