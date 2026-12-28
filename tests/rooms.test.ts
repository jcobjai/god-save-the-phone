import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Rng } from '../src/core/rng';
import { type Building, building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { ROOM_END, behindGlass, clearOf, cornerDepth, cornerJoin, faceReach, hallOf, returnReach, roomDepth, roomLeft, roomPinch, roomShare, roomsMeet, wallWithin, sharedBehind, wallBehind } from '../src/slice/rooms';
import { goodsFor, shopfront, type ShopSpec } from '../src/slice/shops';

const R = { depth: 4.2, back: 0.3, share: 0.1, min: 0.3 };

describe('how deep a shop can be (GFX-MAP)', () => {
  it('measures to the wall behind, through the building', () => {
    // 10 m square; its south face (z = 10), going in is -z.
    expect(wallBehind([0, 0, 10, 0, 10, 10, 0, 10], [0, 10], [10, 10], 0, -1)).toBeCloseTo(10, 5);
    // A building 12 m long and 4.4 m thick.
    expect(wallBehind([0, 0, 12, 0, 12, 4.4, 0, 4.4], [0, 4.4], [12, 4.4], 0, -1)).toBeCloseTo(4.4, 5);
  });

  it('takes the shallowest part of a building that steps in', () => {
    // 10 m deep on the left, 3 m deep on the right.
    const ring = [0, 0, 5, 0, 5, 7, 10, 7, 10, 10, 0, 10];
    expect(wallBehind(ring, [0, 10], [10, 10], 0, -1)).toBeCloseTo(3, 5);
  });

  it('is far when nothing is behind', () => {
    expect(wallBehind([0, 0, 10, 0, 10, 10, 0, 10], [0, 10], [10, 10], 0, 1)).toBe(Infinity);
  });

  it('keeps a room inside its building, and to its half when a shop backs onto it', () => {
    expect(roomDepth(20, false, R)).toBe(4.2);
    expect(roomDepth(4.4, false, R)).toBeCloseTo(4.1, 5);
    expect(roomDepth(4.4, true, R)).toBeCloseTo(2.1, 5);
    expect(roomDepth(9, true, R)).toBe(4.2);
    expect(roomDepth(0.2, false, R)).toBe(0.3);
  });
});

describe('how deep a shop is at a corner (GFX-MAP, step 106)', () => {
  const C = { own: 2.6, min: 1.4, skew: 0.4 };
  const LONG = 12;
  it('is as deep as it was where both fronts are long', () => {
    expect(cornerDepth(4.2, [{ length: LONG, kind: 'after', taken: 1 }, { length: LONG, kind: 'before', taken: 0 }], C)).toBe(4.2);
    expect(cornerDepth(4.2, [], C)).toBe(4.2);
  });
  it('leaves the shop that comes after it a room, at either end', () => {
    for (const length of [4.2, 5, 5.8, 6.6]) {
      const d = cornerDepth(4.2, [{ length, kind: 'after', taken: 1 }], C);
      expect(roomLeft(length, d, 0), `${length}`).toBeGreaterThanOrEqual(2.2);
      expect(d).toBeGreaterThanOrEqual(1.4);
    }
    const d = cornerDepth(4.2, [{ length: 8, kind: 'after', taken: 2 }], C);
    expect(roomLeft(8, d, d)).toBeGreaterThanOrEqual(2.5);
  });
  it('is no deeper than the front that closes its side, where the other has the corner', () => {
    expect(cornerDepth(4.2, [{ length: 3.5, kind: 'before', taken: 0 }], C)).toBeLessThanOrEqual(3.1);
  });
  it('does not lie behind most of the glass round a corner that is not square', () => {
    expect(cornerDepth(4.2, [{ length: 5, kind: 'skew', taken: 0 }], C)).toBeCloseTo(2, 5);
    expect(cornerDepth(1.1, [{ length: 5, kind: 'skew', taken: 0 }], C)).toBe(1.1);
  });
  it('measures how much of one room is in another', () => {
    const south = { a: [0, 10], b: [10, 10] } as const;
    const west = { a: [0, 0], b: [0, 10] } as const;
    expect(roomShare(south, 4, west, 4)).toBeCloseTo(0.4, 1);
    expect(roomShare(south, 4, { a: [30, 0], b: [30, 10] }, 4)).toBe(0);
    expect(roomShare(south, 4, { a: [10, 0], b: [0, 0] }, 4)).toBe(0);
  });
});

describe('a wall of another building that stands in the room (GFX-MAP, step 107)', () => {
  // The south face of a building, 10 m long; going in is -z.
  const f = { a: [0, 10], b: [10, 10] } as const;
  it('stops the room short of it, and of the steps before a door that looks the same way', () => {
    expect(wallWithin(f, 4.2, [{ a: [1, 6.4], b: [9, 6.4] }])).toBeCloseTo(3, 1);
    expect(wallWithin(f, 4.2, [{ a: [9, 6.4], b: [1, 6.4] }])).toBeCloseTo(3.5, 1);
  });
  it('takes the nearest part of one that runs across', () => {
    expect(wallWithin(f, 4.2, [{ a: [5, 0], b: [5, 8] }])).toBeCloseTo(1.9, 1);
  });
  it('is not one that only touches the side, is behind the room, in the street, or in the glass itself', () => {
    for (const w of [{ a: [0.1, 0], b: [0.1, 9] }, { a: [0, 5], b: [10, 5] }, { a: [0, 12], b: [10, 12] }, { a: [2, 9.9], b: [8, 9.9] }, { a: [9.8, 7], b: [16, 7] }] as const) expect(wallWithin(f, 4.2, [w])).toBe(4.2);
  });
});

describe('a room in a building whose corner is sharp (BUG-001, BUG-003)', () => {
  const P = { min: 0.8, left: 0.5 };
  const f = { a: [0, 10], b: [10, 10] } as const;
  /** Inside a building 10 m along its south face, its west and east walls leaning in by `w` and `e` m a metre of depth. */
  const lean = (w: number, e: number, deep = 10) => (x: number, z: number): boolean => z <= 10 && z > 10 - deep && x > (10 - z) * w && x < 10 - (10 - z) * e;
  it('is as it was where the corners are square', () => {
    expect(roomPinch(f, 4.2, lean(0, 0), P)).toEqual({ depth: 4.2, pinch: [0, 0] });
  });
  it('comes in at that end as far as the wall round the corner does, and keeps its depth', () => {
    const r = roomPinch(f, 4.2, lean(0.5, 0), P);
    expect(r.depth).toBe(4.2);
    expect(r.pinch[0]).toBeGreaterThan(4.2 * 0.5 - 0.35);
    expect(r.pinch[0]).toBeLessThan(4.2 * 0.5 + 0.2);
    expect(r.pinch[1]).toBe(0);
  });
  it('is shallower where that would leave it no back wall', () => {
    const r = roomPinch(f, 4.2, lean(1, 1), P);
    expect(r.depth).toBeLessThan(3.5);
    expect(10 - r.pinch[0] - r.pinch[1]).toBeGreaterThan(4);
  });
  it('is shallower where the middle of its back wall is out of doors', () => {
    expect(roomPinch(f, 4.2, (x, z) => lean(0, 0)(x, z) && !(Math.abs(x - 3) < 0.6 && z < 7.2), P).depth).toBeLessThanOrEqual(2.8);
  });
  it('is never less than a window with something in it', () => {
    expect(roomPinch(f, 4.2, () => false, P).depth).toBe(0.8);
  });
});

describe('a shop on the far face', () => {
  // South face of a building 4.4 m thick, a -> b with the street on its right-hand normal; going in is -z.
  const a = [0, 4.4] as const;
  const b = [12, 4.4] as const;
  it('is found when it looks the other way from the wall behind', () => {
    expect(sharedBehind(a, b, 0, -1, 4.4, [{ a: [12, 0], b: [0, 0] }])).toBe(true);
    expect(sharedBehind(a, b, 0, -1, 4.4, [{ a: [14, 0], b: [8, 0] }])).toBe(true);
  });
  it('is not one that looks the same way, stands elsewhere, or is along the street', () => {
    expect(sharedBehind(a, b, 0, -1, 4.4, [{ a: [0, 0], b: [12, 0] }])).toBe(false);
    expect(sharedBehind(a, b, 0, -1, 4.4, [{ a: [12, -3], b: [0, -3] }])).toBe(false);
    expect(sharedBehind(a, b, 0, -1, 4.4, [{ a: [30, 0], b: [18, 0] }])).toBe(false);
    expect(sharedBehind(a, b, 0, -1, 4.4, [{ a: [12, 4.4], b: [12, 0] }])).toBe(false);
  });
});

describe('two shops round a corner', () => {
  // A 10 m square building (0..10). Fronts run with the street on (-z, x) of a -> b, so the inside is (z, -x).
  const south = { a: [0, 10], b: [10, 10] } as const;
  const west = { a: [0, 0], b: [0, 10] } as const;
  const north = { a: [10, 0], b: [0, 0] } as const;
  it('finds the end where the other room stands', () => {
    expect(roomsMeet(south, west, 4.2)).toBe(0);
    expect(roomsMeet(west, south, 4.2)).toBe(1);
    expect(roomsMeet(west, north, 4.2)).toBe(0);
  });
  it('is nothing for the face opposite, a front elsewhere, or a room too shallow to reach', () => {
    expect(roomsMeet(south, north, 4.2)).toBe(-1);
    expect(roomsMeet(south, { a: [30, 0], b: [30, 10] }, 4.2)).toBe(-1);
    expect(roomsMeet(south, west, 0.5)).toBe(-1);
  });
  it('leaves a skew corner alone', () => {
    expect(roomsMeet(south, { a: [-3, 0], b: [0, 10] }, 4.2)).toBe(-1);
  });
  it('knows how much room is left once the corners are given up', () => {
    expect(roomLeft(12, 0, 0)).toBeCloseTo(11.32, 5);
    expect(roomLeft(12, 4.2, 0)).toBeCloseTo(7.46, 5);
    expect(roomLeft(5, 4.2, 0)).toBeCloseTo(0.46, 5);
    expect(roomLeft(9, 4.2, 4.2)).toBeCloseTo(0.6, 5);
  });
  it('is nothing where the corner turns outward: the rooms are apart', () => {
    // A front going on west from the south face's end, the building stepping out: its room is beyond x = 0.
    expect(roomsMeet(south, { a: [0, 10], b: [0, 20] }, 4.2)).toBe(-1);
  });
});

describe('a shop in a thin building', () => {
  const shop: ShopSpec = { id: 't_corner', paint: 0x333333, accent: 0xffffff, sign: 'paint', goods: 'shelves', door: 0.5, lights: 5, riser: 0.35 };
  /** Furthest any of the room goes behind the glass, and in front of the wall line. */
  const reach = (s: ShopSpec): { back: number; people: number } => {
    const k = new Kit();
    shopfront(k, 12, s, new Rng(7));
    const mats = new Map<string, THREE.Material>();
    let back = 0;
    for (const o of k.build(new Proxy(mats, { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) })).children) {
      const m = o as THREE.Mesh;
      if (!['shop', 'bulb'].includes(m.name.replace('slice_', ''))) continue;
      m.geometry.computeBoundingBox();
      back = Math.min(back, m.geometry.boundingBox!.min.z);
    }
    return { back, people: Math.min(0, ...k.people.map((p) => new THREE.Vector3().setFromMatrixPosition(p.at).z)) };
  };

  it('gives up the corner to the shop round it, and has no wall between them', () => {
    const size = (s: ShopSpec): { x0: number } => {
      const k = new Kit();
      shopfront(k, 12, s, new Rng(7));
      const m = k.build(new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) })).children.find((o) => o.name === 'slice_shop') as THREE.Mesh;
      m.geometry.computeBoundingBox();
      return { x0: m.geometry.boundingBox!.min.x };
    };
    const whole = size({ ...shop, goods: 'none' });
    expect(whole.x0).toBeCloseTo(0.34, 2);
    expect(size({ ...shop, goods: 'none', trim: [4.2, 0] }).x0).toBeCloseTo(4.2, 2);
    // (Step 583: the side walls themselves are counted; a corner shop's back wall has a back now.)
    const sides = (s: ShopSpec): string => {
      const k = new Kit();
      shopfront(k, 12, s, new Rng(7));
      const all = [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([, l]) => l.map((g) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute)));
      return all.filter((b) => b.max.x - b.min.x < 1e-4 && b.max.y - b.min.y > 3 && b.max.z - b.min.z > 1).map((b) => (b.min.x < 6 ? 'left' : 'right')).sort().join();
    };
    expect(sides({ ...shop, goods: 'none' })).toBe('left,right');
    expect(sides({ ...shop, goods: 'none', open: [true, false] })).toBe('right');
    // The one that keeps the corner runs to the end of the front.
    expect(size({ ...shop, goods: 'none', open: [true, false] }).x0).toBeCloseTo(0, 2);
    expect(sides({ ...shop, goods: 'none', open: [true, true] })).toBe('');
  });

  it('leaves out what stands behind the next building, at the level of the shop only', () => {
    const b: Building = { a: [0, 0], b: [12, 0], h: 15, wall: 'brickStock', wallColor: 0xffffff, bays: 4, storeys: 3, win: { dress: 'architrave', panes: [2, 2], frame: 0xffffff, stone: 'portland', stoneColor: 0xffffff }, winW: 1, trim: 'portland', trimColor: 0xffffff, top: 'none', shop: { ...shop, trim: [0, 6] } };
    const at = (hidden?: Building['hidden']): { low: number; high: number } => {
      const k = new Kit();
      building(k, 12, { ...b, hidden }, new Rng(7));
      let [low, high] = [0, 0];
      const m = new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) });
      for (const o of k.build(m).children) {
        const p = (o as THREE.Mesh).geometry.getAttribute('position');
        for (let i = 0; i < p.count; i += 3) {
          const xs = [0, 1, 2].map((q) => p.getX(i + q));
          const ys = [0, 1, 2].map((q) => p.getY(i + q));
          if (Math.min(...xs) < 6.2) continue;
          if (Math.max(...ys) < 3.5) low++;
          if (Math.min(...ys) > 5) high++;
        }
      }
      return { low, high };
    };
    const [all, less] = [at(), at([[6, 12]])];
    expect(all.low).toBeGreaterThan(100);
    // (The door is on the line between the two, and stays.)
    expect(less.low).toBeLessThan(all.low * 0.15);
    expect(less.high).toBe(all.high);
  });

  it('narrows to the back with all that is in it, and is as wide at the glass', () => {
    const s: ShopSpec = { ...shop, goods: 'pub', depth: 4.2, pinch: [2, 1] };
    const k = new Kit();
    shopfront(k, 12, s, new Rng(7));
    const m = k.build(new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) })).children.find((o) => o.name === 'slice_shop') as THREE.Mesh;
    const p = m.geometry.getAttribute('position');
    let [wide, out] = [12, 0];
    for (let i = 0; i < p.count; i++) {
      const t = Math.max(0, -p.getZ(i) / 4.2);
      if (t < 0.01) wide = Math.min(wide, p.getX(i));
      out = Math.max(out, 0.34 + 2 * t - p.getX(i), p.getX(i) - (11.66 - t));
    }
    expect(wide).toBeCloseTo(0.34, 1);
    expect(out).toBeLessThan(0.12);
    expect(k.people.length).toBeGreaterThan(0);
    for (const q of k.people) {
      const at = new THREE.Vector3().setFromMatrixPosition(q.at);
      expect(at.x).toBeGreaterThan(0.34 + (2 * -at.z) / 4.2);
    }
  });

  it('is 4.2 m deep as it was when nothing says otherwise', () => {
    expect(reach(shop).back).toBeCloseTo(-4.2, 2);
  });

  it('stops at its depth: walls, stock, lamps and the people in it', () => {
    for (const goods of ['shelves', 'rails', 'pub', 'bar', 'cakes', 'restaurant', 'records', 'sweets', 'barber', 'theatre'] as const) {
      const r = reach({ ...shop, goods, depth: 2.1 });
      expect(r.back, goods).toBeGreaterThanOrEqual(-2.1 - 1e-6);
      expect(r.back, goods).toBeLessThan(-2.0);
      expect(r.people, goods).toBeGreaterThanOrEqual(-2.1);
    }
  });
});

