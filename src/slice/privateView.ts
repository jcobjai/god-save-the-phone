import * as THREE from 'three';
import { lookOf } from './dining';
import type { Kit } from './kit';
import { crown } from './moneyPictures';
import { type Room, spots } from './taproom';

/**
 * GFX-MAP, step 435: galleries by their names. The Blank Wall Gallery shows its walls: each is lit, labelled and roped off,
 * and people stand before it. Money, Framed cuts out the picture. Frame of Mind has pictures (`trades.ts`).
 */
export type View = 'blank' | 'money';
let byLook: Map<number, View> | undefined;
export function viewOf(look: number): View | undefined {
  byLook ??= new Map([[lookOf('sg:BLANK WALL GALLERY'), 'blank'], [lookOf('sg:MONEY, FRAMED'), 'money']]);
  return byLook.get(look);
}
export const VIEW_WALL: Readonly<Record<View, number>> = { blank: 0xf6f4ee, money: 0x1f4a3a };

const GILT = 0xd8ae4c;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.72 + 0.2 * n.y + 0.28 * Math.max(0, n.z);

/** Nothing, hung at (x, y) on a wall, `w` by `h`: the light that falls on it, brightest where a picture's middle would be, in a gilt frame (step 571). */
export function nothing(k: Kit, x: number, y: number, z: number, w: number, h: number, yaw: number): void {
  k.move(x, y, z, () => {
    k.add('shop', new THREE.PlaneGeometry(w, h, 6, 6).translate(0, 0, 0.004), 0xfffcf0, (p) => 0.7 + 0.3 * Math.exp(-((p.x / (w * 0.36)) ** 2) - ((p.y - h * 0.08) / (h * 0.4)) ** 2));
    for (const s of [-1, 1]) {
      // Lit from over it: the lower side takes the light, the upper one is in its own shade.
      k.box('shop', 0, (s * (h - 0.08)) / 2 - 0.04, 0.03, w, 0.08, 0.05, s < 0 ? GILT : 0xb08a38);
      k.box('shop', (s * (w - 0.08)) / 2, -h / 2, 0.03, 0.08, h, 0.05, 0xc49a42);
    }
  }, yaw);
}

/** Two posts and a cord before what must not be touched. */
export function cordOff(k: Kit, x: number, z: number, w: number, c: number): void {
  for (const s of [-1, 1]) {
    k.tube('shop', x + (s * w) / 2, 0.02, z, 0.13, 0.12, 0.025, GILT, 12);
    k.tube('shop', x + (s * w) / 2, 0.04, z, 0.02, 0.02, 0.86, GILT, 6);
    k.ball('shop', x + (s * w) / 2, 0.93, z, 0.04, GILT, 1, 6);
  }
  let last: [number, number, number] | undefined;
  for (let i = 0; i <= 8; i++) {
    const t = i / 4 - 1;
    const p: [number, number, number] = [x + (t * w) / 2, 0.66 + 0.2 * t * t, z];
    if (last) k.rod('shop', last, p, 0.018, c, 5);
    last = p;
  }
}

export function viewWindow(k: Kit, q: Room, kind: View): void {
  if (q.depth < 1.2) return;
  const z = -0.5;
  spots(q, 1.9, 0.46).forEach((x, i) => {
    if (kind === 'blank') {
      // A case with nothing in it, lit, on a plinth, with a cushion to show where it would be.
      k.box('shop', x, 0, z, 0.5, 0.86, 0.5, 0xe9e6de);
      k.box('shop', x, 0.86, z, 0.54, 0.03, 0.54, 0x2a2a2e);
      k.box('shop', x, 0.89, z, 0.3, 0.06, 0.3, 0x7a1c2a, 0.02);
      for (const a of [-1, 1]) for (const b of [-1, 1]) k.box('shop', x + a * 0.25, 0.89, z + b * 0.25, 0.012, 0.6, 0.012, 0x3a3a3e);
      k.box('shop', x, 1.49, z, 0.52, 0.03, 0.52, 0x2a2a2e);
      k.box('bulb', x, 1.482, z, 0.4, 0.006, 0.4, 0xfff2d0);
      k.box('shop', x, 0.62, z + 0.252, 0.16, 0.1, 0.004, 0xffffff);
      k.box('shop', x, 0.67, z + 0.255, 0.1, 0.01, 0.002, 0x2a2a2e);
      return;
    }
    k.box('shop', x, 0, z, 0.56, 0.62, 0.46, 0x16241e);
    k.box('shop', x, 0.62, z, 0.6, 0.03, 0.5, GILT);
    if (i % 2 === 0) {
      // One coin, on its edge.
      k.move(x, 1.06, z, () => {
        k.add('shop', new THREE.CylinderGeometry(0.38, 0.38, 0.07, k.lean ? 20 : 30).rotateX(Math.PI / 2), 0xc4943a, lit);
        for (const s of [-1, 1]) k.add('shop', new THREE.TorusGeometry(0.34, 0.022, 4, 22).translate(0, 0, s * 0.036), 0xecc866, lit);
        crown(k, 0, 0, 0.038, 0.36, 0x8a6018);
      }, 0.3);
      for (const s of [-1, 1]) k.box('shop', x + s * 0.12, 0.65, z, 0.05, 0.1, 0.2, 0x16241e);
    } else
      for (let row = 0; row < 4; row++) for (let j = 0; j < 4 - row; j++) k.box('shop', x + (j - (3 - row) / 2) * 0.13, 0.65 + row * 0.085, z, 0.12, 0.08, 0.3, 0xe0b24a, 0.012);
  });
}
