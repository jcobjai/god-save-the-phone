import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { shopfront, type ShopSpec } from '../src/slice/shops';

// GFX-MAP, step 355: since shops have floors (step 321) theirs lay over the tiles before the door too: all that showed of them was one row of white squares.
const base: ShopSpec = { id: 't', paint: 0x223366, accent: 0xffffff, sign: 'sg:X', goods: 'shelves', door: 0.5, lights: 4, riser: 0.35, depth: 4 };
const plate = { metal: 0x8a8d90 } as unknown as NonNullable<ShopSpec['modern']>;
const under = (s: ShopSpec, z: number): string => {
  const k = new Kit();
  shopfront(k, 7, s, new Rng(7));
  const names = new Set(k.pack(false).map((p) => p.name));
  const g = k.build(new Map([...names].map((n) => [n, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })])));
  g.updateMatrixWorld(true);
  // Down through the middle of the doorway, from below the handles.
  const seen = new Map<string, number>();
  for (let x = 0.5; x < 6.5; x += 0.05) {
    const h = new THREE.Raycaster(new THREE.Vector3(x, 0.3, z), new THREE.Vector3(0, -1, 0)).intersectObjects(g.children)[0];
    if (h && h.point.y < 0.06) seen.set(h.object.name.slice(6), (seen.get(h.object.name.slice(6)) ?? 0) + 1);
  }
  return [...seen].map(([n, c]) => `${n}:${c > 8 ? 'much' : 'little'}`).join(' ');
};

describe('the way in to a shop', () => {
  for (const goods of ['shelves', 'theatre', 'cakes', 'rails'] as const)
    it(`is tiled up to the door (${goods})`, () => {
      expect(under({ ...base, goods }, -0.2)).toContain('mosaic:much');
      expect(under({ ...base, goods }, -0.6)).toContain('mosaic:much');
      expect(under({ ...base, goods }, -1.1)).not.toContain('mosaic');
    });
  it('is stone with a mat before a glass door', () => {
    expect(under({ ...base, modern: plate }, -0.05)).toContain('granite:much');
    expect(under({ ...base, modern: plate }, -0.4)).toContain('paint:much');
  });
});
