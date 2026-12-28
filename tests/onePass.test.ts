import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { onePass } from '../src/render/onePass';

const twice = (m: THREE.Material): boolean => m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass;

describe('glass is drawn once (step 638; three draws a two-sided see-through thing twice, and looks its shader up again each time)', () => {
  it('in everything under a root', () => {
    const root = new THREE.Group();
    const glass = new THREE.MeshPhysicalMaterial({ transparent: true, side: THREE.DoubleSide });
    const solid = new THREE.MeshBasicMaterial();
    root.add(new THREE.Group().add(new THREE.Mesh(new THREE.BufferGeometry(), glass)), new THREE.Mesh(new THREE.BufferGeometry(), [solid, glass.clone()]));
    onePass(root);
    expect(twice(glass)).toBe(false);
    expect(solid.forceSinglePass).toBe(false);
    expect(glass.side).toBe(THREE.DoubleSide);
    const pair = (root.children[1] as THREE.Mesh).material as THREE.Material[];
    expect(pair.some(twice)).toBe(false);
  });
});
