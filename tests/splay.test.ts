import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { GFX } from '../src/config';
import { type Building, RETURN, building } from '../src/slice/front';
import { behindWindow, indoorReach } from '../src/slice/rooms';
import { Kit } from '../src/slice/kit';
import { mateOf, splayOf, splays, tallSplays } from '../src/slice/splay';

// GFX-MAP, step 136: no wall under 3 m was ever rebuilt, so a rounded or cut-off corner, made of short ones, stood as a
// bare baked drum at every other junction.
const house = (over: Partial<Building> = {}): Building => ({
  a: [0, 0], b: [8, 0], h: 16, wall: 'brickStock', wallColor: 0xffffff, trim: 'portland', trimColor: 0xf0e8d6, bays: 4, storeys: 3, winW: 1.1, top: 'dentil', bands: true, quoins: true, giant: true, boxes: true, caps: [true, true],
  win: { dress: 'flat', panes: [3, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xffffff } as Building['win'],
  shop: { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 }, ...over,
});
const shop = house({ shop: { id: 't_cafe', paint: 0x224433, accent: 0xe0c070, sign: 'sgX', goods: 'cakes', door: 0.5, lights: 3, riser: 0.6, awning: { a: 1, b: 2, drop: 0.5 } } });
const office = house({ wall: 'concrete', office: { kind: 'frame', bays: 4, storeys: 4, tint: 0xcccccc, metal: 0x333333, panel: 0x556677 }, shop: house().shop });
const made = (w: number, b: Building): { m: string; b: THREE.Box3; n: number }[] => {
  const k = new Kit();
  k.lean = true;
  building(k, w, b, new Rng(3));
  return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) =>
    l.map((g) => ({ m, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute), n: (g.index?.count ?? g.getAttribute('position').count) / 3 })),
  );
};
const at = (mate: Building, w: number): Building => splayOf(mate, [8, 0], [8 + w, 0.5], w);

describe('which short walls are built', () => {
  // Step 323: a building whose ground floor and storeys are two volumes on the map was taken for a shed, by the height of its ground floor.
  const ring = [0, 0, 10, 0, 11.4, 1.4, 11.4, 10, 0, 10];
  it('is asked of the whole height that stands there, not of the volume at the ground', () => {
    expect(tallSplays(ring, () => 11.3).map((s) => s.i)).toEqual([1]);
    expect(tallSplays(ring, () => 3.8)).toEqual([]);
    // Step 324: a round corner in small pieces is one too; a lone small step in a wall is not.
    const round = [0, 0, 10, 0, 10.7, 0.2, 11.2, 0.7, 11.4, 1.4, 11.4, 10, 0, 10];
    expect(tallSplays(round, () => 12).map((s) => s.i)).toEqual([1, 2, 3]);
    expect(tallSplays([0, 0, 10, 0, 10.7, 0.2, 11.4, 10, 0, 10], () => 12)).toEqual([]);
    const asked: number[][] = [];
    tallSplays(ring, (x, z) => (asked.push([x, z]), 12));
    expect(asked[0]![0]).toBeCloseTo(10.7, 3);
    expect(asked[0]![1]).toBeCloseTo(0.7, 3);
  });
});

