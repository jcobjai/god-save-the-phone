import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { ShopUnits } from '../src/map/shopUnits';
import type { NavShop } from '../src/map/types';
import { Kit } from '../src/slice/kit';
import { parade } from '../src/slice/parade';
import { readShop } from '../src/slice/readShop';
import { type ShopSpec, shopfront } from '../src/slice/shops';

// GFX-MAP, step 166: the arcades are ways through a block, and from near they were a shop like the next one, or a private house.
const wall = (...l: [number, number, NavShop[4], string][]): ShopUnits => new ShopUnits(l.map(([a, b, type, name]) => [a, 0, b, 0, type, name, 0]));
const cut = (s: ShopUnits, l: number): [number, number, string | null][] | null => parade(s.along([0, 0], [l, 0]), l)?.map((p) => [p.from, p.to, p.name]) ?? null;

describe('an arcade on a front', () => {
  it('is an arcade, whatever glass its neighbours have', () => {
    expect(readShop(new Map([['department', 9]]), new Map([['LANTERN ARCADE', 4], ['HART & CROWN', 9]]))).toEqual({ type: null, name: 'LANTERN ARCADE' });
    expect(readShop(new Map(), new Map([['MARKET ROW', 4]]))).toEqual({ type: null, name: 'MARKET ROW' });
  });
  it('has its own part of a wall with shops on it, a great house\'s too', () => {
    expect(cut(wall([0, 5, 'cafe', 'LAPTOPS TOLERATED'], [5, 10, null, 'CLOCK ARCADE']), 10)).toEqual([[0, 5, 'LAPTOPS TOLERATED'], [5, 10, 'CLOCK ARCADE']]);
    expect(cut(wall([0, 5, 'department', 'HART & CROWN'], [5, 10, null, 'LANTERN ARCADE']), 10)).toEqual([[0, 5, 'HART & CROWN'], [5, 10, 'LANTERN ARCADE']]);
  });

  const spec = (over: Partial<ShopSpec> = {}): ShopSpec => ({ id: 't_arcade', paint: 0x3a2416, accent: 0xe6c172, sign: 'sg:MARKET ROW', to: 'sg:TO BERWICK STREET', goods: 'arcade', door: 0.5, lights: 3, riser: 0.5, ...over });
  const made = (w: number, over: Partial<ShopSpec> = {}) => {
    const k = new Kit();
    k.lean = true;
    shopfront(k, w, spec(over), new Rng(1));
    return k.pack(false).map((p) => ({ name: p.name, at: Array.from({ length: p.position.length / 3 }, (_, i) => [p.position[i * 3]!, p.position[i * 3 + 1]!, p.position[i * 3 + 2]!] as const) }));
  };
  it('has a mouth to ride into: nothing in it at the street, from the ground to over a rider\'s head', () => {
    for (const w of [3.2, 4.6, 5.8, 9]) {
      const inMouth = made(w).filter((p) => p.name !== 'spill').flatMap((p) => p.at.filter(([x, y, z]) => Math.abs(x - w / 2) < 0.8 && y > 0.1 && y < 2.2 && z > -0.3));
      expect(inMouth, `${w} m`).toHaveLength(0);
    }
  });
  it('goes back into the block, no further than there is room for, and says what it is and where it comes out', () => {
    for (const depth of [1.6, 3, 4.2]) {
      const parts = made(4.8, { depth });
      const back = Math.min(...parts.flatMap((p) => p.at.map((v) => v[2])));
      expect(back).toBeGreaterThanOrEqual(-depth - 1e-3);
      expect(back).toBeLessThan(-depth + 0.1);
      for (const s of ['sg:MARKET ROW', 'sg:TO BERWICK STREET']) expect(parts.some((p) => p.name === s)).toBe(true);
    }
  });
  it('is only windows where the way in is on the next piece of its wall', () => {
    const parts = made(4, { to: undefined });
    expect(parts.some((p) => p.name === 'sg:MARKET ROW')).toBe(true);
    // Glass right across.
    const xs = parts.find((p) => p.name === 'glass')!.at.map((v) => v[0]);
    expect(Math.min(...xs)).toBeLessThan(0.5);
    expect(Math.max(...xs)).toBeGreaterThan(3.5);
    expect(Math.min(...parts.flatMap((p) => p.at.map((v) => v[2])))).toBeGreaterThan(-1);
  });
  it('has goods on shelves behind its shops\' fronts, not stripes on the wall (step 258)', () => {
    const at = made(4.8).filter((p) => p.name === 'shop').flatMap((p) => p.at);
    // Along the left wall, between the sill and the board, a metre and more in: the wall itself, and things standing out from it.
    const depths = new Set(at.filter(([x, y, z]) => x < 1.6 && y > 0.8 && y < 1.6 && z < -0.9 && z > -1.8).map(([x]) => x.toFixed(2)));
    expect(depths.size).toBeGreaterThan(12);
  });
  it('comes out in a street, not in a white light (step 258)', () => {
    const k = new Kit();
    k.lean = true;
    shopfront(k, 4.8, spec({ depth: 3 }), new Rng(1));
    const p = k.pack(false).find((q) => q.name === 'shop')!;
    const seen = new Set<string>();
    for (let i = 0; i < p.position.length / 3; i++) if (p.position[i * 3 + 2]! < -2.96 && Math.abs(p.position[i * 3]! - 2.4) < 0.8) seen.add([0, 1, 2].map((c) => p.color[i * 3 + c]!.toFixed(2)).join());
    expect(seen.size).toBeGreaterThan(6);
  });
  it('costs no more than a shop does', () => {
    expect(made(4.8).reduce((n, p) => n + p.at.length / 3, 0)).toBeLessThan(7500); // (Other shops this wide: 5,600 to 12,000.)
  });
});
