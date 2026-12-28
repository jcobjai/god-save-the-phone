import * as THREE from 'three';
import { lookOf } from './dining';
import type { Kit } from './kit';
import { label } from './packets';
import { type Room, spots } from './taproom';

/**
 * GFX-MAP, step 434: chemists by their names. Bitter Pill shows one pill, on a cushion, under a dome, as a crown is shown;
 * Mostly Shampoo is mostly shampoo; Crown Chemist keeps its great jars of coloured water (`cabinets.ts`).
 */
export type Dispensary = 'pill' | 'shampoo';
let byLook: Map<number, Dispensary> | undefined;
export function dispensaryOf(look: number): Dispensary | undefined {
  byLook ??= new Map([[lookOf('sg:BITTER PILL'), 'pill'], [lookOf('sg:MOSTLY SHAMPOO'), 'shampoo']]);
  return byLook.get(look);
}

/** Shelf by shelf, the colours it comes in. */
export const SHAMPOO = [0xe8569a, 0x35b0c8, 0xf0b030, 0x7a5ac8, 0x5ab85a, 0xf07040] as const;
const GILT = 0xd8ae4c;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.74 + 0.2 * n.y + 0.26 * Math.max(0, n.z);

/** A flat bottle with a pump to it. */
export function pump(k: Kit, x: number, y: number, z: number, h: number, c: number, far = false): void {
  const w = h * 0.36;
  if (far) {
    // One of many at the back.
    k.box('shop', x, y, z, w, h * 0.76, w * 0.62, c);
    k.box('shop', x + w * 0.08, y + h * 0.76, z, w * 0.56, h * 0.2, w * 0.3, 0xf4f2ec);
    return;
  }
  k.box('shop', x, y, z, w, h * 0.74, w * 0.62, c);
  label(k, 7, x, y + h * 0.14, z + w * 0.314, w * 0.78, h * 0.42);
  k.box('shop', x, y + h * 0.74, z, w * 0.4, h * 0.1, w * 0.4, 0xf4f2ec);
  k.box('shop', x + w * 0.12, y + h * 0.84, z, w * 0.62, h * 0.09, w * 0.26, 0xf4f2ec);
}

function pill(k: Kit, x: number, y: number, z: number): void {
  k.box('shop', x, 0, z, 0.8, y, 0.44, 0xf2efe6, 0.01);
  k.box('shop', x, y, z, 0.84, 0.035, 0.48, GILT);
  k.box('shop', x, y + 0.035, z, 0.56, 0.1, 0.36, 0x5a1c34, 0.04);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.ball('shop', x + a * 0.27, y + 0.05, z + b * 0.17, 0.022, GILT, 1, 6);
  // The pill: half of it one colour, half the other, asleep on its side.
  const seg = k.lean ? 10 : 16;
  k.move(x, y + 0.235, z, () => {
    for (const s of [-1, 1]) {
      const c = s < 0 ? 0xd8322c : 0xf6f2e8;
      k.add('shop', new THREE.CylinderGeometry(0.105, 0.105, 0.15, seg, 1, true).rotateZ(Math.PI / 2).translate(s * 0.075, 0, 0), c, lit);
      k.add('shop', new THREE.SphereGeometry(0.105, seg, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ((-s * Math.PI) / 2).translate(s * 0.15, 0, 0), c, lit);
    }
    k.add('shop', new THREE.TorusGeometry(0.106, 0.004, 4, seg).rotateY(Math.PI / 2), GILT, lit);
  }, 0.35, 0, 0.1);
  // Posts and a cord, so that nobody takes it.
  for (const s of [-1, 1]) {
    k.tube('shop', x + s * 0.4, y + 0.035, z + 0.17, 0.012, 0.012, 0.24, GILT, 6);
    k.ball('shop', x + s * 0.4, y + 0.29, z + 0.17, 0.022, GILT, 1, 6);
  }
  let last: [number, number, number] | undefined;
  for (let i = 0; i <= 8; i++) {
    const t = i / 4 - 1;
    const p: [number, number, number] = [x + t * 0.4, y + 0.17 + 0.09 * t * t, z + 0.17];
    if (last) k.rod('shop', last, p, 0.01, 0xa3222c, 4);
    last = p;
  }
  k.box('bulb', x, y + 0.036, z + 0.2, 0.3, 0.006, 0.02, 0xfff2d0);
}

export function dispensaryWindow(k: Kit, q: Room, kind: Dispensary): void {
  if (kind === 'pill') {
    // One to a window: there is only the one.
    for (const x of spots(q, 2.6, 0.44)) pill(k, x, 0.72, -0.44);
    return;
  }
  spots(q, 1.0, 0.46).forEach((x, i) => {
    // Steps of it, a colour to each, the great bottle at the top.
    for (const [row, z] of [-0.24, -0.4, -0.58].entries()) {
      const y = 0.46 + row * 0.2;
      k.box('shop', x, 0, z, 0.9, y, 0.17, 0xf8f4f0);
      k.box('shop', x, y - 0.03, z + 0.086, 0.9, 0.03, 0.004, SHAMPOO[(i + row) % 6]!);
      if (row === 2) pump(k, x, y, z, 0.62, SHAMPOO[(i + 2) % 6]!);
      for (let j = 0; j < 7; j++) {
        const px = (j - 3) * 0.125;
        if (row < 2 || Math.abs(px) > 0.2) pump(k, x + px, y, z, row === 2 ? 0.26 : 0.2, SHAMPOO[(i + row) % 6]!);
      }
    }
  });
}