describe('a short wall at a corner', () => {
  it('is the same building as the front beside it: its stone, its floors, its cornice, and none of its ornaments', () => {
    for (const mate of [house(), shop, office]) {
      const s = at(mate, 2);
      expect([s.wall, s.wallColor, s.h, s.storeys, s.top, s.trim]).toEqual([mate.wall, mate.wallColor, mate.h, mate.storeys, mate.top, mate.trim]);
      expect([s.boxes, s.giant, s.quoins, s.splay]).toEqual([false, false, false, true]);
      expect(s.shop.awning).toBeUndefined();
      // As plain data, since a worker builds it.
      expect(JSON.parse(JSON.stringify(s)).splay).toBe(true);
    }
  });
  it('of a round tower with no front of its own is as high as the tower, and has the floors that go in it', () => {
    for (const mate of [house(), office]) {
      const s = splayOf(mate, [0, 0], [2, 0], 2, 9);
      expect(s.h).toBe(9);
      expect(s.office ? s.office.storeys : s.storeys).toBe(1);
      expect(Math.max(...made(2, s).map((p) => p.b.max.y))).toBeLessThan(9.2);
      // Step 506: and all of them where it stands higher than the house beside it.
      const high = splayOf(mate, [0, 0], [2, 0], 2, 24);
      expect(high.office ? high.office.storeys : high.storeys).toBeGreaterThan(mate.storeys);
      expect(Math.max(...made(2, high).map((p) => p.b.max.y))).toBeGreaterThan(23.5);
      expect(splayOf({ ...mate, h: 14 }, [0, 0], [2, 0], 2, 14.3).h).toBe(14);
    }
  });
  it('has windows level with the front\'s where it is wide enough for one, and is wall where it is not', () => {
    const glass = (w: number, b: Building): number[] => made(w, b).filter((p) => p.m.toLowerCase().includes('glass') && p.b.min.y > 4.2).map((p) => +p.b.min.y.toFixed(2));
    const front = new Set(glass(8, house()));
    const splay = glass(2, at(house(), 2));
    expect(new Set(splay).size).toBeGreaterThanOrEqual(3);
    for (const y of splay) expect([...front].some((q) => Math.abs(q - y) < 0.25), String(y)).toBe(true);
    // Step 610: a narrow one has a narrow window: 400 of these stood as bare strips of wall up to the roof.
    expect(new Set(glass(1.3, at(house(), 1.3))).size).toBe(new Set(splay).size);
    for (const w of [GFX.splay.window, 1.3, 1.5]) {
      const slim = at(house(), w);
      expect(slim.winW).toBeGreaterThanOrEqual(0.44);
      expect(slim.win.panes[0]).toBeLessThan(house().win.panes[0]);
      for (const p of made(w, slim).filter((q) => q.m.toLowerCase().includes('glass'))) expect(p.b.min.x > 0.2 && p.b.max.x < w - 0.2).toBe(true);
    }
    expect(at(house(), 2).win.panes).toEqual(house().win.panes);
    expect(glass(1, at(house(), 1))).toEqual([]);
    // Beside a shop its foot stays stone: too narrow for the shop's glass, and nobody lives down there.
    expect(made(1.3, at(shop, 1.3)).filter((p) => p.m.toLowerCase().includes('glass') && p.b.max.y < 4)).toEqual([]);
  });
  it('is a shop\'s window beside a shop, in its paint, and lit', () => {
    const parts = made(2.2, at(shop, 2.2)).filter((p) => p.b.max.y < 4.2);
    expect(parts.some((p) => p.m === 'glass')).toBe(true);
    expect(parts.some((p) => p.m === 'roomLit' || p.m === 'shop')).toBe(true);
  });
  // Step 255: many a London corner shop has its door there.
  it('has the shop\'s door at some corners, where the wall is wide enough, meets the shop\'s own front and it is a trade that has one', () => {
    const n = 400;
    const doors = (mate: Building, w: number, gap = 0): number =>
      Array.from({ length: n }, (_, i) => splayOf({ ...mate, a: [i * 11, 0], b: [i * 11 + 8, 0] }, [i * 11 + 8 + gap, 0], [i * 11 + 8 + gap + w, 0.5], w)).filter((s) => s.shop.corner).length / n;
    expect(doors(shop, 2.2)).toBeGreaterThan(GFX.splay.share - 0.1);
    expect(doors(shop, 2.2)).toBeLessThan(GFX.splay.share + 0.1);
    expect(doors(shop, GFX.splay.door - 0.05)).toBe(0);
    expect(doors(shop, 2.2, 1)).toBe(0);
    expect(doors(house(), 2.2)).toBe(0);
    expect(doors(house({ shop: { ...shop.shop, goods: 'boarded' } }), 2.2)).toBe(0);
  });
  it('a door there is a way in: nothing across it at knee height up to the door set back, and lit behind', () => {
    const s = at(shop, 2.2);
    const parts = made(2.2, { ...s, shop: { ...s.shop, corner: true } }).filter((p) => p.b.min.y < 0.8 && p.b.max.y > 0.4);
    const inWay = parts.filter((p) => p.b.min.x < 1.35 && p.b.max.x > 0.85 && p.b.max.z > -0.55);
    expect(inWay).toEqual([]);
    expect(parts.some((p) => p.m === 'shop' && p.b.max.z < -0.7)).toBe(true);
  });
  it('covers its wall from the pavement to the coping, and keeps to it', () => {
    for (const mate of [house(), shop, office])
      for (const w of [GFX.splay.least, 1.7, 2.9]) {
        const parts = made(w, at(mate, w));
        const all = parts.reduce((q, p) => q.union(p.b), new THREE.Box3());
        expect(all.min.y).toBeLessThan(0.05);
        expect(all.max.y).toBeGreaterThan(15.8);
        // (The cornice and the shop's own reach a little further, to meet the next one's round the bend.)
        expect(all.min.x).toBeGreaterThan(-0.3);
        expect(all.max.x).toBeLessThan(w + 0.3);
        expect(Math.max(...parts.filter((p) => p.b.min.y < 2.2).map((p) => p.b.max.z))).toBeLessThan(0.5);
        expect(parts.reduce((n, p) => n + p.n, 0)).toBeLessThan(7000);
      }
  });
});

