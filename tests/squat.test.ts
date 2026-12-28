import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { type Building, building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { isSquat } from '../src/slice/squat';

// GFX-MAP, step 505: a house of 5 to 7 m was given a row of windows 0.4 m high over its shop, the cornice across them.
const house = (h: number, over: Partial<Building> = {}): Building => ({
  a: [0, 0], b: [8, 0], h, wall: 'brickRed', wallColor: 0xffffff, trim: 'portland', trimColor: 0xf0e8d6, bays: 4, storeys: 1, winW: 1.1, top: 'dentil', bands: true, quoins: true, giant: true, boxes: true, caps: [true, true], bare: [6, 6],
  win: { dress: 'flat', panes: [3, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xffffff } as Building['win'],
  shop: { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 }, ...over,
});
const made = (b: Building, w = 8): { m: string; b: THREE.Box3 }[] => {
  const k = new Kit();
  k.lean = true;
  building(k, w, b, new Rng(3));
  return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) =>
    l.map((g) => ({ m, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute) })),
  );
};

describe('a house too low for a floor over its shop', () => {
  it('is told by its height, and not of an office', () => {
    expect(isSquat(house(6))).toBe(true);
    expect(isSquat(house(5))).toBe(true);
    expect(isSquat(house(8))).toBe(false);
    expect(isSquat(house(6, { office: { kind: 'frame', bays: 4, storeys: 1, tint: 0, metal: 0, panel: 0 } }))).toBe(false);
  });

  it('has no windows up there, front, side or cut corner, but panels of brick under its cornice', () => {
    for (const b of [house(6), house(5), house(6, { splay: true }), house(6, { shop: { ...house(6).shop, id: 't_cafe', goods: 'cakes' } })]) {
      const parts = made(b, b.splay ? 3 : 8);
      const glass = parts.filter((p) => /glass|pane|sash/i.test(p.m) && p.b.min.y > 4.1);
      expect(glass.length, `${b.h} ${b.splay}`).toBe(0);
      expect(Math.max(...parts.filter((p) => p.m === 'brickRed').map((p) => p.b.max.y))).toBeCloseTo(b.h - 0.14, 1);
    }
    // Piers stand out from the wall between them.
    expect(made(house(6)).filter((p) => p.m === 'brickRed' && p.b.min.y > 4 && p.b.max.z > 0.03 && p.b.max.x - p.b.min.x < 0.6 && p.b.max.y - p.b.min.y > 0.5).length).toBeGreaterThanOrEqual(3);
    // Step 532: and they read from across the street: a lozenge or a slab of the trim's stone in each, a course of it under them.
    const stone = made(house(6)).filter((p) => p.m === 'portland' && p.b.min.y > 3.95 && p.b.max.y < 5.4 && p.b.max.z > 0.02 && p.b.max.z < 0.12);
    expect(stone.filter((p) => p.b.max.x - p.b.min.x < 2).length).toBeGreaterThanOrEqual(3);
    expect(stone.some((p) => p.b.max.x - p.b.min.x > 7)).toBe(true);
    // A higher house keeps its windows.
    expect(made(house(8)).filter((p) => p.b.min.y > 4.1 && p.b.max.y < 7.6 && !/brick|portland/.test(p.m)).length).toBeGreaterThan(4);
  });
});