describe('a ride shop shows rides, not boxes on shelves (GFX-MAP, step 27)', () => {
  const shop: ShopSpec = { id: 't_bikes', paint: 0x24302c, accent: 0xf2d24a, sign: 'paint', goods: 'bikes', door: 0.15, lights: 4, riser: 0.15 };
  const room = (s: ShopSpec): { n: number; back: number; top: number } => {
    const k = new Kit();
    shopfront(k, 12, s, new Rng(7));
    const m = k.build(new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) })).children.find((o) => o.name === 'slice_shop') as THREE.Mesh;
    m.geometry.computeBoundingBox();
    return { n: m.geometry.getAttribute('position').count, back: m.geometry.boundingBox!.min.z, top: m.geometry.boundingBox!.max.y };
  };

  it('is what the map\'s ride shops get', async () => {
    const { goodsFor } = await import('../src/slice/shops');
    expect(goodsFor('bikes', 'bikes')).toBe('bikes');
    expect(goodsFor('shelves', 'chemist')).toBe('shelves');
    expect(goodsFor('bar', 'pub')).toBe('pub');
    expect(goodsFor('mannequins', 'fashion')).toBe('rails');
  });

  it('has a room of its own, with more in it than an empty one and not the shelves', () => {
    const bikes = room(shop);
    expect(bikes.n).toBeGreaterThan(room({ ...shop, goods: 'none' }).n + 2000);
    expect(bikes.n).not.toBe(room({ ...shop, goods: 'shelves' }).n);
  });

  it('keeps inside its walls and under its ceiling', () => {
    const bikes = room(shop);
    expect(bikes.back).toBeGreaterThanOrEqual(room({ ...shop, goods: 'none' }).back - 0.001);
    expect(bikes.top).toBeLessThanOrEqual(3.201);
  });
});