describe('which walls are short ones at a corner', () => {
  // A block with its south-east corner rounded in four, and a step of a hand's width in its west side.
  const ring: number[] = [0, 0, 20, 0, 21.6, 0.6, 22.8, 1.8, 23.4, 3.4, 23.4, 20, 0, 20, 0, 10, 0.4, 10];
  it('those long enough to be worth it, and not the ones too long to be left out before', () => {
    const got = splays(ring);
    expect(got.map((s) => s.i)).toEqual([1, 2, 3]);
    for (const s of got) expect(s.length).toBeGreaterThanOrEqual(GFX.splay.least);
  });
  it('goes with the nearest front of its own building that is really there', () => {
    const f = (a: [number, number], b: [number, number], over: object = {}) => ({ a, b, party: false, side: false, podium: false, ...over });
    const s = { a: [20, 0] as const, b: [21.6, 0.6] as const };
    const near = f([10, 0], [20, 0]);
    const far = f([23.4, 3.4], [23.4, 12]);
    expect(mateOf(s, [far, near])).toBe(near);
    expect(mateOf(s, [far, f([10, 0], [20, 0], { party: true })])).toBe(far);
    expect(mateOf(s, [f([10, 0], [20, 0], { podium: true }), f([60, 0], [70, 0])])).toBeNull();
  });
});

describe('step 285: the open end of a short wall', () => {
  /** How far back what stands right at its far end goes, over the shop (m). */
  const drawn = (caps: [boolean, boolean], reach?: [number, number]): number[] =>
    [house(), office].flatMap((mate) => made(2.2, { ...at(mate, 2.2), caps, over: reach, returns: reach }).filter((p) => p.b.min.x > 1.9 && p.b.max.y > 9 && p.b.min.z < -0.5).map((p) => -p.b.min.z));

  it('is closed by a wall going back, as the end of a front is', () => {
    expect(drawn([false, false])).toEqual([]);
    expect(drawn([true, false])).toEqual([]);
    const both = drawn([false, true]);
    expect(both).toHaveLength(2);
    for (const z of both) expect(z).toBeCloseTo(RETURN, 1);
  });

  it('comes no further back than there is building', () => {
    for (const z of drawn([false, true], [3.2, 1.5])) expect(z).toBeCloseTo(1.5, 1);
    // A building 2 m deep behind a wall along x (the street is at z > 0).
    const inside = (x: number, z: number): boolean => x > 0 && x < 5 && z < 0 && z > -2;
    expect(indoorReach({ a: [0, 0], b: [5, 0] }, 1, inside, 3.2)).toBeCloseTo(1.9, 1);
    expect(indoorReach({ a: [0, 0], b: [5, 0] }, 0, () => true, 3.2)).toBe(3.2);
  });
});

// Step 323: at a sharp corner a room behind the window came out through the next front's glass, a flat panel of colour.
describe('a short wall with nothing behind it', () => {
  it('knows how far in its window could have a room', () => {
    // A corner of 45 degrees, the short wall across its point.
    const inside = (x: number, z: number): boolean => z < 0 && x > 0 && x < 2 + z * 1.2;
    expect(behindWindow({ a: [0, 0], b: [2, 0] }, 1, inside)).toBeLessThan(0.6);
    expect(behindWindow({ a: [0, 0], b: [2, 0] }, 1, (_, z) => z < 0)).toBeGreaterThanOrEqual(GFX.room.window);
  });
  it('has its windows walled up: their stone still round them, no glass and no room', () => {
    for (const mate of [house(), shop]) {
      const parts = made(2, { ...at(mate, 2), blind: true });
      const over = parts.filter((p) => p.b.min.y > 4);
      expect(over.some((p) => p.m === 'paneGlass')).toBe(false);
      expect(parts.some((p) => p.m === 'room' || p.m === 'glass')).toBe(false);
      expect(made(2, at(mate, 2)).some((p) => p.m === 'paneGlass')).toBe(true);
      expect(over.filter((p) => p.m === 'portland').length).toBeGreaterThan(6);
      expect(Math.min(...parts.map((p) => p.b.min.z))).toBeGreaterThan(-0.6);
    }
  });
});

