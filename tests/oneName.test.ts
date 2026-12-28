import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { hung } from '../src/slice/hung';
import { readFileSync } from 'node:fs';
import { oneShop } from '../src/map/shopRuns';
import { GRAND_FASCIAS } from '../src/map/tiles';
import { ShopUnits } from '../src/map/shopUnits';
import type { NavShop } from '../src/map/types';
import { type Boarded, namesAlong, namesWhere, runAt, seenLengths } from '../src/slice/parade';
import { carriesOn } from '../src/slice/party';
import { type ShopSpec, shopfront } from '../src/slice/shops';

// Step 260: a shop built as two fronts had its name twice, side by side; a department store eight times. There were 526 such pairs.
describe('one shop, one name', () => {
  it('is over the middle of it, whatever it is in pieces of', () => {
    expect(namesAlong([2.9, 8.6], 18)).toEqual([false, true]);
    expect(namesAlong([8.1, 3.1], 18)).toEqual([true, false]);
    expect(namesAlong([5], 18)).toEqual([true]);
    expect(namesAlong([7, 7, 7], 18).filter(Boolean)).toHaveLength(1);
    expect(namesAlong([8.6, 8.6], 18).filter(Boolean)).toHaveLength(1);
  });
  it('and again where it is long', () => {
    const on = namesAlong(Array.from({ length: 8 }, () => 7.6), 18);
    expect(on.filter(Boolean)).toHaveLength(3);
    for (let i = 1; i < 8; i++) expect(on[i] && on[i - 1]).toBe(false);
  });
  // Step 272: near to, a shop's pieces were cut at other places than the bake's bays, and its name moved along as one came up.
  it('is where it was from far off, as many times as before', () => {
    const no = [false, false, false, false];
    expect(namesWhere([5, 5, 5], [false, false, true], 18)).toEqual([false, false, true]);
    expect(namesWhere([5, 5, 5], [true, false, true], 18).filter(Boolean)).toHaveLength(1);
    // None of its bays has it, or the piece that does is hidden: the middle.
    expect(namesWhere([5, 5, 5], [false, false, false], 18)).toEqual(namesAlong([5, 5, 5], 18));
    expect(namesWhere([5, 5, 0], [false, false, true], 18)).toEqual(namesAlong([5, 5, 0], 18));
    // A long one: each goes to its own nearest.
    expect(namesWhere([9, 9, 9, 9], [true, false, false, true], 18)).toEqual([true, false, false, true]);
    expect(namesWhere([9, 9, 9, 9], no, 18)).toEqual(namesAlong([9, 9, 9, 9], 18));
    expect(namesWhere([9, 9, 9, 9], [true, true, true, true], 18).filter(Boolean)).toHaveLength(2);
    // Never on two side by side, where it was not before.
    const long = namesWhere([7.6, 7.6, 7.6, 7.6, 7.6, 7.6], [false, true, true, false, true, true], 18);
    for (let i = 1; i < 6; i++) expect(long[i] && long[i - 1]).toBe(false);
  });
  it('the map says which bay that is', () => {
    const bay = (x: number, name: string): NavShop => [x, 0, x + 4.5, 0, 'books', name, 0];
    const units = new ShopUnits([bay(0, 'A'), bay(4.5, 'A'), bay(9, 'A'), bay(13.5, 'B')]);
    expect(units.saying([0, 0], [18, 0])).toEqual([{ name: 'A', at: 6.75 }, { name: 'B', at: 15.75 }]);
    expect(units.saying([8, 0], [18, 0])).toEqual([{ name: 'B', at: 7.75 }]);
    // Seen from behind it is another wall.
    expect(units.saying([18, 0], [0, 0])).toEqual([]);
  });
  it('nor does a palace say its name at every other window', () => {
    const nav = JSON.parse(readFileSync('public/assets/map/nav.json', 'utf8')) as { shops: NavShop[] };
    const palaces = nav.shops.filter((s) => GRAND_FASCIAS.some((g) => g === s[5]));
    const said = oneShop(nav.shops, GFX.fronts.parade.names).filter((o, i) => o.named && palaces.includes(nav.shops[i]!)).length;
    expect(palaces.length).toBeGreaterThan(600);
    expect(said / palaces.length).toBeLessThan(0.4);
  });
  it('every piece of a run finds the same run', () => {
    const fronts: Boarded[] = [
      { parts: [{ sign: 'A', length: 4 }, { sign: 'B', length: 3 }] },
      { parts: [{ sign: 'B', length: 8, says: true }] },
      { parts: [{ sign: 'B', length: 5 }, { sign: 'B', length: 3 }] },
    ];
    fronts[0]!.next = fronts[1];
    fronts[1]!.prev = fronts[0];
    fronts[1]!.next = fronts[2];
    fronts[2]!.prev = fronts[1];
    expect(runAt(fronts[0]!, 0)).toEqual({ lengths: [4], says: [false], at: 0 });
    expect(runAt(fronts[0]!, 1)).toEqual({ lengths: [3, 8, 5, 3], says: [false, true, false, false], at: 0 });
    expect(runAt(fronts[1]!, 0)).toEqual({ lengths: [3, 8, 5, 3], says: [false, true, false, false], at: 1 });
    expect(runAt(fronts[2]!, 1)).toEqual({ lengths: [3, 8, 5, 3], says: [false, true, false, false], at: 3 });
  });
  it('a ring of them ends', () => {
    const a: Boarded = { parts: [{ sign: 'A', length: 4 }] };
    a.next = a.prev = a;
    expect(runAt(a, 0).lengths.length).toBeLessThan(100);
  });
  it('the rest has its board, and nothing on it', () => {
    const spec: ShopSpec = { id: 'x', paint: 1, accent: 2, sign: 'sg:X', goods: 'books', door: 0.5, lights: 3, riser: 0.5 };
    const names = (s: ShopSpec): string[] => {
      const k = new Kit();
      k.lean = true;
      shopfront(k, 5, s, new Rng(1));
      return k.pack(false).map((p) => p.name);
    };
    expect(names(spec)).toContain('sg:X');
    expect(names({ ...spec, blank: true })).not.toContain('sg:X');
    expect(GFX.fronts.parade.names).toBeGreaterThan(10);
  });

  // Step 264: and one way in, and one thing hung out over the street.
  const built = (make: (k: Kit) => void): Set<string> => {
    const k = new Kit();
    make(k);
    return new Set(k.pack(false).map((p) => p.name));
  };
  it('has its door under its name, and glass from end to end in the rest', () => {
    for (const goods of ['books', 'restaurant', 'barber', 'rails', 'pub'] as const) {
      const spec: ShopSpec = { id: 'x', paint: 1, accent: 2, sign: 'sg:X', goods, door: 0.5, lights: 3, riser: 0.5 };
      const make = (s: ShopSpec) => built((k) => shopfront(k, 6, s, new Rng(1)));
      expect(make(spec).has('mosaic')).toBe(true);
      expect(make({ ...spec, blank: true }).has('mosaic'), goods).toBe(false);
      expect(make({ ...spec, blank: true }).has('glass')).toBe(true);
    }
  });
  it('hangs its sign or its pole there too', () => {
    const spec: ShopSpec = { id: 'x', paint: 1, accent: 2, sign: 'sg:X', goods: 'barber', door: 0.5, lights: 3, riser: 0.5 };
    const make = (s: ShopSpec) => built((k) => hung(k, 6, s));
    expect(make(spec).has('barberPole')).toBe(true);
    expect(make({ ...spec, blank: true }).has('barberPole')).toBe(false);
    expect(make({ ...spec, goods: 'pub' }).has('swing')).toBe(true);
    expect(make({ ...spec, goods: 'pub', blank: true }).has('swing')).toBe(false);
    expect(make({ ...spec, goods: 'pub', blank: true }).has('hungLeaf')).toBe(true);
  });
  it("the part of a front that is the corner shop's says its name, unless the front is that shop too (step 272)", () => {
    const spec: ShopSpec = { id: 'x', paint: 1, accent: 2, sign: 'sg:X', goods: 'books', door: 0.5, lights: 3, riser: 0.5 };
    const names = (next: string, own: Partial<ShopSpec> = {}): string[] => {
      const k = new Kit();
      const out: string[] = [];
      const add = k.add.bind(k);
      k.add = ((name: string, ...rest: unknown[]) => {
        if (name.startsWith('sg:')) out.push(name);
        return (add as (...a: unknown[]) => void)(name, ...rest);
      }) as typeof k.add;
      shopfront(k, 9, { ...spec, ...own, trim: [3.6, 0], wing: [{ ...spec, sign: next }, null] }, new Rng(1));
      return out.sort();
    };
    expect(names('sg:Y')).toEqual(['sg:X', 'sg:Y']);
    expect(names('sg:X')).toEqual(['sg:X']);
    expect(names('sg:X', { blank: true })).toEqual([]);
    expect(names('sg:Y', { blank: true })).toEqual(['sg:Y']);
  });
  it('nobody who works there stands in the wall', () => {
    const at: number[] = [];
    const k = new Kit();
    k.somebody = (x: number) => void at.push(x);
    shopfront(k, 6, { id: 'x', paint: 1, accent: 2, sign: 'sg:X', goods: 'restaurant', door: 0.5, lights: 3, riser: 0.5, blank: true }, new Rng(1));
    expect(at.length).toBeGreaterThan(0);
    for (const x of at) expect(x > 0.5 && x < 5.5, `${x}`).toBe(true);
  });

  // Step 265: a front half behind another house had half its name, and its door in there too.
  it('a front half behind the next house has its name and its door on the half that is seen', () => {
    const spec: ShopSpec = { id: 'x', paint: 1, accent: 2, sign: 'sg:X', goods: 'books', door: 0.9, lights: 3, riser: 0.5, span: 0.4 };
    const across = (s: ShopSpec, mat: string): [number, number] => {
      const k = new Kit();
      const xs: number[] = [];
      const add = k.add.bind(k);
      k.add = ((name: string, g: THREE.BufferGeometry, ...rest: unknown[]) => {
        if (name === mat) for (let i = 0; i < g.getAttribute('position').count; i++) xs.push(g.getAttribute('position').getX(i));
        return (add as (...a: unknown[]) => void)(name, g, ...rest);
      }) as typeof k.add;
      const poly = k.poly.bind(k);
      k.poly = ((name: string, pts: readonly (readonly number[])[], ...rest: unknown[]) => {
        if (name === mat) for (const p of pts) xs.push(p[0]!);
        return (poly as (...a: unknown[]) => void)(name, pts, ...rest);
      }) as typeof k.poly;
      shopfront(k, 8, s, new Rng(1));
      return [Math.min(...xs), Math.max(...xs)];
    };
    const [a, b] = across({ ...spec, shown: [0, 4] }, 'mosaic');
    expect(a >= 0 && b <= 4).toBe(true);
    // (The board is drawn from the middle of the front.)
    const [p, q] = across({ ...spec, shown: [0, 4] }, 'sg:X');
    expect(q - p).toBeLessThan(4);
    expect((p + q) / 2).toBeCloseTo(2 + 0.17 - 4, 1);
    expect(across({ ...spec, shown: [0, 1.5] }, 'sg:X')[0]).toBe(Infinity);
  });
});

