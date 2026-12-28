import * as THREE from 'three';

const dir = new THREE.Vector3();
const side = new THREE.Vector3();
const elbow = new THREE.Vector3();
const x = new THREE.Vector3();
const y = new THREE.Vector3();
const z = new THREE.Vector3();

/** A part that hangs down -y from its joint, put at `from` and aimed at `to`, its front kept towards -z. */
function aim(from: THREE.Vector3, to: THREE.Vector3, out: THREE.Matrix4): void {
  y.subVectors(from, to).normalize();
  if (Math.abs(y.z) > 0.9) z.set(0, y.z > 0 ? -1 : 1, 0);
  else z.set(0, 0, 1);
  x.crossVectors(y, z).normalize();
  z.crossVectors(x, y);
  out.makeBasis(x, y, z).setPosition(from);
}

/**
 * Two-piece arm from `shoulder` to a palm at `palm`, elbow towards `pole`; matrices for the upper and lower pieces, in the
 * same space. Allocates nothing.
 */
export function reachArm(shoulder: THREE.Vector3, palm: THREE.Vector3, pole: THREE.Vector3, l1: number, l2: number, upper: THREE.Matrix4, fore: THREE.Matrix4): void {
  dir.subVectors(palm, shoulder);
  const d = Math.min(Math.max(dir.length(), Math.abs(l1 - l2) + 1e-3), (l1 + l2) * 0.999);
  dir.normalize();
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const lift = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  side.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
  elbow.copy(shoulder).addScaledVector(dir, along).addScaledVector(side, lift);
  aim(shoulder, elbow, upper);
  aim(elbow, palm, fore);
}
