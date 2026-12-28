import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/** GFX-MAP, step 599: what stands on the counters and tables of bars and pubs, in clear glass. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
export const COCKTAILS = ['olive', 'tall', 'saucer', 'short'] as const;
const GLASS = 0xdfe8ea;

/** The glass alone: a wall between two rings, open. */
const wall = (k: Kit, x: number, y: number, z: number, r0: number, r1: number, h: number, n: number): void =>
  k.add('glassware', new THREE.CylinderGeometry(r1, r0, h, n, 1, true).translate(x, y + h / 2, z), 0xffffff);

export function cocktail(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  const by = shade(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 1, 0));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  const kind = COCKTAILS[((n % 4) + 4) % 4]!;
  k.fine(() => {
    const o = new Faces();
    /** A foot and a stem. */
    const stem = (h: number): void => o.turned(x, z, [[0.032, y + 0.001, c(GLASS, 0.7)], [0.005, y + 0.006, c(GLASS)], [0.004, y + h, c(GLASS, 0.85)]], 8);
    if (kind === 'olive') {
      stem(0.075);
      o.turned(x, z, [[0.005, y + 0.077, c(0xb8b878, 0.8)], [0.044, y + 0.122, c(0xe4e0a8)], [0, y + 0.122, c(0xf0ecc0)]], 9);
      wall(k, x, y + 0.075, z, 0.006, 0.054, 0.058, 9);
      o.stick([x - 0.05, y + 0.145, z + 0.01], [x + 0.024, y + 0.108, z], 0.0028, c(0xc9a24a));
      o.turned(x, z, [[0.011, y + 0.118, c(0x4a6a20)], [0.009, y + 0.13, c(0x8aa83a)], [0, y + 0.132, c(0xc8382a)]], 6);
    } else if (kind === 'tall') {
      // Red at the foot, gold above, ice, a straw and a slice.
      o.turned(x, z, [[0.027, y + 0.006, c(0xb81c2c)], [0.0275, y + 0.05, c(0xe8742a)], [0.028, y + 0.125, c(0xf8b83a)], [0, y + 0.125, c(0xfcd06a)]], 8);
      wall(k, x, y, z, 0.029, 0.031, 0.15, 8);
      for (const [u, v] of [[-0.01, 0.008], [0.011, -0.006]] as const) o.turned(x + u, z + v, [[0.012, y + 0.122, c(0xd8e8ec)], [0.011, y + 0.135, c(0xf4fafc)], [0, y + 0.135, c(0xe4f0f4)]], 4);
      o.stick([x + 0.004, y + 0.1, z], [x - 0.026, y + 0.2, z + 0.012], 0.006, c(0x16161a));
      o.turned(x + 0.031, z, [[0.02, y + 0.142, c(0xe87a18)], [0.017, y + 0.147, c(0xfcb040)], [0, y + 0.147, c(0xffd070)]], 7);
    } else if (kind === 'saucer') {
      // Foam on it, and a cherry.
      stem(0.08);
      o.turned(x, z, [[0.006, y + 0.081, c(0xa83a58)], [0.04, y + 0.1, c(0xe0688a)], [0.045, y + 0.112, c(0xfbe4e8)], [0, y + 0.116, c(0xfff2f2)]], 10);
      wall(k, x, y + 0.092, z, 0.04, 0.05, 0.03, 10);
      o.turned(x + 0.01, z + 0.006, [[0.009, y + 0.114, c(0x6a0c18)], [0.008, y + 0.125, c(0xc01c30)], [0, y + 0.129, c(0xe84a58)]], 6);
      o.stick([x + 0.01, y + 0.127, z + 0.006], [x + 0.026, y + 0.155, z + 0.01], 0.002, c(0x3a4a1c));
    } else {
      // One great piece of ice in something brown, a curl of peel.
      o.turned(x, z, [[0.035, y + 0.008, c(0x7a3410)], [0.037, y + 0.048, c(0xb8621c)], [0, y + 0.048, c(0xcc7a28)]], 9);
      wall(k, x, y, z, 0.037, 0.041, 0.085, 9);
      o.turned(x - 0.004, z, [[0.024, y + 0.046, c(0xd8a868)], [0.023, y + 0.066, c(0xf0e8dc)], [0, y + 0.067, c(0xfcf8f0)]], 4);
      o.stick([x + 0.012, y + 0.066, z - 0.026], [x + 0.03, y + 0.084, z + 0.012], 0.009, c(0xf08a20));
    }
    o.put(k);
  });
}

