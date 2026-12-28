import * as THREE from 'three';

/**
 * GFX-MAP, step 638. Three draws a see-through material that shows both its sides twice, back then front, and marks it as changed
 * before each, so that its shader is looked up afresh both times. Panes, stickers and light on the ground are flat: once will do.
 */
export function once(m: THREE.Material): void {
  if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
}

/** `once` for everything under `root`. Before the shaders are asked for: drawn once, it is another shader. */
export function onePass(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(m)) m.forEach(once);
    else if (m) once(m);
  });
}
