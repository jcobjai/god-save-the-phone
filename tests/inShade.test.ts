import * as THREE from 'three';
import { expect, it } from 'vitest';
import { takeShade } from '../src/render/inShade';

// GFX-MAP, step 617: an officer's mug and a dropped phone shone in the shade of a street.
it('whatever solid the sun lights can be in the shade: old plain things, glass and smoke are left as they are', () => {
  const root = new THREE.Group();
  const add = (m: THREE.Material): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), m);
    root.add(new THREE.Group().add(mesh));
    return mesh;
  };
  const mug = add(new THREE.MeshStandardMaterial());
  const old = add(new THREE.MeshLambertMaterial());
  const glass = add(new THREE.MeshPhysicalMaterial({ transparent: true }));
  const lamp = add(new THREE.MeshBasicMaterial());
  takeShade(root);
  expect([mug, old, glass, lamp].map((m) => m.receiveShadow)).toEqual([true, false, false, false]);
});
