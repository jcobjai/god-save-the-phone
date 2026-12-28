import * as THREE from 'three';
import { BUSKERS } from '../config';
import { hash01 } from '../map/geom2d';
import type { Holding } from './keepers';

const TURN = Math.PI * 2;
/** How far (-1..1) the bellows of the `i`-th are out at `t` s. */
export const bellows = (i: number, t: number): number => Math.sin((t / BUSKERS.stroke + hash01(i, 91)) * TURN);

/** GFX-MAP, step 405: how somebody holds themselves who plays the accordion: both hands to it, swaying with the bellows, looking up now and then. */
export function playing(i: number, t: number, p: Holding): Holding {
  const b = bellows(i, t);
  const bar = Math.sin((t / (BUSKERS.stroke * 2) + hash01(i, 92)) * TURN);
  p.sit = false;
  p.tip = 0;
  p.armR = 0.42 + b * 0.03;
  p.armL = 0.42 - b * 0.05;
  p.elbow = 1.3 + Math.sin(t * 9 + i) * 0.02;
  p.elbowL = 1.3 + b * 0.05;
  p.twist = b * 0.09;
  p.lean = 0.02 + bar * 0.025;
  p.turn = -0.25 + 0.4 * Math.sin(t * 0.37 + i * 2.1);
  return p;
}

const OUT = new THREE.Matrix4();
const AT = new THREE.Vector3();
const BACK = new THREE.Matrix4();
/** Where it is, the right hand being at `hand` on its keys: turned with the chest by `twist`; `wide`: how far out it is drawn. */
export function squeezed(hand: THREE.Vector3, base: THREE.Matrix4, twist: number, wide: number): THREE.Matrix4 {
  AT.copy(hand).applyMatrix4(BACK.copy(base).invert());
  // Into the chest's frame and out again: it is as far before the chest as the hand is, and in its middle.
  const [c, s] = [Math.cos(twist), Math.sin(twist)];
  const out = Math.max(-0.42, Math.min(-0.27, AT.x * s + AT.z * c + 0.06));
  const y = AT.y + 0.03;
  return OUT.makeRotationY(twist).scale(AT.set(wide, 1, 1)).setPosition(out * s, y, out * c).premultiply(base);
}
