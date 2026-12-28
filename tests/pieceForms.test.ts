import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DISSOLVE, GFX } from '../src/config';
import { dissolveTime } from '../src/render/dissolve';
import { Kit } from '../src/slice/kit';
import { twoForms } from '../src/slice/pieceForms';

// GFX-MAP, step 204: a big thing that stands by itself is all there from close by, and plainer from across the square.
describe('a piece with two forms', () => {
  it('gives one for the other, a pixel at a time, by how far off it is', () => {
    const k = new Kit();
    k.lite = GFX.fronts;
    k.box('stone', 0, 0, 0, 4, 4, 4);
    k.box('stone', 0, 4, 0, 0.1, 0.1, 0.1);
    let far = 100;
    const { group, tick } = twoForms(k, new Map([['stone', new THREE.MeshStandardMaterial()]]), undefined, () => far);
    const [full, lite] = group.children as THREE.Group[];
    const tris = (g: THREE.Object3D): number => (g.children[0] as THREE.Mesh).geometry.getAttribute('position').count;
    expect(tris(full!)).toBeGreaterThan(tris(lite!));
    const seen = (): boolean[] => [full!.visible, lite!.visible];
    const at = new THREE.Vector3();
    dissolveTime.value = 10;
    tick(at);
    expect(seen()).toEqual([false, true]);
    far = GFX.fronts.full - 1;
    tick(at);
    expect(seen()).toEqual([true, true]);
    dissolveTime.value += DISSOLVE.town + 0.1;
    tick(at);
    expect(seen()).toEqual([true, false]);
    far = (GFX.fronts.full + GFX.fronts.lite) / 2;
    tick(at);
    expect(seen()).toEqual([true, false]);
    // Both throw a shadow: nothing else does it for them.
    for (const g of [full!, lite!]) expect((g.children[0] as THREE.Mesh).castShadow).toBe(true);
  });
});
