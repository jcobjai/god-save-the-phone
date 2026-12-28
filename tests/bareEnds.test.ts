import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { type Building, building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { bareEnd } from '../src/slice/rooms';

// GFX-MAP, step 304: where a house stands forward of the next, the side of it was one blank sheet from the pavement to the roof.
const house = (over: Partial<Building> = {}): Building => ({
  a: [0, 0], b: [8, 0], h: 15, wall: 'stuccoWhite', wallColor: 0xffffff, trim: 'stuccoWhite', trimColor: 0xf6f2e8, bays: 3, storeys: 3, winW: 1.1, top: 'dentil', bands: true, caps: [true, true],
  win: { dress: 'architrave', panes: [2, 2], frame: 0xf0ede4, stone: 'stuccoWhite', stoneColor: 0xffffff } as Building['win'],
  shop: { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 0, riser: 0.5 }, ...over,
} as Building);
const parts = (b: Building): THREE.Box3[] => {
  const k = new Kit();
  k.lean = true;
  building(k, 8, b, new Rng(3));
  return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.values()].flat().map((g) => (g.computeBoundingBox(), g.boundingBox!));
};
// Whatever is wholly behind the front and sticks out past its end.
const beside = (b: Building, right: boolean) => parts(b).filter((q) => q.max.z < 0.5 && q.min.z < -0.3 && (right ? q.max.x > 8.03 : q.min.x < -0.03));

describe('the side of a house that stands forward', () => {
  it('is dressed as its front is, on the side that is bare and only there', () => {
    expect(beside(house(), true).length).toBe(0);
    const b = house({ bare: [0, 2.6] });
    expect(beside(b, true).length).toBeGreaterThan(8);
    expect(beside(b, false).length).toBe(0);
    expect(beside(house({ bare: [2.6, 0] }), false).length).toBeGreaterThan(8);
  });
  it('no further back than it is bare, and no further out than its own cornice', () => {
    for (const bare of [0.6, 1.4, 2.6]) for (const q of beside(house({ bare: [bare, bare] }), true)) {
      expect(q.min.z).toBeGreaterThan(-bare - 0.02);
      expect(q.max.x).toBeLessThan(8.5);
    }
  });
  it('leaves everything else on the front where it was', () => {
    const [plain, dressed] = [parts(house()), parts(house({ bare: [0, 2.6] }))];
    const has = new Set(dressed.map((q) => JSON.stringify([q.min, q.max])));
    expect(plain.every((q) => has.has(JSON.stringify([q.min, q.max])))).toBe(true);
  });
  // (Open all the way it is a wall of its own on the map, with windows, and that one stands there.)
  it('is bare as far back as the next building, and is not counted with none', () => {
    // A house next door from 1.5 m behind the front's line; the front runs along +x, so its back is towards -z.
    const indoors = (x: number, z: number): boolean => (x > 8 && z < -1.5) || (x > 0 && x < 8 && z < 0 && z > -9);
    expect(bareEnd({ a: [0, 0], b: [8, 0] }, 1, indoors, 3.2)).toBeCloseTo(1.5, 1);
    expect(bareEnd({ a: [0, 0], b: [8, 0] }, 0, indoors, 3.2)).toBe(0);
    expect(bareEnd({ a: [0, 0], b: [8, 0] }, 1, (x) => x > 8, 3.2)).toBe(0);
  });
  // Step 530: a house under a metre deep on the map (Oxford Street, by the building site) has a wall there of that length, and
  // the end of its rooms, 3.2 m of blank stone as high as the house, stood out behind it.
  it('is bare all the way where the house itself is not so deep, out in the open', () => {
    const f = { a: [0, 0], b: [8, 0] } as const;
    const thin = (x: number, z: number): boolean => x > 0 && x < 8 && z < 0 && z > -0.8;
    expect(bareEnd(f, 1, thin, 3.2)).toBe(3.2);
    expect(bareEnd(f, 0, thin, 3.2)).toBe(3.2);
    // As deep as that, or with a house across a slit from it, it is not.
    expect(bareEnd(f, 1, (x, z) => x > 0 && x < 8 && z < 0 && z > -9, 3.2)).toBe(0);
    expect(bareEnd(f, 1, (x, z) => thin(x, z) || x > 9.2, 3.2)).toBe(0);
  });
});