describe('more shops show what they sell (GFX-MAP, step 28)', () => {
  const shop: ShopSpec = { id: 't_x', paint: 0x24302c, accent: 0xf2d24a, sign: 'paint', goods: 'none', door: 0.5, lights: 4, riser: 0.35 };
  const room = (s: ShopSpec): { n: number; back: number; top: number } => {
    const k = new Kit();
    shopfront(k, 12, s, new Rng(7));
    const m = k.build(new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) })).children.find((o) => o.name === 'slice_shop') as THREE.Mesh;
    m.geometry.computeBoundingBox();
    return { n: m.geometry.getAttribute('position').count, back: m.geometry.boundingBox!.min.z, top: m.geometry.boundingBox!.max.y };
  };
  const kinds = [['guitars', 'guitars'], ['art', 'gallery'], ['plants', 'florist'], ['screens', 'screens']] as const;

  it('each display has a room of its own', async () => {
    const { goodsFor } = await import('../src/slice/shops');
    for (const [display, goods] of kinds) expect(goodsFor(display, 'any')).toBe(goods);
  });

  it('each is furnished, differently from the shelves and from each other, inside its walls', () => {
    const empty = room(shop);
    const seen = new Set<number>([room({ ...shop, goods: 'shelves' }).n]);
    for (const [, goods] of kinds) {
      const r = room({ ...shop, goods });
      expect(r.n, goods).toBeGreaterThan(empty.n + 500);
      expect(seen.has(r.n), goods).toBe(false);
      seen.add(r.n);
      expect(r.back, goods).toBeGreaterThanOrEqual(empty.back - 0.001);
      expect(r.top, goods).toBeLessThanOrEqual(3.201);
    }
  });
});