// Step 268: where two fronts of one shop lap, each took itself for the whole of it.
describe('the front that carries on from this one', () => {
  const at = (id: number, x0: number, x1: number, z = 0) => ({ id, a: [x0, z] as [number, number], b: [x1, z] as [number, number] });
  it('starts where it ends, or laps it', () => {
    expect(carriesOn(at(1, 0, 8), at(2, 8.1, 14))).toBeCloseTo(0.1);
    expect(carriesOn(at(1, 0, 8), at(2, 6, 14))).toBeCloseTo(2);
    expect(carriesOn(at(1, 0, 8), at(2, 6, 14, 0.5))).toBeCloseTo(2);
    expect(carriesOn(at(1, 0, 8), at(2, 6, 14, -0.5))).toBeCloseTo(2);
  });
  it('is not one before it, within it, round a corner, across a gap or well behind it', () => {
    expect(carriesOn(at(2, 6, 14), at(1, 0, 8))).toBeNull();
    expect(carriesOn(at(1, 0, 8), at(2, 2, 6))).toBeNull();
    expect(carriesOn(at(1, 0, 8), at(2, -1, 9))).toBeNull();
    expect(carriesOn(at(1, 0, 8), { id: 2, a: [8, 0], b: [8, 6] })).toBeNull();
    expect(carriesOn(at(1, 0, 8), at(2, 9, 14))).toBeNull();
    expect(carriesOn(at(1, 0, 8), at(2, 6, 14, 3))).toBeNull();
  });
  it('a piece is as long as what is seen of it, and one with no room for the name is passed over', () => {
    expect(seenLengths([{ from: 0, to: 4 }, { from: 4, to: 8 }], [[6, 8]], 2)).toEqual([4, 0]);
    expect(seenLengths([{ from: 0, to: 8 }], [[0, 3]], 2)).toEqual([5]);
    expect(seenLengths([{ from: 0, to: 8 }], [], 2)).toEqual([8]);
    expect(namesAlong([0, 5], 18)).toEqual([false, true]);
    expect(namesAlong([5, 0], 18)).toEqual([true, false]);
    // (Nothing to be seen of the whole of it: as it was.)
    expect(namesAlong([0], 18)).toEqual([true]);
  });
});
