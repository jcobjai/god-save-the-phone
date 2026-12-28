import * as THREE from 'three';
import { BODY } from '../render/bodyKit';

/** Joints, in the order the skin refers to them. Left is -x (as `Figures` has it). */
export const JOINT = { pelvis: 0, chest: 1, head: 2, thighL: 3, thighR: 4, shinL: 5, shinR: 6, upperL: 7, upperR: 8, foreL: 9, foreR: 10, footL: 11, footR: 12, handL: 13, handR: 14 } as const;
export const JOINTS = 15;
/** Arms are modelled held this far out, so nothing sticks to the body. */
export const BIND_SPREAD = 0.45;
export const HIP = BODY.hip;
/** Finer than the old figures: narrower across the shoulders, and with a neck. */
export const SHOULDER: readonly [number, number, number] = [0.17, HIP + BODY.shoulder - 0.005, 0.004];
export const HEAD_UP = BODY.head + 0.047;
export const HEAD_Y = HIP + HEAD_UP;
export const HEAD_SCALE = 1.05;
export const ARM_DIR: readonly [number, number, number] = [Math.sin(BIND_SPREAD), -Math.cos(BIND_SPREAD), 0];
export const along = (d: number): [number, number, number] => [SHOULDER[0] + ARM_DIR[0] * d, SHOULDER[1] + ARM_DIR[1] * d, SHOULDER[2]];

/** Where every joint is in the modelled pose (feet at 0, facing -z). */
export function bindMatrices(): THREE.Matrix4[] {
  const T = (x: number, y: number, z: number): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(x, y, z);
  const out = Array.from({ length: JOINTS }, () => new THREE.Matrix4());
  out[JOINT.pelvis]!.copy(T(0, HIP, 0));
  out[JOINT.chest]!.copy(T(0, HIP, 0));
  out[JOINT.head]!.copy(T(0, HEAD_Y, 0));
  for (const s of [-1, 1]) {
    const R = s > 0 ? 1 : 0;
    out[JOINT.thighL + R]!.copy(T(s * BODY.hipHalf, HIP, 0));
    out[JOINT.shinL + R]!.copy(T(s * BODY.hipHalf, HIP - BODY.thigh, 0));
    out[JOINT.footL + R]!.copy(T(s * BODY.hipHalf, 0.085, 0));
    const up = T(s * SHOULDER[0], SHOULDER[1], SHOULDER[2]).multiply(new THREE.Matrix4().makeRotationZ(s * BIND_SPREAD));
    out[JOINT.upperL + R]!.copy(up);
    out[JOINT.foreL + R]!.copy(up.clone().multiply(T(0, -BODY.upperArm, 0)));
    out[JOINT.handL + R]!.copy(up.clone().multiply(T(0, -BODY.upperArm - 0.235, 0)));
  }
  return out;
}
