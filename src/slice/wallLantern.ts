import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 678: the lantern on a pub's posts and by a front door. It was a cone over a piece of glass with nothing between them.
 * Now six bars hold the panes, it has a floor with a knob under it, a roof in two storeys with a finial, and hangs from a scroll.
 */
const N = 6;
export interface Lantern { /** Half across at the shoulder (m); the rest goes by it. */ r: number; /** How far out from the wall. */ out: number; roof: number; iron: number; /** What its roof and bars are made of. */ mat: 'brass' | 'iron' }
/** Hung at x: the foot of its glass at y, on the wall z = 0. */
export function wallLantern(k: Kit, x: number, y: number, L: Lantern): void {
  const { r } = L;
  const high = r * 2.55;
  const foot = r * 0.66;
  const top = y + high + r * 1.75;
  k.rod('iron', [x, top + 0.02, 0], [x, top + 0.02, L.out + 0.03], 0.012, L.iron, 5, true);
  k.box('iron', x, top - 0.15, 0.008, 0.045, 0.22, 0.016, L.iron);
  k.fine(() => {
    // The scroll under the arm.
    const o = new Faces();
    let [pz, py] = [0.012, top - 0.12];
    for (let i = 1; i <= 7; i++) {
      const t = i / 7;
      const [cz, cy] = [L.out * 0.62 * t + Math.sin(t * 9) * 0.018 * t, top - 0.12 + 0.125 * t ** 1.6 - Math.cos(t * 9) * 0.018 * t];
      o.stick([x, py, pz], [x, cy, cz], 0.012, col(L.iron, 1.2));
      [pz, py] = [cz, cy];
    }
    o.put(k, 'iron');
  });
  k.move(x, y, L.out, () => {
    k.add('lanternGlass', new THREE.CylinderGeometry(r, foot, high, N, 1, true).translate(0, high / 2, 0));
    k.ball('lamp', 0, high * 0.45, 0, r * 0.36, 0xffd9a0, 1.45, 5);
    // Its roof, seen from any distance.
    const o = new Faces();
    const c = (t: number): THREE.Color => col(L.roof, t);
    o.turned(0, 0, [[r * 0.98, high - 0.012, c(0.5)], [r * 1.2, high - 0.006, c(0.8)], [r * 1.22, high + 0.01, c(1.3)], [r * 0.62, high + r * 0.62, c(1)], [r * 0.46, high + r * 0.66, c(0.55)], [r * 0.46, high + r * 0.86, c(0.75)], [r * 0.6, high + r * 0.9, c(1.3)], [r * 0.09, high + r * 1.34, c(0.9)], [r * 0.17, high + r * 1.52, c(1.4)], [0, high + r * 1.68, c(1.2)]], N);
    o.put(k, L.mat);
    k.fine(() => {
      const p = new Faces();
      const d = (t: number): THREE.Color => col(L.roof, t);
      // Floor, its rim, and a knob.
      p.turned(0, 0, [[0, -r * 0.44, d(0.9)], [r * 0.13, -r * 0.32, d(1.3)], [r * 0.07, -r * 0.18, d(0.7)], [foot * 1.14, -0.004, d(0.7)], [foot * 1.14, 0.012, d(1.3)], [foot * 0.94, 0.014, d(1)]], N);
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        // (The glass is a drum of six whose corners are at sin and cos of these.)
        const [s, q] = [Math.sin(a), Math.cos(a)];
        const w = 0.0055;
        const at = (e: number, rad: number, h: number, lift: number): number[] => [s * (rad + lift) + q * e * w, h, q * (rad + lift) - s * e * w];
        for (const [e, t] of [[-1, 0.7], [1, 1.15]] as const) {
          p.tri(at(e, foot, 0.01, 0), at(0, foot, 0.01, 0.006), at(0, r, high, 0.006), d(t));
          p.tri(at(e, foot, 0.01, 0), at(0, r, high, 0.006), at(e, r, high, 0), d(t));
        }
        // A bar across each pane, a third of the way down.
        const [b, h] = [((i + 1) / N) * Math.PI * 2, high * 0.72];
        const rad = foot + (r - foot) * 0.72 + 0.002;
        const [l0, l1, m0, m1] = [[s * rad, h - 0.004, q * rad], [s * rad, h + 0.004, q * rad], [Math.sin(b) * rad, h - 0.004, Math.cos(b) * rad], [Math.sin(b) * rad, h + 0.004, Math.cos(b) * rad]];
        p.tri(l0, m0, m1, d(0.9));
        p.tri(l0, m1, l1, d(0.9));
      }
      p.put(k, L.mat);
    });
  });
}
/** The metals a house's may be of. */
export const METALS = [0x24262a, 0x24262a, 0x8a6a34, 0x3f5a50] as const;
export const metalOf = (seed: number): number => METALS[Math.floor(hash01(Math.round(seed * 31), 678) * METALS.length)]!;