describe('toy shops, jewellers and bottle shops too (GFX-MAP, step 29)', () => {
  const shop: ShopSpec = { id: 't_x', paint: 0x24302c, accent: 0xf2d24a, sign: 'paint', goods: 'none', door: 0.5, lights: 4, riser: 0.35 };
  const room = (s: ShopSpec): { n: number; back: number; top: number } => {
    const k = new Kit();
    shopfront(k, 12, s, new Rng(7));
    const m = k.build(new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) })).children.find((o) => o.name === 'slice_shop') as THREE.Mesh;
    m.geometry.computeBoundingBox();
    return { n: m.geometry.getAttribute('position').count, back: m.geometry.boundingBox!.min.z, top: m.geometry.boundingBox!.max.y };
  };
  const kinds = [['toys', 'toys'], ['jewels', 'jewels'], ['bottles', 'bottles']] as const;

  it('each display has a room of its own, furnished, inside its walls', async () => {
    const { goodsFor } = await import('../src/slice/shops');
    const empty = room(shop);
    const seen = new Set<number>([room({ ...shop, goods: 'shelves' }).n]);
    for (const [display, goods] of kinds) {
      expect(goodsFor(display, 'any')).toBe(goods);
      const r = room({ ...shop, goods });
      expect(r.n, goods).toBeGreaterThan(empty.n + 500);
      expect(seen.has(r.n), goods).toBe(false);
      seen.add(r.n);
      expect(r.back, goods).toBeGreaterThanOrEqual(empty.back - 0.001);
      expect(r.top, goods).toBeLessThanOrEqual(3.201);
    }
  });
});

describe('no room is a street\'s worth of triangles (GFX-MAP, step 30)', () => {
  it('an 8 m shop of any kind, built as the town builds it, is under 22,000', () => {
    const mats = (): Map<string, THREE.Material> => new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) });
    const kinds = ['none', 'shelves', 'rails', 'records', 'sweets', 'cakes', 'deli', 'pub', 'bar', 'restaurant', 'barber', 'pearl', 'theatre', 'foodhall', 'counters', 'bank', 'hotel', 'coffee', 'fryer', 'lunch', 'steamers', 'tattoo', 'gifts', 'roast', 'tailor', 'curtain', 'shoes', 'beauty', 'bikes', 'guitars', 'gallery', 'florist', 'screens', 'toys', 'jewels', 'bottles', 'books', 'wash', 'glasses', 'vape', 'piles', 'demo', 'boarded'] as const;
    for (const goods of kinds) {
      const k = new Kit();
      k.lean = true;
      shopfront(k, 8, { id: 't', paint: 1, accent: 2, sign: 'paint', goods, door: 0.5, lights: 4, riser: 0.35 }, new Rng(7));
      const tris = k.build(mats()).children.reduce((n, o) => {
        const g = (o as THREE.Mesh).geometry;
        return n + (g.index ? g.index.count : g.getAttribute('position').count) / 3;
      }, 0);
      expect(tris, goods).toBeLessThan(22000);
    }
  });
});

