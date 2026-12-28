import * as THREE from 'three';
import { lookOf } from './dining';
import type { Kit } from './kit';
import { type Room, spots } from './taproom';

/**
 * GFX-MAP, step 435: souvenir shops by their names. Made Elsewhere has not finished unpacking: cartons, arrows up, full of
 * little telephone boxes; By No Appointment has a guard out, in his box, for nobody; Crown & Tat keeps its bears (`shops.ts`).
 */
export type Souvenirs = 'cartons' | 'guards';
let byLook: Map<number, Souvenirs> | undefined;
export function souvenirsOf(look: number): Souvenirs | undefined {
  byLook ??= new Map([[lookOf('sg:MADE ELSEWHERE'), 'cartons'], [lookOf('sg:BY NO APPOINTMENT'), 'guards']]);
  return byLook.get(look);
}
export const SOUVENIR_WALL: Readonly<Record<Souvenirs, number>> = { cartons: 0xb8a68a, guards: 0x2c4a7a };

const GILT = 0xd8ae4c;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.72 + 0.2 * n.y + 0.28 * Math.max(0, n.z);

/** A telephone box, `h` high: too small to use, which nobody has noticed. */
function callBox(k: Kit, x: number, y: number, z: number, h: number): void {
  const w = h * 0.38;
  const R = 0xc4261e;
  k.box('shop', x, y, z, w, h * 0.92, w, R);
  k.box('shop', x, y + h * 0.92, z, w * 0.86, h * 0.08, w * 0.86, R);
  k.box('bulb', x, y + h * 0.82, z + w * 0.502, w * 0.72, h * 0.06, 0.002, 0xfff0d0);
  k.box('shop', x, y + h * 0.14, z + w * 0.502, w * 0.72, h * 0.62, 0.002, 0xc8dce4);
  k.fine(() => {
    for (let i = 1; i < 5; i++) k.box('shop', x, y + h * (0.14 + i * 0.124), z + w * 0.506, w * 0.72, h * 0.018, 0.003, R);
    for (const a of [-0.12, 0.12]) k.box('shop', x + a * w, y + h * 0.14, z + w * 0.506, h * 0.014, h * 0.62, 0.003, R);
  });
}

/** A carton: open at the top with something in it, or shut and taped; arrows on it saying which way is up. */
function carton(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, open: boolean): void {
  const C = 0xc89a62;
  if (!open) {
    k.box('shop', x, y, z, w, h, d, C);
    k.box('shop', x, y + h, z, 0.05, 0.002, d, 0xe6d6b0);
    k.box('shop', x, y + h - 0.07, z + d / 2, 0.05, 0.07, 0.003, 0xe6d6b0);
  } else {
    k.box('shop', x, y, z, w, h * 0.55, d, 0x8a6a42);
    for (const s of [-1, 1]) {
      k.box('shop', x, y, z + s * (d / 2 - 0.006), w, h, 0.012, C);
      k.box('shop', x + s * (w / 2 - 0.006), y, z, 0.012, h, d, C);
      k.poly('shop', [[x + (s * w) / 2, y + h, z - d / 2], [x + (s * w) / 2, y + h, z + d / 2], [x + s * (w / 2 + 0.07), y + h - 0.06, z + d / 2], [x + s * (w / 2 + 0.07), y + h - 0.06, z - d / 2]], 0xb4864e);
    }
    // Straw.
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const [px, pz] = [x + Math.cos(a) * w * 0.3, z + Math.sin(a) * d * 0.3];
      k.rod('shop', [px, y + h * 0.55, pz], [px + Math.cos(a) * 0.05, y + h + 0.03, pz + 0.03 * Math.sin(a)], 0.006, 0xe8cf84, 3);
    }
  }
  const at = z + d / 2 + 0.003;
  for (const s of [-1, 1]) {
    const ax = x + s * Math.min(0.055, w * 0.16) + w * 0.24 * (open ? 1 : -1);
    k.box('shop', ax, y + h * 0.28, at, 0.016, h * 0.26, 0.002, 0x2a2420);
    k.poly('shop', [[ax - 0.028, y + h * 0.52, at + 0.001], [ax + 0.028, y + h * 0.52, at + 0.001], [ax, y + h * 0.7, at + 0.001]], 0x2a2420);
  }
}

