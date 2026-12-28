import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { pastEnd } from '../src/slice/rooms';
import { shopfront, type ShopSpec } from '../src/slice/shops';

// GFX-MAP, step 351: at a corner with its point cut off, the floor of the shop that has it stopped short of its window round the corner, and the pavement showed.
describe('the floor of a corner shop', () => {
  // A front along x (its inside is at -z), a cut-off point, and the street round the corner along z.
  const f = { a: [0, 0], b: [8, 0] } as const;
  const o = { a: [8.7, -0.9], b: [8.7, -9] } as const;
  it('goes on as far as the glass round the corner, from where that glass begins', () => {
    const p = pastEnd(f, o, 1, 4, 0)!;
    expect(p.out).toBeCloseTo(0.68);
    expect(p.from).toBeCloseTo(0.9);
  });
  it('is as it was at a corner that comes to a point, and where the other street slants in', () => {
    expect(pastEnd(f, { a: [8, 0], b: [8, -9] }, 1, 4, 0)).toBeNull();
    expect(pastEnd(f, { a: [8.3, -0.5], b: [6, -9] }, 1, 4, 0)).toBeNull();
  });
  it('is laid there, with its boards and its ceiling, and not on the pavement before the cut', () => {
    const s: ShopSpec = { id: 't_corner', paint: 0x223366, accent: 0xffffff, sign: 'sg:MILK', goods: 'shelves', door: 0.5, lights: 4, riser: 0.35, depth: 4, open: [false, true], past: [null, { out: 0.7, from: 0.9 }] };
    const k = new Kit();
    shopfront(k, 8, s, new Rng(7));
    const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('shop')!;
    const down = (g: THREE.BufferGeometry, x: number, z: number, y0: number, y1: number): boolean => {
      const hit = new THREE.Raycaster(new THREE.Vector3(x, y1, z), new THREE.Vector3(0, -1, 0), 0, y1 - y0).intersectObject(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
      return hit.length > 0;
    };
    const at = (x: number, z: number, y0: number, y1: number): number => parts.filter((g) => down(g, x, z, y0, y1)).length;
    expect(at(8.51, -2.03, 0, 0.1)).toBeGreaterThan(0);
    expect(at(8.51, -2.03, 3, 3.2)).toBeGreaterThan(0);
    expect(at(8.6, -0.2, 0, 0.1)).toBe(0);
    expect(at(8.6, -0.2, 3, 3.2)).toBe(0);
  });
});