describe('bookshops, launderettes, opticians and vape shops too (GFX-MAP, step 33)', () => {
  const shop: ShopSpec = { id: 't_x', paint: 0x24302c, accent: 0xf2d24a, sign: 'paint', goods: 'none', door: 0.5, lights: 4, riser: 0.35 };
  const room = (s: ShopSpec): { n: number; back: number; top: number } => {
    const k = new Kit();
    shopfront(k, 12, s, new Rng(7));
    const m = k.build(new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) })).children.find((o) => o.name === 'slice_shop') as THREE.Mesh;
    m.geometry.computeBoundingBox();
    return { n: m.geometry.getAttribute('position').count, back: m.geometry.boundingBox!.min.z, top: m.geometry.boundingBox!.max.y };
  };
  // Step 35: and the last three that were plain shelves.
  const kinds = ['books', 'wash', 'glasses', 'vape', 'piles', 'demo', 'boarded'] as const;

  it('each display has a room of its own, furnished, inside its walls', async () => {
    const { goodsFor } = await import('../src/slice/shops');
    const empty = room(shop);
    const seen = new Set<number>([room({ ...shop, goods: 'shelves' }).n]);
    for (const goods of kinds) {
      expect(goodsFor(goods, 'any')).toBe(goods);
      const r = room({ ...shop, goods });
      expect(r.n, goods).toBeGreaterThan(empty.n + 500);
      expect(seen.has(r.n), goods).toBe(false);
      seen.add(r.n);
      expect(r.back, goods).toBeGreaterThanOrEqual(empty.back - 0.001);
      expect(r.top, goods).toBeLessThanOrEqual(3.201);
    }
  });
});

describe('an empty shop is dark and says nothing on its door (GFX-MAP, step 36)', () => {
  const parts = (goods: ShopSpec['goods']): Map<string, number> => {
    const k = new Kit();
    shopfront(k, 12, { id: 't_x', paint: 0x24302c, accent: 0xf2d24a, sign: 'paint', goods, door: 0.5, lights: 4, riser: 0.35 }, new Rng(7));
    const g = k.build(new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) }));
    return new Map(g.children.map((o) => [o.name, (o as THREE.Mesh).geometry.getAttribute('position').count]));
  };

  it('has fewer lit bulbs than a trading shop, and neither the open card nor the stickers', () => {
    const [empty, trading] = [parts('boarded'), parts('shelves')];
    expect(trading.get('slice_bulb')!).toBeGreaterThan(0);
    expect(empty.get('slice_bulb') ?? 0).toBeLessThan(trading.get('slice_bulb')!);
    expect(trading.has('slice_open')).toBe(true);
    expect(empty.has('slice_open')).toBe(false);
    expect(trading.has('slice_stickers')).toBe(true);
    expect(empty.has('slice_stickers')).toBe(false);
  });
});

describe('a narrow shop keeps its furniture and its people between its side walls (GFX-MAP, step 40)', () => {
  const kinds = ['shelves', 'rails', 'records', 'sweets', 'cakes', 'deli', 'pub', 'bar', 'restaurant', 'barber', 'pearl', 'theatre', 'foodhall', 'counters', 'bank', 'hotel', 'coffee', 'fryer', 'lunch', 'steamers', 'tattoo', 'gifts', 'roast', 'tailor', 'curtain', 'shoes', 'beauty', 'bikes', 'guitars', 'gallery', 'florist', 'screens', 'toys', 'jewels', 'bottles', 'books', 'wash', 'glasses', 'vape', 'piles', 'demo', 'boarded'] as const;
  const span = (goods: ShopSpec['goods'], w: number): { x0: number; x1: number; people: number[] } => {
    const k = new Kit();
    k.lean = true;
    shopfront(k, w, { id: 't', paint: 1, accent: 2, sign: 'paint', goods, door: 0.5, lights: 4, riser: 0.35 }, new Rng(7));
    const g = k.build(new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) }));
    let x0 = Infinity;
    let x1 = -Infinity;
    for (const o of g.children) {
      if (o.name !== 'slice_shop' && o.name !== 'slice_bulb') continue;
      const geo = (o as THREE.Mesh).geometry;
      geo.computeBoundingBox();
      x0 = Math.min(x0, geo.boundingBox!.min.x);
      x1 = Math.max(x1, geo.boundingBox!.max.x);
    }
    return { x0, x1, people: k.people.map((p) => p.at.elements[12]!) };
  };

  it('at every width from 1.8 m to 13 m', () => {
    for (let w = 1.8; w <= 13; w += 0.35) {
      const room = span('none', w);
      if (!Number.isFinite(room.x0)) continue;
      for (const goods of kinds) {
        const s = span(goods, w);
        expect(s.x0, `${goods} at ${w.toFixed(2)} m, left`).toBeGreaterThanOrEqual(room.x0 - 0.021);
        expect(s.x1, `${goods} at ${w.toFixed(2)} m, right`).toBeLessThanOrEqual(room.x1 + 0.021);
        for (const x of s.people) {
          expect(x, `${goods} at ${w.toFixed(2)} m, somebody`).toBeGreaterThan(room.x0 + 0.2);
          expect(x, `${goods} at ${w.toFixed(2)} m, somebody`).toBeLessThan(room.x1 - 0.2);
        }
      }
    }
  }, 120000);
});

describe('a food hall and a department store sell things (GFX-MAP, step 85)', () => {
  it('and are not theatre foyers', () => {
    expect(goodsFor('hall', 'foodhall')).toBe('foodhall');
    expect(goodsFor('grand', 'department')).toBe('counters');
    expect(goodsFor('foyer', 'theatre')).toBe('theatre');
  });
  it('each with more in the room than a foyer has, and no more than a sweet shop', () => {
    const faces = (goods: ShopSpec['goods']): number => {
      const k = new Kit();
      k.lean = true;
      shopfront(k, 8, { id: 't', paint: 1, accent: 2, sign: 'paint', goods, door: 0.5, lights: 4, riser: 0.35 }, new Rng(7));
      return k.pack(false).filter((q) => q.name === 'shop').reduce((n, q) => n + q.position.length / 9, 0);
    };
    const [foyer, sweets] = [faces('theatre'), faces('sweets')];
    for (const goods of ['foodhall', 'counters'] as const) {
      expect(faces(goods), goods).toBeGreaterThan(foyer * 2);
      expect(faces(goods), goods).toBeLessThan(sweets * 1.1);
    }
  });
});

