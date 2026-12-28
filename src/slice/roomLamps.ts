import * as THREE from 'three';
import { hungOf } from './centrepiece';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import type { ShopSpec } from './shops';

/**
 * GFX-MAP, step 666: the ceiling of a restaurant, a pub, a bar and a chicken shop, and what hangs from it. All of them had the
 * same six black cones on strings, of seven sides, under a flat board. By trade and name now: enamel domes, opal globes, silk
 * drums, a pub's glass bells, a bar's spotlights, a fryer's lit panels; the light of each on the ceiling, and a cornice.
 */
export const LAMPS = ['dome', 'globe', 'drum', 'bell', 'spot', 'panel'] as const;
export function lampOf(goods: ShopSpec['goods'], look: number): (typeof LAMPS)[number] | null {
  if (goods === 'restaurant') return LAMPS[(look >>> 11) % 3]!;
  return goods === 'pub' ? 'bell' : goods === 'bar' ? 'spot' : goods === 'fryer' ? 'panel' : null;
}
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
export interface Ceiling { x0: number; x1: number; depth: number; open: readonly [boolean, boolean] }
const TOP = 3.1;
const [BRASS, WARM] = [0xc8a050, 0xffdca4];

/** `paint`: what the walls are painted. False: this shop has the usual ones. */
export function ceilingOf(k: Kit, goods: ShopSpec['goods'], look: number, q: Ceiling, paint: number, shade: Shade): boolean {
  const kind = lampOf(goods, look);
  if (!kind) return false;
  const w = q.x1 - q.x0;
  const board = col(paint, 0.9);
  const shine = (t: number): THREE.Color => board.clone().multiplyScalar(1 + 0.45 * t).lerp(col(WARM, 0.95), 0.4 * t);
  // (Nor over a restaurant's window where each table has one of its own, `dining.ts`.)
  const own = goods === 'restaurant' && hungOf(look) !== 0 && (q.depth >= 2.7 || (q.depth >= 1.3 && q.depth < 2.3));
  const rows = [-0.9, -2.5].filter((z, i) => z - 0.3 > -q.depth && !(own && i === 0));
  const across = Math.max(2, Math.min(3, Math.round(w / 1.8)));
  const at = rows.flatMap((z) => Array.from({ length: across }, (_, i): [number, number] => [q.x0 + (w * (i + 0.5)) / across, z]));
  const enamel = [0x24433a, 0x1f2f4a, 0x7a2a22, 0xe8e2d4][(look >>> 15) % 4]!;
  k.fine(() => {
    const o = new Faces();
    const flat = (x: number, z: number, r0: number, r1: number, y: number, c0: THREE.Color, c1: THREE.Color, n: number, sz = 1): void => o.turned(x, z, [[r1, y, c1], [r0, y, c0]], n, 1, sz);
    for (const [x, z] of at) {
      if (kind === 'panel') {
        // Let into the ceiling, a frame round it.
        const [a, b] = [0.3, Math.min(0.28, q.depth / 5)];
        k.box('bulb', x, TOP - 0.018, z, a * 2, 0.008, b * 2, 0xf4f8ff);
        for (const s of [-1, 1]) {
          k.box('shop', x, TOP - 0.03, z + s * (b + 0.012), a * 2 + 0.05, 0.03, 0.025, 0xd8dcdc, 0, shade);
          k.box('shop', x + s * (a + 0.012), TOP - 0.03, z, 0.025, 0.03, b * 2, 0xd8dcdc, 0, shade);
        }
        continue;
      }
      // The light it throws up, in two rings that fade into the board.
      const wide = kind === 'spot' ? 0.2 : Math.min(0.85, w / across / 2, -z - 0.03, q.depth + z - 0.03);
      flat(x, z, 0, wide * 0.4, TOP - 0.006, shine(kind === 'spot' ? 0.3 : 1), shine(kind === 'spot' ? 0.15 : 0.5), 12);
      flat(x, z, wide * 0.4, wide, TOP - 0.006, shine(kind === 'spot' ? 0.15 : 0.5), shine(0), 12);
      if (kind === 'spot') {
        // A can on a bracket, turned to the wall.
        k.rod('shop', [x, TOP, z], [x, 2.98, z], 0.012, 0x0c0c0e, 5);
        k.move(x, 2.93, z, () => {
          const c = (t: number): THREE.Color => col(0x3a3a42, t);
          const can = new Faces();
          can.turned(0, 0, [[0, 0.075, c(0.9)], [0.035, 0.07, c(1)], [0.045, -0.06, c(0.6)], [0.038, -0.062, c(1.4)], [0.034, -0.03, col(WARM, 0.8)]], 10);
          can.put(k);
          k.add('bulb', new THREE.CircleGeometry(0.034, 8).rotateX(Math.PI / 2).translate(0, -0.032, 0), WARM);
        }, x < (q.x0 + q.x1) / 2 ? 0.5 : -0.5, -0.55);
        continue;
      }
      // A rose, a flex, a brass cap.
      o.turned(x, z, [[0.055, TOP - 0.001, col(BRASS, 0.5)], [0.05, TOP - 0.02, col(BRASS, 0.9)], [0.012, TOP - 0.032, col(BRASS, 0.7)]], 9);
      const y = kind === 'bell' ? 2.62 : 2.55;
      k.rod('shop', [x, TOP - 0.03, z], [x, y + 0.08, z], kind === 'bell' ? 0.009 : 0.005, kind === 'bell' ? 0xa8843e : 0x1a1816, 5);
      if (kind === 'dome') {
        const c = (t: number): THREE.Color => col(enamel, t);
        o.turned(x, z, [[0.022, y + 0.085, col(BRASS, 1.1)], [0.03, y + 0.045, col(BRASS, 0.7)], [0.05, y + 0.042, c(1.3)], [0.12, y + 0.012, c(1.15)], [0.17, y - 0.045, c(0.85)], [0.19, y - 0.1, c(0.55)], [0.184, y - 0.102, col(BRASS, 1)]], 14);
        o.turned(x, z, [[0.184, y - 0.101, col(0xfff2d8, 0.85)], [0.11, y - 0.02, col(0xfff4dc, 1)], [0, y, col(0xffffff)]], 12);
        k.ball('bulb', x, y - 0.055, z, 0.042, WARM, 1, 16);
      } else if (kind === 'globe') {
        o.turned(x, z, [[0.018, y + 0.09, col(BRASS, 0.7)], [0.05, y + 0.075, col(BRASS, 1.2)], [0.055, y + 0.045, col(BRASS, 0.7)]], 10);
        k.add('bulb', new THREE.SphereGeometry(0.13, 14, 9).translate(x, y - 0.06, z), 0xfff0d2);
      } else if (kind === 'drum') {
        // Silk, lit from within: palest in the middle of it.
        const g = (t: number): THREE.Color => col(0xf0c88a, t);
        o.turned(x, z, [[0.2, y - 0.14, g(0.55)], [0.202, y - 0.128, g(0.6)], [0.196, y - 0.127, g(0.95)], [0.194, y - 0.05, g(1.3)], [0.19, y + 0.06, g(0.95)], [0.194, y + 0.061, g(0.55)], [0.192, y + 0.075, g(0.6)]], 16);
        o.turned(x, z, [[0.19, y - 0.132, col(0xfff0cc, 1)], [0, y - 0.132, col(0xffffff, 1.1)]], 12);
        for (let i = 0; i < 3; i++) o.stick([x, y + 0.075, z], [x + Math.cos(i * 2.1) * 0.19, y + 0.066, z + Math.sin(i * 2.1) * 0.19], 0.006, col(BRASS, 0.7));
      } else {
        // Three bells of cut glass on brass arms.
        o.turned(x, z, [[0, y - 0.05, col(BRASS, 0.5)], [0.03, y - 0.02, col(BRASS, 1)], [0.022, y + 0.03, col(BRASS, 0.8)], [0.04, y + 0.05, col(BRASS, 1.3)], [0.012, y + 0.085, col(BRASS, 0.8)]], 8);
        for (let i = 0; i < 3; i++) {
          const a = i * 2.094 + 0.5;
          const [ax, az] = [x + Math.cos(a) * 0.2, z + Math.sin(a) * 0.2];
          o.stick([x + Math.cos(a) * 0.02, y, z + Math.sin(a) * 0.02], [x + Math.cos(a) * 0.12, y - 0.04, z + Math.sin(a) * 0.12], 0.013, col(BRASS, 1));
          o.stick([x + Math.cos(a) * 0.12, y - 0.04, z + Math.sin(a) * 0.12], [ax, y - 0.005, az], 0.013, col(BRASS, 1));
          o.turned(ax, az, [[0.012, y + 0.012, col(BRASS, 1)], [0.026, y - 0.015, col(BRASS, 0.8)], [0.032, y - 0.02, col(0xfff0d0, 1.1)], [0.05, y - 0.06, col(0xffe6b8, 1)], [0.052, y - 0.1, col(0xf0cc94, 0.95)], [0.07, y - 0.12, col(0xfff2da, 1)]], 7);
          k.ball('bulb', ax, y - 0.085, az, 0.03, WARM, 1.3, 12);
        }
      }
    }
    // Where the walls meet it: a hollow and two steps, along each wall there is.
    if (kind !== 'panel' && kind !== 'spot') {
      const S = [[0, 0.13, 0.5], [0.018, 0.13, 0.72], [0.022, 0.105, 0.82], [0.05, 0.06, 0.95], [0.085, 0.032, 1.1], [0.105, 0.028, 0.78], [0.108, 0.008, 1]] as const;
      const run = (p: (u: number, out: number) => number[]): void => {
        for (let j = 1; j < S.length; j++) {
          const [[a, da, ta], [b, db, tb]] = [S[j - 1]!, S[j]!];
          const [A, B, C, D] = [[...p(0, a), da], [...p(1, a), da], [...p(1, b), db], [...p(0, b), db]].map(([x, z, d]) => [x!, TOP - d!, z!]);
          const [ca, cb] = [col(paint, 0.98 * ta).lerp(col(0xfff4e0, ta * 0.8), 0.35), col(paint, 0.98 * tb).lerp(col(0xfff4e0, tb * 0.8), 0.35)];
          o.tri(A!, B!, C!, ca, ca, cb);
          o.tri(A!, C!, D!, ca, cb, cb);
        }
      };
      run((u, out) => [q.x0 + u * w, -q.depth + out]);
      if (!q.open[0]) run((u, out) => [q.x0 + out, -0.1 - u * (q.depth - 0.1)]);
      if (!q.open[1]) run((u, out) => [q.x1 - out, -q.depth + u * (q.depth - 0.1)]);
    }
    o.put(k);
  });
  k.afar(() => {
    for (const [x, z] of at) if (kind === 'panel') k.box('bulb', x, TOP - 0.018, z, 0.6, 0.008, 0.4, 0xf4f8ff);
      else if (kind === 'globe') k.ball('bulb', x, 2.49, z, 0.13, 0xfff0d2, 1, 12);
      else if (kind === 'dome') { k.tube('shop', x, 2.45, z, 0.19, 0.05, 0.14, enamel, 12, true); k.ball('bulb', x, 2.47, z, 0.06, WARM, 1, 10); }
      else if (kind === 'drum') k.tube('bulb', x, 2.42, z, 0.2, 0.19, 0.2, 0xe8b878, 14);
      else k.ball('bulb', x, kind === 'bell' ? 2.54 : 2.9, z, 0.06, WARM, 1, 10);
  });
  return true;
}
