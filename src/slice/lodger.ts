import * as THREE from 'three';
import { WINDOWS } from '../config';
import { hash01 } from '../map/geom2d';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 294: somebody at home, stood at an upstairs window with the lamp behind them; half of them at their phone.
 * A few plain shapes, seen from the hips up through glass from the street, with the lamp's light worked out here: the rooms' own
 * material has none.
 */
export interface Lodger {
  /** Between the feet, at the height of the sill, behind the glass. */
  x: number;
  y: number;
  z: number;
  lamp: THREE.Vector3;
  color: number;
  seed: number;
  /** What the rooms' light is there, if not a home's (`roomLit`). */
  mat?: string;
  /** How many times a lamp's light (1): tubes all over the ceiling. */
  power?: number;
}

/** Whether somebody stands in a room, by the same draw (0 to 1) that lit it (`homeLight`): a further digit of it, so that nothing else in the street is drawn anew. */
export const whoIsIn = (draw: number): boolean => (draw * 9973) % 1 < WINDOWS.home.people;

const SKIN = [0xf0c8a8, 0xd9a67e, 0xa8734d, 0x6e4630, 0xe2b48f] as const;
const HAIR = [0x1c1512, 0x3a2519, 0x6b4a2c, 0x9a9690, 0xb08a4e] as const;
const CLOTH = [0x8a2f33, 0x34506e, 0xc9c2b2, 0x3f5b46, 0x5a4468, 0xb98a3c, 0x2b2d33] as const;

export function lodger(k: Kit, o: Lodger): void {
  const of = <T>(list: readonly T[], salt: number): T => list[Math.floor(hash01(o.seed, salt) * list.length)]!;
  const tall = 0.92 + hash01(o.seed, 1) * 0.2;
  const turn = (hash01(o.seed, 2) - 0.5) * 1.6;
  const frame = new THREE.Matrix4().makeRotationY(turn).setPosition(o.x, o.y + tall, o.z);
  const lampColor = new THREE.Color(o.color);
  const to = new THREE.Vector3();
  const { power = 1 } = o;
  /** The lamp's light on it, and a little from the walls. */
  const lit = (p: THREE.Vector3, n: THREE.Vector3): number => 0.1 * power * power + (0.95 * power * Math.max(0, n.dot(to.copy(o.lamp).sub(p).normalize()))) / (0.6 + 0.6 * p.distanceToSquared(o.lamp));
  const put = (g: THREE.BufferGeometry, color: number): void => k.add(o.mat ?? 'roomLit', g.applyMatrix4(frame), new THREE.Color(color).multiply(lampColor).getHex(), lit);
  const skin = of(SKIN, 3);
  const cloth = of(CLOTH, 4);
  // From the top of the head (y 0) down to the hips.
  const body = ([[0.165, -0.98], [0.15, -0.78], [0.185, -0.52], [0.195, -0.4], [0.165, -0.325], [0.06, -0.275], [0.052, -0.2]] as const).map(([r, y]) => new THREE.Vector2(r, y));
  put(new THREE.LatheGeometry(body, 9).scale(1, 1, 0.62), cloth);
  put(new THREE.SphereGeometry(0.1, 9, 7).scale(0.82, 1.2, 0.95).translate(0, -0.13, 0.012), skin);
  const long = hash01(o.seed, 5) < 0.45;
  put(new THREE.SphereGeometry(0.112, 9, 4, 0, Math.PI * 2, 0, Math.PI * (long ? 0.62 : 0.5)).scale(0.86, 1.1, 0.98).rotateX(-0.45).translate(0, -0.112, -0.012), of(HAIR, 6));
  if (long) put(new THREE.SphereGeometry(0.1, 7, 5).scale(0.95, 1.35, 0.5).translate(0, -0.2, -0.06), of(HAIR, 6));
  const limb = (a: readonly [number, number, number], b: readonly [number, number, number], r: number, color: number): void => {
    const [A, B] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const d = B.clone().sub(A);
    put(new THREE.CylinderGeometry(r * 0.82, r, d.length(), 5, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), color);
  };
  const phone = hash01(o.seed, 7) < 0.5;
  for (const s of [-1, 1] as const) {
    const [shoulder, hand] = [[s * 0.185, -0.37, 0] as const, phone && s > 0 ? ([0.05, -0.46, 0.25] as const) : ([s * 0.2, -0.95, 0.06] as const)];
    const elbow = phone && s > 0 ? ([0.225, -0.64, 0.07] as const) : ([s * 0.235, -0.66, -0.01] as const);
    limb(shoulder, elbow, 0.052, cloth);
    limb(elbow, hand, 0.042, hash01(o.seed, 8) < 0.5 ? cloth : skin);
  }
  if (phone) {
    // Its light, towards the face.
    const g = new THREE.PlaneGeometry(0.075, 0.15).rotateX(-0.5).rotateY(Math.PI).translate(0.04, -0.4, 0.262);
    k.add('strip', g.applyMatrix4(frame), 0xa8c4ff);
    k.add(o.mat ?? 'roomLit', new THREE.PlaneGeometry(0.08, 0.155).rotateX(0.5).translate(0.04, -0.4, 0.268).applyMatrix4(frame), 0x101114);
  }
}