/** A pint of `beer`, so much of it left: 1 with its head on. */
export function pint(k: Kit, shade: Shade, x: number, y: number, z: number, beer: number, left: number): void {
  const by = shade(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 1, 0));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.fine(() => {
    const o = new Faces();
    const h = 0.008 + 0.122 * left;
    const r = (t: number): number => 0.029 + 0.01 * (t / 0.15);
    const head = left > 0.9 ? 0.02 : 0.004;
    const froth = c(beer < 0x600000 ? 0xd8c09a : 0xf8f2e2);
    o.turned(x, z, [[r(0), y + 0.006, c(beer, 0.55)], [r(h), y + h, c(beer, 1.15)], [r(h), y + h, froth], [r(h + head), y + h + head, froth], [0, y + h + head, c(0xfffaf0, beer < 0x600000 ? 0.85 : 1)]], 9);
    wall(k, x, y, z, 0.031, 0.042, 0.155, 9);
    o.put(k);
  });
}

/** A little lamp without a wire, lit in the bar's colour. */
export function tableLamp(k: Kit, x: number, y: number, z: number, glow: number): void {
  k.tube('shop', x, y, z, 0.03, 0.034, 0.008, 0x8a7440, 9);
  k.tube('shop', x, y + 0.008, z, 0.004, 0.004, 0.08, 0xb89a58, 4, true);
  k.add('bulb', new THREE.CylinderGeometry(0.022, 0.044, 0.045, 10, 1, true).translate(x, y + 0.1, z), glow);
  k.add('bulb', new THREE.CircleGeometry(0.022, 10).rotateX(-Math.PI / 2).translate(x, y + 0.1225, z), new THREE.Color(glow).lerp(new THREE.Color(0xffffff), 0.5).getHex());
}

/** A pub's low stool: three splayed legs, a rail, a padded top with a braid round it. */
export function stool(k: Kit, shade: Shade, x: number, z: number, seat: number): void {
  const by = shade(new THREE.Vector3(x, 0.45, z), new THREE.Vector3(0, 1, 0));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + x;
    k.rod('shop', [x + Math.cos(a) * 0.17, 0, z + Math.sin(a) * 0.17], [x + Math.cos(a) * 0.115, 0.4, z + Math.sin(a) * 0.115], 0.017, 0x3a1e10, 5, true);
    k.fine(() => k.rod('shop', [x + Math.cos(a) * 0.152, 0.13, z + Math.sin(a) * 0.152], [x + Math.cos(a + 2.094) * 0.152, 0.13, z + Math.sin(a + 2.094) * 0.152], 0.009, 0x3a1e10, 4, true));
  }
  const o = new Faces();
  o.turned(x, z, [[0.16, 0.385, c(0x3a1e10, 0.5)], [0.166, 0.405, c(0x4a2814)], [0.168, 0.407, c(0xb08a48)], [0.17, 0.417, c(0xb08a48, 0.8)], [0.182, 0.44, c(seat, 0.72)], [0.165, 0.47, c(seat, 1.05)], [0, 0.482, c(seat, 0.92)]], 12);
  o.put(k);
}

/** Its table: a worn round top on an iron column with three feet. */
export function publicTable(k: Kit, shade: Shade, x: number, z: number): void {
  const by = shade(new THREE.Vector3(x, 0.75, z), new THREE.Vector3(0, 1, 0));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  const o = new Faces();
  o.turned(x, z, [[0.27, 0.715, c(0x1c0e08)], [0.3, 0.722, c(0x3a2012)], [0.305, 0.745, c(0x6a4024)], [0.292, 0.755, c(0x9a6a40)], [0.28, 0.754, c(0x5a3620)], [0, 0.754, c(0x6e4628)]], 16);
  const iron = (t: number): THREE.Color => c(0x26282a, t);
  o.turned(x, z, [[0.07, 0.1, iron(0.8)], [0.035, 0.16, iron(1.2)], [0.028, 0.36, iron(1)], [0.042, 0.4, iron(1.5)], [0.026, 0.45, iron(0.9)], [0.03, 0.66, iron(1)], [0.12, 0.715, iron(0.6)]], 7);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.5;
    const at = (r: number, y: number): number[] => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    o.stick(at(0.03, 0.13), at(0.17, 0.055), 0.035, iron(1.3));
    o.stick(at(0.17, 0.055), at(0.25, 0.0), 0.03, iron(1.1));
  }
  o.put(k);
}