// Step 360: no deeper than what is behind it lets it be.
describe('a shop at a corner with little behind it', () => {
  const s = at(shop, 2.2);
  const deep = (niche: number | undefined, corner?: true): number => Math.min(...made(2.2, { ...s, shop: { ...s.shop, niche, corner } }).filter((p) => p.b.max.y < 3.1 && p.m === 'shop').map((p) => p.b.min.z), 0);
  const door = (niche: number | undefined): boolean => made(2.2, { ...s, shop: { ...s.shop, niche, corner: true } }).some((p) => p.m === 'mosaic' || (p.m === 'brass' && p.b.max.z < -0.5));
  it('has its door only where one can stand behind it', () => {
    expect(door(undefined)).toBe(true);
    expect(door(1)).toBe(true);
    expect(door(0.8)).toBe(false);
  });
  it('is as bright as the shop round the corner, and not as a room upstairs', () => {
    for (const corner of [true, undefined] as const) expect(made(2.2, { ...s, shop: { ...s.shop, corner } }).filter((p) => p.m === 'roomLit' && p.b.max.y < 3.1)).toEqual([]);
  });
  it('and nothing beyond that', () => {
    expect(deep(undefined, true)).toBeLessThan(-1.1);
    expect(deep(1, true)).toBeGreaterThan(-1);
    expect(deep(undefined)).toBeLessThan(-0.6);
    expect(deep(0.45)).toBeGreaterThan(-0.45);
    // Too little for anything: a painted board, no glass.
    expect(deep(0.3)).toBe(0);
    expect(made(2.2, { ...s, shop: { ...s.shop, niche: 0.3 } }).some((p) => p.b.min.z < -0.3 && p.b.max.y < 3 && p.b.min.y > 0.5)).toBe(false);
  });
  // Step 408: one thin frame on a flat board as broad as a van, in the board's own colour.
  it('is panelled across, with something of the shop\'s own framed on it and a lamp over that', () => {
    const at = (w: number, goods: Building['shop']['goods']) => made(w, { ...s, shop: { ...s.shop, goods, niche: 0.3 } }).filter((p) => p.b.max.y < 3.1);
    const fields = (w: number): number => at(w, 'cakes').filter((p) => p.m === 'paint' && p.b.max.z > 0.06 && p.b.max.z < 0.12 && p.b.max.x - p.b.min.x > 0.2 && p.b.max.y - p.b.min.y > 0.35).length;
    expect(fields(2.8)).toBeGreaterThanOrEqual(5);
    expect(fields(2.8)).toBeGreaterThan(fields(1.6));
    for (const goods of ['cakes', 'bar', 'books', 'tattoo'] as const) {
      const l = at(2.8, goods);
      const sheet = l.find((p) => p.m === 'prints')!;
      expect(sheet, goods).toBeDefined();
      expect(sheet.b.max.y - sheet.b.min.y).toBeGreaterThan(0.6);
      expect(l.some((p) => p.m === 'brass' && p.b.min.y > sheet.b.max.y && p.b.max.z > 0.12)).toBe(true);
    }
    // A dressmaker's has a price list, as before.
    expect(at(2.8, 'rails').some((p) => p.m === 'prints')).toBe(false);
  });
  // Step 502: over the pavement on posts, its wall came down past its own foot, into the arches; and so did its returns at a free end.
  it('hangs nothing below its foot where there is nothing under it', () => {
    for (const mate of [house(), office]) for (const above of [5, 6.4]) {
      const parts = made(3, { ...at(mate, 3), h: 17, above, roofed: 'air', caps: [true, true] });
      expect(Math.min(...parts.map((p) => p.b.min.y)), String(above)).toBeGreaterThan(above - 0.16);
    }
  });
});
