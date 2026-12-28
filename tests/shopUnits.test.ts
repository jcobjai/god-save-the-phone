import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CityContext, type Prism, emitBuildings } from '../scripts/lib/buildings';
import { MeshBuilder } from '../scripts/lib/glb';
import { SHOP_ROWS, SHOP_TYPE_IDS } from '../src/map/shops';
import { ShopUnits, nameOn, tileOf } from '../src/map/shopUnits';
import { STAGE } from '../src/map/stage';
import { GRAND_FASCIAS } from '../src/map/tiles';
import { VENUE_ROWS } from '../src/map/venues';
import type { NavData, NavShop } from '../src/map/types';

// GFX-MAP, step 101: which shop is where was worked out from the triangles of the baked shopfronts, which had to be many for it.
const row: NavShop[] = [
  [0, 0, 5, 0, 'cafe', 'LAPTOPS TOLERATED', 0],
  [5, 0, 10, 0, 'pub', 'THE CROOKED CROWN', 1],
  [10, -0.1, 0, -0.1, 'bank', 'NOW ONLY AN APP', 0],
];
// Step 274: a side wall that no street was found for was blank from far off, and near to it had the shop from round the corner.
describe('a shop goes on round the corner from far off too', () => {
  const block: Prism = { id: 7, outer: [[0, 0], [12, 0], [12, 12], [0, 12]], holes: [], y0: 0, y1: 12, tags: { building: 'retail', shop: 'books' } };
  /** The front is on a street to the south (n < 0); to the east only a lane. */
  const bake = (lane: boolean, close = !lane, gap = 1.5): { corner: NavShop; more: NavShop[] } => {
    const wall: Prism = { ...block, id: 8, outer: [[12 + gap, 0], [18, 0], [18, 12], [12 + gap, 12]], tags: { building: 'church' } };
    const ctx = new CityContext(close ? [block, wall] : [block], [{ pts: [[-40, -6], [60, -6]], halfWidth: 3, name: 'Greek Street' }]);
    const run = (): NavShop[] => emitBuildings([block], ctx, () => new MeshBuilder('t')).shops;
    const first = run();
    ctx.wrap(first, lane ? [{ pts: [[24, -40], [24, 40]], halfWidth: 2, name: '' }] : []);
    const all = run();
    expect(all.slice(0, first.length)).toEqual(first);
    return { corner: first.find((s) => Math.hypot(s[2] - 12, s[3]) < 0.1)!, more: all.slice(first.length).filter((s) => s[0] > 11 && s[2] > 11) };
  };
  it('on the wall that looks on a road, as the same shop', () => {
    const { corner, more } = bake(true);
    expect(more.length).toBeGreaterThan(0);
    for (const s of more) {
      expect(s[0]).toBeCloseTo(12, 1);
      expect(s[2]).toBeCloseTo(12, 1);
      expect(s.slice(4, 6)).toEqual(corner.slice(4, 6));
      expect(s[6]).toBe(0);
    }
  });
  it('and not on one that looks on none, unless there is open ground before it', () => {
    expect(bake(false).more).toEqual([]);
    expect(bake(false, false).more.length).toBeGreaterThan(0);
  });
  // Step 278: near to, an alley as wide as a door and a half had its shops, and from its mouth it was blank.
  it('and down an alley one can ride', () => expect(bake(false, true, 2.5).more.length).toBeGreaterThan(0));
  it('and on to the flats next door, but not to a church', () => {
    const next = (building: string): number => {
      const side: Prism = { ...block, id: 9, outer: [[12, 0], [24, 0], [24, 12], [12, 12]], tags: { building } };
      const shops: NavShop[] = [[24, 0, 24, 8, 'books', 'LANTERN BOOKS', 0]];
      const ctx = new CityContext([side], []);
      ctx.wrap(shops, []);
      return emitBuildings([side], ctx, () => new MeshBuilder('t')).shops.length;
    };
    expect(next('apartments')).toBeGreaterThan(0);
    expect(next('church')).toBe(0);
  });
  // Step 279: a corner cut off in two short lengths, or partly behind next door, is one wall near to, and was looked at length by length in the bake.
  const wings = (...houses: Prism[]): NavShop[] => {
    const ctx = new CityContext(houses, [{ pts: [[-40, -6], [60, -6]], halfWidth: 3, name: 'Greek Street' }]);
    const run = (): NavShop[] => emitBuildings(houses, ctx, () => new MeshBuilder('t')).shops;
    ctx.wrap(run(), []);
    return run().filter((s) => s[7]);
  };
  const from = (s: NavShop, e: number, n: number): number => Math.min(Math.hypot(s[0] - e, s[1] + n), Math.hypot(s[2] - e, s[3] + n));
  it('and on a corner cut off in two short lengths', () => {
    const got = wings({ ...block, outer: [[0, 0], [9, 0], [10.4, 1.6], [12, 3], [12, 12], [0, 12]] }).filter((s) => from(s, 9, 0) < 0.1);
    expect(got).toHaveLength(1);
    expect(from(got[0]!, 12, 3)).toBeLessThan(0.1);
  });
  it('and on as much of a wall as next door leaves to be seen', () => {
    const next: Prism = { ...block, id: 8, outer: [[12, 7], [16, 7], [16, 12], [12, 12]], tags: { building: 'church' } };
    const got = wings(block, next).filter((s) => from(s, 12, 0) < 0.1);
    expect(got).toHaveLength(1);
    expect(Math.hypot(got[0]![2] - got[0]![0], got[0]![3] - got[0]![1])).toBeCloseTo(7, 0);
    // (Where next door stands before the middle of it, the town takes it for a wall between houses.)
    const more: Prism = { ...next, outer: [[12, 2.4], [16, 2.4], [16, 12], [12, 12]] };
    expect(wings(block, more).filter((s) => from(s, 12, 0) < 0.1)).toEqual([]);
  });
  it('but not round a second one', () => {
    const wing: NavShop = [10, 0, 10, 8, 'pub', 'THE CROOKED CROWN', 0, 1];
    const on = (s: NavShop[]): number => new ShopUnits(s).on([10, 8], [2, 8], true).boards.size;
    expect(on([[10, 0, 10, 8, 'pub', 'THE CROOKED CROWN', 0]])).toBe(1);
    expect(on([wing])).toBe(0);
    // It is a shop on its own wall like any other.
    expect(new ShopUnits([wing]).on([10, 0], [10, 8]).boards.size).toBe(1);
  });
  it('with the tile its name is on', () => {
    for (const n of [...GRAND_FASCIAS, VENUE_ROWS[5]!.name, SHOP_ROWS[0]!.name, SHOP_ROWS.at(-1)!.name]) {
      const t = tileOf(n)!;
      expect(nameOn(t.tile, t.row)).toBe(n);
    }
    expect(tileOf('NOBODY')).toBeNull();
  });
});

