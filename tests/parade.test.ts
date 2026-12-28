import { CANVASES } from '../src/map/canvases';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { ShopUnits } from '../src/map/shopUnits';
import { STAGE } from '../src/map/stage';
import type { NavData, NavShop } from '../src/map/types';
import { Kit } from '../src/slice/kit';
import { endShop, parade } from '../src/slice/parade';
import { type ShopSpec, shopfront } from '../src/slice/shops';

// GFX-MAP, step 152: nearly half of the town's shop fronts have two or three of the map's shops on them, and only the largest was built:
// a thousand shops were there from far off and gone as they came near.
const wall = (...l: [number, number, NavShop[4], string, number?][]): ShopUnits => new ShopUnits(l.map(([a, b, type, name, canvas]) => [a, 0, b, 0, type, name, (canvas ?? 0) as 0]));
const cut = (s: ShopUnits, l: number): [number, number, string | null][] | null => parade(s.along([0, 0], [l, 0]), l)?.map((p) => [p.from, p.to, p.name]) ?? null;

describe('a wall with more than one shop', () => {
  it('has each of them, from end to end, as the map has them', () => {
    expect(cut(wall([0, 4, 'cafe', 'LAPTOPS TOLERATED'], [4, 9, 'pub', 'THE CROOKED CROWN']), 9)).toEqual([[0, 4, 'LAPTOPS TOLERATED'], [4, 9, 'THE CROOKED CROWN']]);
    // Two bays of one shop are one shop; what the wall has only the end of is the next wall's.
    expect(cut(wall([-3, 1, 'bank', 'NOW ONLY AN APP'], [1, 5, 'cafe', 'LAPTOPS TOLERATED'], [5, 9, 'cafe', 'LAPTOPS TOLERATED'], [9, 13, 'pub', 'THE CROOKED CROWN']), 13)).toEqual([[0, 9, 'LAPTOPS TOLERATED'], [9, 13, 'THE CROOKED CROWN']]);
  });
  it('is one shop where there is no room for two, or it is one great house', () => {
    expect(cut(wall([0, 6, 'cafe', 'LAPTOPS TOLERATED']), 6)).toBeNull();
    expect(cut(wall([0, 6, 'cafe', 'LAPTOPS TOLERATED'], [6, 8, 'pub', 'THE CROOKED CROWN']), 8)).toBeNull();
    expect(cut(wall([0, 5, 'department', 'HART & CROWN'], [5, 10, 'department', 'WEST END HOUSE']), 10)).toBeNull();
    expect(cut(wall([0, 5, 'theatre', 'THE PALLADINO'], [5, 10, 'pub', 'THE CROOKED CROWN']), 10)).toBeNull();
  });
  it('knows which awning each has, as it is seen from far off', () => {
    const s = wall([0, 4, 'cafe', 'LAPTOPS TOLERATED', 3], [4, 9, 'pub', 'THE CROOKED CROWN']);
    expect(parade(s.along([0, 0], [9, 0]), 9)!.map((p) => p.canvas)).toEqual([3, 0]);
    expect(s.on([0, 0], [9, 0]).awning).toBe(3);
  });

  const spec = (sign: string, paint: number): ShopSpec => ({ id: 't_cafe', paint, accent: 0xffffff, sign, goods: 'shelves', door: 0.5, lights: 3, riser: 0.4 });
  const [one, two] = [spec('sg:ONE', 0x112233), spec('sg:TWO', 0x332211)];
  it('is built with a front, a name and a door for each, each in its own part', () => {
    const k = new Kit();
    shopfront(k, 9, { ...one, row: [{ from: 0, to: 4, shop: one }, { from: 4, to: 9, shop: two }] }, new Rng(1));
    const packed = k.pack(false);
    const span = (name: string): [number, number] => {
      const p = packed.find((q) => q.name === name)!.position;
      const xs = Array.from({ length: p.length / 3 }, (_, i) => p[i * 3]!);
      return [Math.min(...xs), Math.max(...xs)];
    };
    expect(span('sg:ONE')[1]).toBeLessThan(4.01);
    expect(span('sg:TWO')[0]).toBeGreaterThan(3.99);
    expect(span('sg:TWO')[1]).toBeLessThan(9.01);
  });
  it('shows the short wall at its corner the shop at that end', () => {
    const b = { ...one, row: [{ from: 0, to: 4, shop: one }, { from: 4, to: 9, shop: two }] };
    expect(endShop(b, 0).sign).toBe('sg:ONE');
    expect(endShop(b, 1).sign).toBe('sg:TWO');
    expect(endShop(two, 1)).toBe(two);
  });

  const NAV = `public/${STAGE.mapDir}/nav.json`;
  it.skipIf(!existsSync(NAV))('and the map says which awning', () => {
    const { shops } = JSON.parse(readFileSync(NAV, 'utf8')) as NavData;
    const seen = new Set(shops!.map((s) => s[6]));
    expect([...seen].sort((a, b) => a - b)).toEqual([0, ...CANVASES.map((_, i) => i + 1)]);
  });
});
