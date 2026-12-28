import * as THREE from 'three';
import { PICKUP_LOOK } from '../config';
import { Kit } from './kit';

/** GFX-MAP, step 173: an e-bike's battery, stood on end, its middle over 0: a rubber-ended case with a handle, a lock and five charge lights. */
const [CASE, BAND, RUBBER, DARK] = [0x2f7a56, 0xe8c531, 0x17181a, 0x24282a];

export function batteryPack(k: Kit): void {
  const [w, d] = [0.23, 0.17];
  k.box('trim', 0, 0, 0, w + 0.02, 0.06, d + 0.02, RUBBER, 0.02);
  k.box('gloss', 0, 0.05, 0, w, 0.42, d, CASE, 0.035);
  k.box('trim', 0, 0.455, 0, w + 0.02, 0.055, d + 0.02, RUBBER, 0.02);
  // The contacts it stands on, and the rails it slides by.
  for (const x of [-0.04, 0, 0.04]) k.box('brass', x, -0.004, 0, 0.018, 0.012, 0.05);
  for (const s of [-1, 1]) for (const z of [-0.035, 0.035]) k.box('trim', s * (w / 2 + 0.002), 0.075, z, 0.012, 0.36, 0.014, RUBBER);
  for (const s of [0, Math.PI]) k.move(0, 0, 0, () => {
    const f = d / 2;
    // A yellow panel with the bolt on it.
    k.box('gloss', 0, 0.1, f, 0.17, 0.2, 0.008, BAND);
    const bolt = new THREE.Shape(([[0.012, 0.085], [-0.042, -0.012], [-0.004, -0.012], [-0.014, -0.085], [0.042, 0.016], [0.004, 0.016]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
    k.add('trim', new THREE.ExtrudeGeometry(bolt, { depth: 0.004, bevelEnabled: false }).translate(0, 0.2, f + 0.003), RUBBER);
    // The charge lights in their black strip.
    k.box('gloss', 0, 0.345, f, 0.17, 0.045, 0.008, DARK);
    for (let i = 0; i < 5; i++) k.box('charge', -0.06 + i * 0.03, 0.358, f + 0.003, 0.02, 0.018, 0.004);
    // Screws.
    for (const x of [-1, 1]) for (const y of [0.075, 0.425]) k.ball('chrome', x * 0.09, y, f, 0.008, 0xb4b8bb, 0.5, 8);
  }, s);
  // The handle, and the lock.
  const grip = new THREE.CatmullRomCurve3([[-0.08, 0.5], [-0.078, 0.56], [-0.05, 0.595], [0.05, 0.595], [0.078, 0.56], [0.08, 0.5]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  k.add('trim', new THREE.TubeGeometry(grip, 24, 0.013, 7), RUBBER);
  k.tube('chrome', 0, 0.505, 0.045, 0.014, 0.014, 0.01, 0xb4b8bb, 14);
}

/** Built in the street's materials, and the material of its lights. */
export function batteryKit(materials: ReadonlyMap<string, THREE.Material>): [THREE.Group, THREE.MeshStandardMaterial] {
  const charge = new THREE.MeshStandardMaterial({ color: 0x0c2418, emissive: 0x5dffa0, emissiveIntensity: PICKUP_LOOK.charge, roughness: 0.4 });
  const k = new Kit();
  batteryPack(k);
  return [k.build(new Map([...materials, ['charge', charge]])), charge];
}