describe('the shops of the map', () => {
  it('are those on a wall that face its way, by how much of it they take', () => {
    const got = new ShopUnits(row).on([1, 0], [7, 0]);
    expect([...got.glass]).toEqual([['cafe', 4], ['pub', 2]]);
    expect([...got.boards]).toEqual([['LAPTOPS TOLERATED', 4], ['THE CROOKED CROWN', 2]]);
    expect(got.awning).toBe(1);
    expect(new ShopUnits(row).on([1, 0], [4, 0]).awning).toBe(0);
    expect([...new ShopUnits(row).on([8, -0.1], [2, -0.1]).glass]).toEqual([['bank', 6]]);
  });
  it('and not those round the corner, on the next street, or only touching', () => {
    const s = new ShopUnits(row);
    expect(s.on([10, 0], [10, 8]).glass.size).toBe(0);
    expect(s.on([0, 3], [10, 3]).glass.size).toBe(0);
    expect(s.on([-6, 0], [0.1, 0]).glass.size).toBe(0);
  });
  it('or go on round a corner of the building, the nearer one', () => {
    const s = new ShopUnits(row);
    expect([...s.on([10.1, 0], [10.1, -8], true).boards]).toEqual([['THE CROOKED CROWN', 1]]);
    expect(s.on([10, 3], [10, -8], true).glass.size).toBe(0);
    // The shop next door is another shop.
    expect(s.on([10, 0], [18, 0], true).glass.size).toBe(0);
    expect([...s.on([0, 0], [6, 0], true).glass.keys()]).toEqual(['cafe', 'pub']);
  });
  it('and can be asked for by a place in front of them', () => {
    const s = new ShopUnits(row);
    expect(s.at(3, 0.6, 1)).toBe(true);
    expect(s.at(3, 2.6, 1)).toBe(false);
    expect(s.at(-3, 0, 1)).toBe(false);
  });
  it('are named by their boards', () => {
    expect(nameOn('fascia_grand', 1)).toBe(GRAND_FASCIAS[1]);
    expect(nameOn('board_0', 2)).toBe(SHOP_ROWS[2]!.name);
    expect(nameOn('venue_1', 1)).toBe(VENUE_ROWS[5]!.name);
    expect(nameOn('front_arcade', 0)).toBeNull();
  });
  it('are told by the bake, each along its own piece of wall, and drawn there for few triangles', () => {
    const p: Prism = { id: 7, outer: [[0, 0], [20, 0], [20, 12], [0, 12]], holes: [], y0: 0, y1: 12, tags: { building: 'retail', 'building:levels': '4' } };
    const b = new MeshBuilder('t');
    const st = emitBuildings([p], new CityContext([p], [{ pts: [[-50, -8], [70, -8]], halfWidth: 4, name: 'Oxford Street' }]), () => b);
    expect(st.shops).toHaveLength(st.shopUnits);
    expect(st.shops.reduce((s, u) => s + Math.hypot(u[2] - u[0], u[3] - u[1]), 0)).toBeCloseTo(20, 0);
    // It faces south, towards the street: +z.
    for (const [x0, , x1] of st.shops) expect(x1).toBeGreaterThan(x0);
    const names = new Set(SHOP_ROWS.map((r) => r.name).concat(GRAND_FASCIAS));
    for (const u of st.shops) {
      expect(SHOP_TYPE_IDS).toContain(u[4]);
      expect(names.has(u[5]!)).toBe(true);
    }
    expect(b.triangleCount / st.shopUnits).toBeLessThan(70);
  });

  const NAV = `public/${STAGE.mapDir}/nav.json`;
  it.skipIf(!existsSync(NAV))('are all on the map', () => {
    expect((JSON.parse(readFileSync(NAV, 'utf8')) as NavData).shops!.length).toBeGreaterThan(1500);
  });
});
