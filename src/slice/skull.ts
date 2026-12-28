import * as THREE from 'three';
import type { Kit } from './kit';

const BONE = 0xe8e0cc;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.66 + 0.24 * n.y + 0.24 * Math.max(0, n.z);

/** GFX-MAP, step 427: a skull a hand high, its foot at (x, y, z), looking out (+z), crowned a little to one side. It was a ball with a box under it. */
export function skull(k: Kit, x: number, y: number, z: number): void {
  const ball = (dx: number, dy: number, dz: number, rx: number, ry: number, rz: number, c = BONE, n = k.lean ? 10 : 16): void =>
    k.add('shop', new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(rx, ry, rz).translate(x + dx, y + dy, z + dz), c, c === BONE ? lit : undefined);
  ball(0, 0.165, -0.02, 0.088, 0.085, 0.108);
  // Cheekbones, the brow, the upper jaw, the chin.
  for (const s of [-1, 1]) {
    ball(s * 0.055, 0.1, 0.045, 0.026, 0.02, 0.035, BONE, 6);
    ball(s * 0.034, 0.158, 0.068, 0.034, 0.014, 0.022, BONE, 6);
    ball(s * 0.034, 0.126, 0.075, 0.0235, 0.0225, 0.014, 0x171216, 7);
  }
  k.poly('shop', [[x - 0.012, y + 0.085, z + 0.092], [x + 0.012, y + 0.085, z + 0.092], [x, y + 0.112, z + 0.093]], 0x171216);
  ball(0, 0.075, 0.045, 0.04, 0.034, 0.046, BONE, 7);
  ball(0, 0.028, 0.034, 0.044, 0.026, 0.046, BONE, 7);
  k.box('shop', x, y + 0.049, z + 0.078, 0.056, 0.014, 0.006, 0x3a2f2a);
  for (let i = 0; i < 6; i++) for (const s of [0, 1]) k.box('shop', x - 0.0225 + i * 0.009, y + 0.044 + s * 0.013, z + 0.08, 0.0075, 0.011, 0.006, 0xf6f0de);
  k.move(x + 0.018, y + 0.228, z - 0.02, () => {
    k.tube('shop', 0, 0, 0, 0.062, 0.06, 0.02, 0xd6b060, 12, true);
    for (let i = 0; i < 6; i++) {
      const [c, s] = [Math.cos(i * 1.047), Math.sin(i * 1.047)];
      k.add('shop', new THREE.ConeGeometry(0.017, 0.045, 5).translate(c * 0.06, 0.04, s * 0.06), 0xd6b060);
    }
  }, 0, 0, -0.16);
}
