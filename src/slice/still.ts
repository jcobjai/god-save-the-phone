import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * GFX-MAP, step 26: everything under `root`, which will never move, as one mesh for each material and shadow setting, in
 * `root`'s own frame. Meshes whose shapes cannot be joined (different attributes) are returned as they were, placed.
 */
export function mergeStill(root: THREE.Object3D): THREE.Mesh[] {
  root.updateMatrixWorld(true);
  const back = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4();
  const lots = new Map<string, { material: THREE.Material; shadow: boolean; parts: THREE.BufferGeometry[] }>();
  const ids = new Map<THREE.Material, number>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const material = o.material as THREE.Material;
    if (!ids.has(material)) ids.set(material, ids.size);
    const key = `${ids.get(material)}-${o.castShadow}`;
    let lot = lots.get(key);
    if (!lot) lots.set(key, (lot = { material, shadow: o.castShadow, parts: [] }));
    lot.parts.push((o.geometry as THREE.BufferGeometry).clone().applyMatrix4(m.multiplyMatrices(back, o.matrixWorld)));
  });
  const out: THREE.Mesh[] = [];
  for (const lot of lots.values()) {
    const joined = lot.parts.length > 1 ? mergeGeometries(lot.parts) : lot.parts[0]!;
    for (const g of joined ? [joined] : lot.parts) {
      const mesh = new THREE.Mesh(g, lot.material);
      mesh.castShadow = lot.shadow;
      out.push(mesh);
    }
  }
  return out;
}
