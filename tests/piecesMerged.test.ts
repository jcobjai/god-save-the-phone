import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { NavData } from '../src/map/types';
import { flowerBeds } from '../src/slice/beds';
import { planFor } from '../src/slice/merge';

// GFX-MAP, step 202: what stands by itself in the street (beds, sites, play areas, the hut) was a draw for each of its
// materials, with pictures of its own on the graphics card: the same ones the walls beside it read from the stack.
describe('a piece of its own is drawn as a block of street is', () => {
  const plain = (): THREE.Material => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mats = new Map<string, THREE.Material>([['canvas', plain()], ['blown', plain()], ['crown', plain()], ['surf', plain()]]);
  mats.get('crown')!.userData.own = true;
  const ring = [[0, 0], [4, 0], [4, 3], [0, 3]] as const;
  const nav = { beds: [ring], kerbHeight: 0.14 } as unknown as NavData;
  const names = (g: THREE.Object3D): string[] => g.children.map((o) => o.name).sort();
  it('one draw with the plan, but for its leaves, one a material without', () => {
    expect(names(flowerBeds(nav, mats)[0]!.group).length).toBeGreaterThan(1);
    const { plan } = planFor(new Map([...mats].filter(([n]) => n !== 'surf')));
    const g = flowerBeds(nav, mats, plan)[0]!.group;
    // (And its hedge, which is cut into leaves by a material of its own: step 257.)
    expect(names(g)).toEqual(['slice_crown', 'slice_surf']);
    expect((g.children.find((o) => o.name === 'slice_surf') as THREE.Mesh).geometry.getAttribute('aSurf')).toBeDefined();
  });
});
