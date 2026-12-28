import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/** GFX-MAP, step 668: what lies and stands on a pub's counter, and what one sits on before it. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const UP = new THREE.Vector3(0, 1, 0);
const CLOTHS = [[0x1c4a2a, 0xe8dcb8], [0x7a1c1c, 0xe8dcb8], [0x22305a, 0xd8c078], [0xe4dcc8, 0x8a2a24]] as const;

/** A bar towel under the pumps, `w` wide about x, over the counter's front edge at `front`; a tray for the drips on it. */
export function barTowel(k: Kit, shade: Shade, x: number, y: number, z: number, front: number, w: number, n: number): void {
  const [ground, stripe] = CLOTHS[n % CLOTHS.length]!;
  k.fine(() => {
    const by = shade(new THREE.Vector3(x, y, z), UP);
    const o = new Faces();
    const c = (hex: number, t: number): THREE.Color => col(hex, by * t);
    // Along it a border, stripes and a middle; from the back of the counter over the edge and down.
    const U = [0, 0.05, 0.1, 0.16, 0.84, 0.9, 0.95, 1];
    const drop = 0.13 + hash01(n, 668) * 0.05;
    const down: readonly (readonly [number, number, number])[] = [[z - 0.13, y + 0.004, 0.9], [front - 0.03, y + 0.005, 1.02], [front + 0.008, y - 0.006, 1.2], [front + 0.012, y - drop, 0.72]];
    for (let i = 1; i < U.length; i++) for (let j = 1; j < down.length; j++) {
      const hex = i % 2 ? ground : stripe;
      const at = (u: number, [dz, dy]: readonly [number, number, number]): number[] => [x + (u - 0.5) * w, dy - (dy < y - 0.02 ? 0.012 * Math.sin(u * 7 + n) : 0), dz + (dy < y - 0.02 ? 0.006 * Math.sin(u * 11 + n) : 0)];
      const [a, b] = [down[j - 1]!, down[j]!];
      o.tri(at(U[i - 1]!, a), at(U[i - 1]!, b), at(U[i]!, b), c(hex, a[2]), c(hex, b[2]), c(hex, b[2]));
      o.tri(at(U[i - 1]!, a), at(U[i]!, b), at(U[i]!, a), c(hex, a[2]), c(hex, b[2]), c(hex, a[2]));
    }
    // The tray: steel, a slot every inch.
    const [tw, ty] = [w - 0.14, y + 0.012];
    const flat = (u0: number, u1: number, z0: number, z1: number, h: number, hex: number, t: number): void => {
      o.tri([u0, h, z1], [u1, h, z1], [u1, h, z0], c(hex, t));
      o.tri([u0, h, z1], [u1, h, z0], [u0, h, z0], c(hex, t));
    };
    flat(x - tw / 2, x + tw / 2, z - 0.09, z + 0.07, ty, 0xb8bcc0, 1.05);
    for (let i = 0, m = Math.round(tw / 0.034); i < m; i++) flat(x - tw / 2 + (tw * (i + 0.3)) / m, x - tw / 2 + (tw * (i + 0.7)) / m, z - 0.075, z + 0.055, ty + 0.002, 0x34373a, 1);
    o.quad(x - tw / 2, y + 0.004, x + tw / 2, ty, z + 0.07, c(0x8a8e92, 0.9));
    o.put(k);
  });
  k.afar(() => k.box('shop', x, y, z, w, 0.012, 0.22, ground, 0, shade));
}

/** Eggs in vinegar, in a jar with a lid; and a pile of mats beside it. */
export function eggs(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  const by = shade(new THREE.Vector3(x, y, z), UP);
  const c = (hex: number, t = 1): THREE.Color => col(hex, by * t);
  k.fine(() => {
    const o = new Faces();
    o.turned(x, z, [[0.07, y, c(0x8a7430)], [0.074, y + 0.02, c(0xc8b060)], [0.074, y + 0.13, c(0xdcca88)], [0, y + 0.13, c(0xe8dca4)]], 9);
    // (Those against the glass.)
    for (let i = 0; i < 9; i++) {
      const [a, h] = [-0.95 + (i % 3) * 0.95 + (i >= 3 && i < 6 ? 0.35 : 0), y + 0.028 + Math.floor(i / 3) * 0.042];
      const [u, v] = [x + Math.sin(a) * 0.0765, z + Math.cos(a) * 0.0765];
      const [s, t] = [Math.cos(a) * 0.024, -Math.sin(a) * 0.024];
      const e = c(0xfaf2dc, 1.05);
      const d = c(0xd8c898);
      o.tri([u - s, h, v - t], [u, h - 0.016, v], [u, h + 0.018, v], d, d, e);
      o.tri([u, h - 0.016, v], [u + s, h, v + t], [u, h + 0.018, v], d, d, e);
    }
    o.turned(x, z, [[0.06, y + 0.165, c(0x7a1c1c, 0.7)], [0.066, y + 0.17, c(0x9a2a24)], [0.064, y + 0.195, c(0xb83a30)], [0, y + 0.198, c(0xc84a3c)]], 9);
    // Mats, none quite on the last.
    for (let i = 0; i < 7; i++) {
      const [u, v, h] = [x + 0.17 + (hash01(n, i) - 0.5) * 0.012, z + 0.02 + (hash01(n, i + 9) - 0.5) * 0.012, y + i * 0.006];
      k.box('shop', u, h, v, 0.092, 0.005, 0.092, i % 2 ? 0xe8dcc0 : 0xc8a86a, 0, shade);
    }
    const [u, v, h] = [x + 0.17, z + 0.02, y + 0.0425];
    o.turned(u, v, [[0.036, h, c(0x7a1c1c)], [0.028, h + 0.0005, c(0x9a2a24)], [0, h + 0.0005, c(0xd8b050)]], 10);
    o.put(k);
    k.add('glassware', new THREE.CylinderGeometry(0.078, 0.078, 0.165, 10, 1, true).translate(x, y + 0.083, z), 0xffffff);
  });
}

/** Before the counter: four turned legs, a ring to put the feet on, a stuffed top with a row of brass nails. */
export function tallStool(k: Kit, shade: Shade, x: number, z: number, seat: number): void {
  const by = shade(new THREE.Vector3(x, 0.7, z), UP);
  const c = (hex: number, t: number): THREE.Color => col(hex, by * t);
  const o = new Faces();
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * (Math.PI / 2);
    k.rod('shop', [x + Math.cos(a) * 0.2, 0, z + Math.sin(a) * 0.2], [x + Math.cos(a) * 0.12, 0.69, z + Math.sin(a) * 0.12], 0.016, 0x4a2814, 5, true);
    const b = a + Math.PI / 2;
    k.fine(() => k.rod('shop', [x + Math.cos(a) * 0.17, 0.26, z + Math.sin(a) * 0.17], [x + Math.cos(b) * 0.17, 0.26, z + Math.sin(b) * 0.17], 0.01, 0x6a4024, 4, true));
  }
  o.turned(x, z, [[0.15, 0.675, c(0x3a1e10, 0.6)], [0.166, 0.69, c(0x4a2814, 1)], [0.168, 0.71, c(0xc8a050, 1)], [0.17, 0.714, c(seat, 0.6)], [0.178, 0.74, c(seat, 0.95)], [0.14, 0.768, c(seat, 1.25)], [0, 0.772, c(seat, 1.1)]], 14);
  o.put(k);
}
