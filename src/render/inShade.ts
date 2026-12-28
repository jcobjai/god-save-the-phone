import * as THREE from 'three';

/** GFX-MAP, step 617: lets everything solid that the sun lights in the new picture be in the shade too (what officers and creators hold, what lies to be picked up, what is thrown). */
export function takeShade(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && !Array.isArray(o.material) && o.material instanceof THREE.MeshStandardMaterial && !o.material.transparent) o.receiveShadow = true;
  });
}