/** A guard in red, shoulders back, `h` to the top of his hat. */
function guard(k: Kit, x: number, y: number, z: number, h: number, small = false): void {
  const s = h / 1.4;
  const RED = 0xc4261e;
  const seg = small ? 7 : k.lean ? 8 : 14;
  const tube = (dx: number, y0: number, r0: number, r1: number, t: number, c: number, dz = 0): void => k.tube('shop', x + dx * s, y + y0 * s, z + dz * s, r0 * s, r1 * s, t * s, c, seg);
  k.box('shop', x, y, z + 0.02 * s, 0.3 * s, 0.05 * s, 0.24 * s, 0x16161a, 0.01);
  for (const a of [-1, 1]) {
    tube(a * 0.066, 0.05, 0.058, 0.062, 0.42, 0x1a1e2c);
    k.box('shop', x + a * 0.13 * s, y + 0.06 * s, z, 0.008 * s, 0.4 * s, 0.03 * s, RED);
  }
  tube(0, 0.45, 0.145, 0.125, 0.14, RED);
  tube(0, 0.59, 0.125, 0.155, 0.26, RED);
  tube(0, 0.85, 0.155, 0.06, 0.05, RED);
  tube(0, 0.575, 0.138, 0.138, 0.045, 0xf4f1e8);
  k.box('shop', x, y + 0.57 * s, z + 0.137 * s, 0.06 * s, 0.055 * s, 0.01, GILT);
  for (let i = 0; i < 4; i++) k.ball('shop', x, y + (0.65 + i * 0.055) * s, z + (0.137 + i * 0.006) * s, 0.013 * s, GILT, 1, 5);
  for (const a of [-1, 1]) {
    k.rod('shop', [x + a * 0.175 * s, y + 0.83 * s, z], [x + a * 0.19 * s, y + 0.5 * s, z + 0.01 * s], 0.042 * s, RED, 8);
    k.ball('shop', x + a * 0.19 * s, y + 0.47 * s, z + 0.01 * s, 0.042 * s, 0xf4f1e8, 1, 6);
    k.box('shop', x + a * 0.16 * s, y + 0.86 * s, z, 0.1 * s, 0.018 * s, 0.1 * s, GILT);
  }
  // The face of one to whom nothing has ever been said; cheeks; a strap under the lip.
  tube(0, 0.9, 0.082, 0.09, 0.17, 0xe8b890);
  for (const a of [-1, 1]) {
    k.ball('shop', x + a * 0.034 * s, y + 1.01 * s, z + 0.082 * s, 0.011 * s, 0x17110c, 1, 5);
    k.ball('shop', x + a * 0.052 * s, y + 0.965 * s, z + 0.068 * s, 0.018 * s, 0xe07a6a, 1, 5);
  }
  k.box('shop', x, y + 0.945 * s, z + 0.086 * s, 0.05 * s, 0.008 * s, 0.008 * s, 0x6a3a2a);
  k.box('shop', x, y + 0.915 * s, z + 0.083 * s, 0.1 * s, 0.012 * s, 0.012 * s, GILT);
  tube(0, 1.05, 0.108, 0.118, 0.16, 0x141416);
  k.add('shop', new THREE.SphereGeometry(0.118 * s, seg, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.6, 1).translate(x, y + 1.21 * s, z), 0x141416, lit);
  // In place of a rifle, a telephone.
  k.box('shop', x + 0.19 * s, y + 0.5 * s, z + 0.055 * s, 0.075 * s, 0.15 * s, 0.014 * s, 0x16161a);
  k.box('bulb', x + 0.19 * s, y + 0.512 * s, z + 0.063 * s, 0.062 * s, 0.126 * s, 0.002, 0xa8d0f0);
}

export function souvenirs(k: Kit, q: Room): void {
  const kind = souvenirsOf(q.look);
  if (!kind || q.depth < 1) return;
  if (kind === 'cartons') {
    spots(q, 1.25, 0.6).forEach((x, i) => {
      const f = i % 2 ? -1 : 1;
      carton(k, x - f * 0.26, 0.3, -0.62, 0.56, 0.42, 0.4, false);
      carton(k, x + f * 0.28, 0.3, -0.62, 0.44, 0.34, 0.4, false);
      carton(k, x - f * 0.24, 0.72, -0.62, 0.42, 0.3, 0.34, true);
      for (let j = 0; j < 6; j++) callBox(k, x - f * 0.24 + ((j % 3) - 1) * 0.115, 0.885, -0.69 + (j > 2 ? 0.13 : 0), 0.24);
      callBox(k, x + f * 0.28, 0.64, -0.6, 0.62);
      k.box('shop', x, 0, -0.52, 1.16, 0.3, 0.7, 0x9a8460);
      for (let j = 0; j < 7; j++) callBox(k, x + (j - 3) * 0.16, 0.3, -0.27, 0.27);
    });
    return;
  }
  // A sentry box to each window, and him in it; smaller ones before him, who will take over.
  spots(q, 1.5, 0.62).forEach((x) => {
    k.box('shop', x, 0, -0.52, 1.2, 0.3, 0.72, 0x7a1c22);
    k.box('shop', x, 0.3, -0.52, 1.22, 0.02, 0.74, GILT);
    const y = 0.32;
    k.box('shop', x, y, -0.84, 0.66, 1.62, 0.03, 0x1c2438);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) k.box('shop', x + s * 0.33, y + i * 0.27, -0.64, 0.035, 0.27, 0.4, i % 2 ? 0xf2efe6 : 0x23408a);
      k.poly('shop', [[x, y + 1.9, -0.43], [x + s * 0.39, y + 1.6, -0.43], [x + s * 0.39, y + 1.6, -0.86], [x, y + 1.9, -0.86]], 0x23408a);
    }
    k.poly('shop', [[x - 0.36, y + 1.62, -0.435], [x + 0.36, y + 1.62, -0.435], [x, y + 1.88, -0.435]], 0xf2efe6);
    k.ball('shop', x, y + 1.72, -0.43, 0.045, GILT, 1, 8);
    k.box('bulb', x, y + 1.585, -0.6, 0.3, 0.012, 0.06, 0xffe6b8);
    guard(k, x, y, -0.62, 1.4);
    for (const s of [-1, 1]) guard(k, x + s * 0.47, y, -0.34, 0.52, true);
  });
}