const PLAIN: Building = {
  a: [0, 0], b: [8, 0], h: 13, wall: 'brickSoot', wallColor: 0xffffff, bays: 3, storeys: 2, winW: 1.1,
  win: { dress: 'flat', panes: [3, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xe2dac8, arch: 0xb0563a },
  trim: 'portland', trimColor: 0xe2dac8, top: 'none', boxes: false, caps: [true, false],
  shop: { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 },
};

const facesOf = (goods: ShopSpec['goods'], w = 8): number => {
  const k = new Kit();
  k.lean = true;
  shopfront(k, w, { id: 't', paint: 1, accent: 2, sign: 'paint', goods, door: 0.5, lights: 4, riser: 0.35 }, new Rng(7));
  return k.pack(false).filter((q) => q.name === 'shop').reduce((n, q) => n + q.position.length / 9, 0);
};

describe('banks, hotels, shoe and beauty shops have rooms of their own, and a foyer is worth looking into (GFX-MAP, step 88)', () => {
  it('by what they show', () => {
    expect(goodsFor('lobby', 'bank')).toBe('bank');
    expect(goodsFor('lobby', 'hotel')).toBe('hotel');
    expect(goodsFor('foyer', 'theatre')).toBe('theatre');
    expect(goodsFor('shoes', 'shoes')).toBe('shoes');
    expect(goodsFor('mirrors', 'beauty')).toBe('beauty');
    expect(goodsFor('trainers', 'sport')).toBe('shoes');
    expect(goodsFor('mannequins', 'clothes')).toBe('rails');
  });
  it('with things in them, and no heavier than a sweet shop', () => {
    const empty = facesOf('none');
    const sweets = facesOf('sweets');
    for (const goods of ['theatre', 'bank', 'hotel', 'shoes', 'beauty'] as const) {
      expect(facesOf(goods) - empty, goods).toBeGreaterThan(900);
      expect(facesOf(goods), goods).toBeLessThan(sweets * 1.1);
    }
  });
});

describe('not every place that sells food sells cakes (GFX-MAP, step 90)', () => {
  it('each by what it sells', () => {
    expect(goodsFor('counter', 'cafe')).toBe('coffee');
    expect(goodsFor('coffee', 'coffee')).toBe('coffee');
    expect(goodsFor('counter', 'chicken')).toBe('fryer');
    expect(goodsFor('counter', 'takeaway')).toBe('fryer');
    expect(goodsFor('chiller', 'lunch')).toBe('lunch');
    expect(goodsFor('steamers', 'moon')).toBe('steamers');
    expect(goodsFor('cakes', 'bakery')).toBe('cakes');
    expect(goodsFor('art', 'tattoo')).toBe('tattoo');
    expect(goodsFor('art', 'gallery')).toBe('gallery');
    expect(goodsFor('toys', 'gifts')).toBe('gifts');
    expect(goodsFor('toys', 'toys')).toBe('toys');
  });
  it('with things in them, and no heavier than a sweet shop', () => {
    const empty = facesOf('none');
    const sweets = facesOf('sweets');
    for (const goods of ['coffee', 'fryer', 'lunch', 'steamers', 'tattoo', 'gifts'] as const) {
      expect(facesOf(goods) - empty, goods).toBeGreaterThan(900);
      expect(facesOf(goods), goods).toBeLessThan(sweets * 1.1);
    }
  });
});

describe('roast ducks, cloth by the yard, and a curtain (GFX-MAP, step 91)', () => {
  it('a Chinese restaurant does not sell cheese, nor a tailor off the peg', () => {
    expect(goodsFor('ducks', 'chinese')).toBe('roast');
    expect(goodsFor('mannequins', 'tailor')).toBe('tailor');
    expect(goodsFor('curtain', 'adult')).toBe('curtain');
    expect(goodsFor('glassbox', 'basics')).toBe('rails');
  });
  it('with things in them, and no heavier than a sweet shop', () => {
    const empty = facesOf('none');
    const sweets = facesOf('sweets');
    for (const goods of ['roast', 'tailor', 'curtain'] as const) {
      expect(facesOf(goods) - empty, goods).toBeGreaterThan(900);
      expect(facesOf(goods), goods).toBeLessThan(sweets * 1.1);
    }
  });
  it('two cafés in a row are not laid out alike', () => {
    const plans = new Set<number>();
    for (let seed = 1; seed < 9; seed++) {
      const k = new Kit();
      shopfront(k, 7, { id: 't', paint: 1, accent: 2, sign: 'paint', goods: 'coffee', door: 0.5, lights: 4, riser: 0.35 }, new Rng(seed));
      // Somebody at a table faces along the shop; at the bench, out of the window.
      for (const q of k.standing()) if (q.sit) plans.add(Math.abs(q.at[8]!) > 0.7 ? 1 : 0);
    }
    expect(plans.size).toBe(2);
  });
  it('what stands in a clothes shop\'s window has legs', () => {
    const k = new Kit();
    shopfront(k, 7, { id: 't', paint: 1, accent: 2, sign: 'paint', goods: 'rails', door: 0.5, lights: 4, riser: 0.35, room: 0xffffff, stock: [0xff0000] }, new Rng(3));
    const p = k.pack(false).find((q) => q.name === 'shop')!;
    // Half a metre up in the window: a pole has nothing a leg's width from it, a leg has the other leg.
    const xs: number[] = [];
    for (let i = 0; i < p.position.length; i += 9) {
      const v = [0, 3, 6].map((q) => [p.position[i + q]!, p.position[i + q + 1]!, p.position[i + q + 2]!] as const);
      if (v.some((q) => Math.abs(q[2] + 0.45) > 0.2) || Math.min(...v.map((q) => q[1])) > 0.5 || Math.max(...v.map((q) => q[1])) < 0.5) continue;
      xs.push((v[0]![0] + v[1]![0] + v[2]![0]) / 3);
    }
    expect(xs.length).toBeGreaterThan(0);
    expect(xs.every((x) => xs.some((q) => Math.abs(q - x) > 0.12 && Math.abs(q - x) < 0.3))).toBe(true);
  });
});

describe('the wall that closes the end of a terrace stops at the next shop (GFX-MAP, step 86)', () => {
  // The house round the sharp corner from the food hall on Regent Street, as the map has them.
  const house = { a: [-421.4, 45.3] as const, b: [-426.3, 51.1] as const };
  const hall = { a: [-414.49, 52.28] as const, b: [-418.38, 45.23] as const, depth: 4.2 };

  it('comes back 3.2 m where nothing is in the way', () => {
    expect(returnReach(house, 0, [], 3.2)).toBeCloseTo(3.2);
    expect(returnReach(house, 1, [hall], 3.2)).toBeCloseTo(3.2);
  });
  it('stops short of the glass of the shop round a sharp corner, not inside its room', () => {
    const t = returnReach(house, 0, [hall], 3.2);
    expect(t).toBeLessThan(2);
    const L = Math.hypot(4.9, 5.8);
    const [ux, uz] = [-4.9 / L, 5.8 / L];
    const hl = Math.hypot(3.89, 7.05);
    const [hx, hz] = [-3.89 / hl, -7.05 / hl];
    for (const x of [0, 0.2]) {
      const px = house.a[0] + ux * x + uz * t - hall.a[0];
      const pz = house.a[1] + uz * x - ux * t - hall.a[1];
      const along = px * hx + pz * hz;
      const into = px * hz - pz * hx;
      expect(along > 0.34 && along < hl - 0.34 && into > 0.05 && into < 4.2, `${x}`).toBe(false);
    }
  });
  it('and goes on to that shop\'s end instead, where the corner is cut off', () => {
    // The hall ends 3 m from the house: straight across, in the house's own terms (x along it, z out to its street).
    const j = cornerJoin(house, 0, [hall])!;
    expect(Math.hypot(j[0], j[1])).toBeCloseTo(Math.hypot(-418.38 + 421.4, 45.23 - 45.3), 2);
    expect(j[1]).toBeLessThan(0);
    // Nothing there; too far off to be one corner; or across the shop's own room.
    expect(cornerJoin(house, 1, [hall])).toBeNull();
    expect(cornerJoin({ a: [0, 0], b: [8, 0] }, 1, [{ a: [13, 1], b: [13, 9], depth: 4.2 }])).toBeNull();
    expect(cornerJoin({ a: [0, 0], b: [8, 0] }, 1, [{ a: [10, 1], b: [2, 1], depth: 4.2 }, { a: [6, -2], b: [6.1, 7], depth: 4.2 }])).toBeNull();
  });
  it('and never along the front of a shop (step 265)', () => {
    // Two walls on one line that lap by 1.25 m: the end of each is 1.25 m along the other.
    const [one, two] = [{ a: [0, 0] as const, b: [8, 0] as const }, { a: [6.75, 0] as const, b: [12, 0] as const, depth: 4.2 }];
    expect(cornerJoin(one, 1, [two])).toBeNull();
    expect(cornerJoin(two, 0, [{ ...one, depth: 4.2 }])).toBeNull();
    // On one line with a gap between, it closes the gap.
    expect(cornerJoin(one, 1, [{ a: [10, 0], b: [16, 0], depth: 4.2 }])![0]).toBeCloseTo(2);
  });
  it('and never across open ground (step 357)', () => {
    // The mouth of a passage 3 m wide along x, between a shop on each side: at Dials 596,-68 a brick wall closed a signed cut.
    const [north, south] = [{ a: [0, -3] as const, b: [12, -3] as const }, { a: [12, 0] as const, b: [0, 0] as const, depth: 4.2 }];
    const open = (_x: number, z: number): boolean => z < -3 || z > 0;
    expect(cornerJoin(north, 1, [south], open)).toBeNull();
    // With the house's own short wall there it is that wall.
    const shut = (x: number, z: number): boolean => open(x, z) || x < 12;
    expect(cornerJoin(north, 1, [south], shut)).not.toBeNull();
  });
  it('and all the way up where it would lie on the face of another front', () => {
    // A front along +x looks to +z and its wall goes back to -z; one that runs back from the street has its along the street.
    const street = { a: [-6, 0] as const, b: [2, 0] as const };
    const across = { a: [0, -9] as const, b: [0, 0] as const };
    expect(faceReach(across, 1, [street], 3.2)).toBeCloseTo(0);
    // Into the block, not along its face.
    expect(faceReach({ a: [2.8, 0], b: [10, 0] }, 0, [street], 3.2)).toBeCloseTo(3.2);
    // Out through a face 2 m behind.
    const t = faceReach({ a: [0, 0], b: [8, 0] }, 0, [{ a: [6, -2], b: [-3, -2] }], 3.2);
    expect(t).toBeGreaterThan(1.5);
    expect(t).toBeLessThan(2);
  });
  it('is that short beside the shop only, and as deep as ever over it', () => {
    const at = (returns?: readonly [number, number], over?: readonly [number, number]): { low: number; high: number } => {
      const k = new Kit();
      building(k, 8, { ...PLAIN, returns, over }, new Rng(3));
      let low = 0;
      let high = 0;
      for (const q of k.pack(false)) {
        if (q.name !== 'brickSoot') continue;
        for (let i = 0; i < q.position.length; i += 3) {
          if (q.position[i]! > 0.25) continue;
          if (q.position[i + 1]! < 1) low = Math.max(low, -q.position[i + 2]!);
          else if (q.position[i + 1]! > 8) high = Math.max(high, -q.position[i + 2]!);
        }
      }
      return { low, high };
    };
    expect(at().low).toBeCloseTo(3.2);
    const short = at([1.1, 3.2]);
    expect(short.low).toBeCloseTo(1.1);
    expect(short.high).toBeCloseTo(3.2);
    expect(at([1.1, 0.5]).high).toBeCloseTo(3.2);
    // Short all the way up.
    const cut = at([1.1, 3.2], [1.6, 3.2]);
    expect(cut.low).toBeCloseTo(1.1);
    expect(cut.high).toBeCloseTo(1.6);
    // With a wall across the cut corner.
    const k = new Kit();
    building(k, 8, { ...PLAIN, returns: [0.2, 3.2], joins: [[-1.2, -0.9], null] }, new Rng(3));
    let x = 0;
    for (const q of k.pack(false)) if (q.name === 'brickSoot') for (let i = 0; i < q.position.length; i += 3) x = Math.min(x, q.position[i]!);
    expect(x).toBeGreaterThan(-1.4);
    expect(x).toBeLessThan(-1.1);
  });
});

// Step 258: at a corner that is not square, the side wall of the restaurant next door stood in the avenue of an arcade, a slab of plain purple.
describe('a room keeps out of the hall of an arcade beside it', () => {
  const mouth = { a: [0, 0] as const, b: [8, 0] as const };
  // Inward is (z, -x) of a -> b: this one goes back to -z.
  const at = hallOf(mouth, 4, GFX.arcade.mouth);
  it('the hall is the middle of the arcade\'s front, as deep as it is, and a wall\'s width round it', () => {
    expect(at(4, -2)).toBe(true);
    expect(at(4, -3.9)).toBe(true);
    expect(at(4, -5)).toBe(false);
    expect(at(4, 1)).toBe(false);
    expect(at(0.5, -2)).toBe(false);
    expect(at(4 - GFX.arcade.mouth / 2 - 0.05, -0.5)).toBe(true);
    // The windows beside its mouth are shallow, but they are there.
    expect(at(0.5, -0.5)).toBe(true);
    // One with no room for windows beside its mouth is hall from side to side.
    expect(hallOf({ a: [0, 0], b: [5, 0] }, 4, GFX.arcade.mouth)(0.5, -2)).toBe(true);
  });
  it('and a slanting shop\'s room comes in clear of it', () => {
    const shop = { a: [8, 0] as const, b: [14, 5] as const };
    const { depth, pinch } = roomPinch(shop, 3.2, (x, z) => !at(x, z), GFX.room);
    const L = Math.hypot(6, 5);
    const [ux, uz] = [6 / L, 5 / L];
    for (let t = 0; t <= 1; t += 0.05) {
      const s = 0.34 + pinch[0] * t;
      expect(at(8 + ux * s + uz * depth * t, uz * s - ux * depth * t)).toBe(false);
    }
  });
});

// Step 273: at a corner that is not square nobody gave way, and the next shop's room stood in this one's window, pink on ochre.
describe('two rooms at a sharp corner', () => {
  type Line = { a: [number, number]; b: [number, number] };
  const { min, left } = GFX.room;
  /** A wedge of a building with its corner at the origin, `deg` between its two fronts, and both looking out. */
  const wedge = (deg: number): [Line, Line] => {
    const t = (deg * Math.PI) / 180;
    return [{ a: [8, 0], b: [0, 0] }, { a: [0, 0], b: [8 * Math.cos(t), 8 * Math.sin(t)] }];
  };
  const room = (f: Line, o: Line) => {
    const { depth, pinch } = roomPinch(f, 4.2, clearOf(f, [{ ...o, deep: 4.2 }]), { min, left });
    const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
    const [ux, uz] = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
    return (x: number, z: number): boolean => {
      const s = (x - f.a[0]) * ux + (z - f.a[1]) * uz;
      const t = (x - f.a[0]) * uz - (z - f.a[1]) * ux;
      return t > 0 && t < depth && s > ROOM_END + (pinch[0] * t) / depth && s < L - ROOM_END - (pinch[1] * t) / depth;
    };
  };
  it('neither stands in the other, whichever is asked first', () => {
    for (const deg of [50, 65, 90, 115, 130]) {
      // (Inward is (z, -x) of a -> b: both the same way round, or the wedge is inside out.)
      const [f, o] = wedge(-deg).map((l) => ({ a: l.b, b: l.a })) as [Line, Line];
      const [p, q] = [room(f, o), room(o, f)];
      let [both, mine, theirs] = [0, 0, 0];
      for (let x = -9; x < 9; x += 0.1)
        for (let z = -9; z < 9; z += 0.1) {
          const [i, j] = [p(x, z), q(x, z)];
          if (i && j) both++;
          if (i) mine++;
          if (j) theirs++;
        }
      expect(both, `${deg}`).toBe(0);
      expect(Math.min(mine, theirs) * 0.01, `${deg}`).toBeGreaterThan(3);
    }
  });
  it('one that carries on the same wall, or is too far off, takes nothing', () => {
    const f: Line = { a: [0, 0], b: [8, 0] };
    // Inward of f is -z.
    expect(clearOf(f, [{ a: [6, -0.1], b: [14, -0.1], deep: 4.2 }])(7, -1)).toBe(true);
    expect(clearOf(f, [{ a: [30, 0], b: [30, -8], deep: 4.2 }])(7, -1)).toBe(true);
    expect(clearOf(f, [])(1, -1)).toBe(true);
  });
});

// GFX-MAP, step 360: the door on a cut-off corner stood behind the side wall of the shop round it: a blank sheet in a doorway.
describe('how far one sees in at a corner', () => {
  // A wall 2 m wide from (0, 0) to (2, 0): its shop is at z > 0.
  it('is as far as asked where nothing stands', () => {
    expect(behindGlass({ a: [0, 0], b: [2, 0] }, [], 0.34, 1.2)).toBe(1.2);
  });
  it('is up to the side of the room beside it', () => {
    // Straight in is towards -z here (a -> b with the street on its left as `roomShare` has it).
    const room = (z: number) => ({ a: [-3, z] as [number, number], b: [6, z] as [number, number], depth: 3, ends: [0, 0] as [number, number] });
    expect(behindGlass({ a: [0, 0], b: [2, 0] }, [room(-0.5)], 0.34, 1.2)).toBeCloseTo(0.5, 1);
    expect(behindGlass({ a: [0, 0], b: [2, 0] }, [room(-2)], 0.34, 1.2)).toBe(1.2);
    // Its room does not begin at its own end.
    expect(behindGlass({ a: [0, 0], b: [2, 0] }, [{ ...room(-0.5), ends: [6, 0] }], 0.34, 1.2)).toBe(1.2);
  });
});
