import * as THREE from 'three';
import { GFX } from '../config';

const at = new THREE.Vector4();

/**
 * GFX-MAP, step 487: where the sun is in the picture (x, y: 0 to 1 across and up it) and how much there is of its beams (z):
 * all while it is in the picture, less and less as it goes out at a side, none once it is behind.
 */
export function sunSpot(dir: THREE.Vector3, viewProj: THREE.Matrix4, out: THREE.Vector3): THREE.Vector3 {
  at.set(dir.x, dir.y, dir.z, 0).applyMatrix4(viewProj);
  if (at.w <= 1e-3) return out.set(0.5, 0.5, 0);
  const [x, y] = [(at.x / at.w) * 0.5 + 0.5, (at.y / at.w) * 0.5 + 0.5];
  const off = Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5));
  return out.set(x, y, 1 - THREE.MathUtils.smoothstep(off, GFX.shafts.edge[0], GFX.shafts.edge[1]));
}
