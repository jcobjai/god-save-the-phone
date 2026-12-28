import * as THREE from 'three';
import type { Extra } from '../render/wardrobe';
import { type ShapeWanted, shapes } from './People';
import { type Dye, dyed } from './shade';

/** What `fineBags` needs made. */
export const bagShapes = (): ShapeWanted[] => [...(['tote', 'shopping', 'briefcase'] as const).map((kind): ShapeWanted => [`bag_${kind}`, 0, ['bag', kind]]), ['dog', 0, ['dog']]];

/** What people carry and walk, finely: one instanced mesh each. */
export function fineBags(root: THREE.Group): Partial<Record<Extra, THREE.InstancedMesh>> {
  const make = (g: THREE.BufferGeometry, d: Dye): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(g, dyed({ ...d, still: true }), 48);
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    m.count = 0;
    root.add(m);
    return m;
  };
  const [tote, shopping, briefcase, dog] = bagShapes().map(([key, level, recipe]) => shapes.get(key, level, recipe));
  return {
    tote: make(tote!, { stuff: 'canvasBag', tint: 0x1c3a5a, seed: 3 }),
    shopping: make(shopping!, { stuff: 'paperBag', tint: 0xb08a5c, tint2: 0x7a1c22, seed: 5 }),
    briefcase: make(briefcase!, { stuff: 'hide', tint: 0x3a2214, seed: 7 }),
    dog: make(dog!, { stuff: 'fur', tint: 0x6b4526, seed: 9 }),
  };
}
