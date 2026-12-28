import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Rng } from '../src/core/rng';
import { type Building, building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { officeOf } from '../src/slice/office';
import { backAt, windowRoom } from '../src/slice/rooms';

// GFX-MAP, step 295: the rooms behind upstairs windows are 1.6 m deep, and those in a wall a metre thick came out as grey boxes on its other face, in the passage behind it.
describe('rooms in a thin wall', () => {
  const wall = (x: number, z: number) => z < 1.02 && z > 0 && x > 0 && x < 8;
  it('are as deep as the wall where the open air is behind it', () => {
    const d = windowRoom({ a: [8, 0], b: [0, 0], behind: 1.02 }, (x, z) => wall(x, z));
    expect(d).toBeLessThan(1);
    expect(d).toBeGreaterThan(0.8);
  });
  it('are left alone where a house stands behind, or the wall is thick', () => {
    expect(windowRoom({ a: [8, 0], b: [0, 0], behind: 1.02 }, (_, z) => z > 0)).toBeUndefined();
    expect(windowRoom({ a: [8, 0], b: [0, 0], behind: 9 }, () => false)).toBeUndefined();
  });
  const shop = { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 } as const;
  for (const office of [false, true])
    it(`${office ? 'offices' : 'houses'}: nothing upstairs comes out behind`, () => {
      const spec: Building = { a: [0, 0], b: [12, 0], h: 15, wall: 'concrete', wallColor: 0xffffff, bays: 6, storeys: 3, winW: 1.1, win: { dress: 'plain', panes: [2, 2], frame: 0, stone: 'concrete', stoneColor: 0xd8d6d0, deep: 0.8 }, trim: 'concrete', trimColor: 0xd8d6d0, top: 'none', caps: [false, false], shop, office: office ? officeOf('concrete', 15, 12, 5) : undefined };
      for (let s = 1; s < 5; s++) {
        const k = new Kit();
        building(k, 12, spec, new Rng(s));
        for (const [m, list] of (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts)
          for (const g of list) {
            g.computeBoundingBox();
            const b = g.boundingBox!;
            if (['room', 'roomLit', 'workLit', 'strip', 'lamp', 'iron'].includes(m) && b.min.y > 4.4 && b.max.y < 14) expect(b.min.z, m).toBeGreaterThan(-0.82);
          }
      }
    });
  it('and the wall on the far face of it is not taken for a part of the front', () => {
    // What faces the other way and is further in than this stays: it was 1.1 m for any wall, and a wall of 1.02 m lost its far face.
    expect(backAt(1.02)).toBeLessThan(1);
    expect(backAt(1.02)).toBeGreaterThan(0.6);
    expect(backAt(9)).toBe(1.1);
    expect(backAt(0.1)).toBeGreaterThan(0.25);
  });
  it('are never too shallow for a curtain', () => expect(windowRoom({ a: [8, 0], b: [0, 0], behind: 0.1 }, () => false)).toBeGreaterThanOrEqual(GFX.room.thin));
});
