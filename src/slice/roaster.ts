import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 722: a coffee roaster, against the wall at z, its middle at x: a stove on feet with the fire showing through its
 * door, a hooped and bolted drum of copper with its window, dials, a hopper of green beans and a chimney with collars.
 * (It was a smooth drum on a black block.) What goes round behind the window is in `cafeWall.ts`, as before.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const [COPPER, IRON, BRASS, STEEL] = [0xb5683a, 0x2a2d30, 0xd6b060, 0x9aa0a4];
const OUT = new THREE.Vector3(0, 0, 1);

export function roaster(k: Kit, shade: Shade, x: number, z: number): void {
  const [y, R] = [1.5, 0.36];
  const by = shade(new THREE.Vector3(x, 1, z + 0.6), OUT);
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  const front = z + 0.62;
  // The stove: feet, body, a top that stands out.
  for (const sx of [-1, 1]) for (const dz of [0.17, 0.5]) k.tube('shop', x + sx * 0.29, 0.02, z + dz, 0.03, 0.02, 0.1, BRASS, 7);
  k.box('shop', x, 0.12, z + 0.34, 0.7, 0.82, 0.44, IRON, 0.015);
  k.box('shop', x, 0.94, z + 0.34, 0.76, 0.06, 0.5, 0x3a3e42, 0.012);
  const s = z + 0.5615;
  // The drum: lit from above, its hoops, its face.
  const copper = (_: THREE.Vector3, n: THREE.Vector3): number => (0.62 + 0.42 * n.y + 0.2 * Math.max(0, n.x)) * by;
  k.add('shop', new THREE.CylinderGeometry(R, R, 0.5, k.lean ? 20 : 28, 1, true).rotateX(Math.PI / 2).translate(x, y, z + 0.36), COPPER, copper);
  for (const d of [0.17, 0.36]) k.add('shop', new THREE.CylinderGeometry(R + 0.008, R + 0.008, 0.028, k.lean ? 20 : 28, 1, true).rotateX(Math.PI / 2).translate(x, y, z + d), BRASS, copper);
  const disc = (px: number, py: number, pz: number, r: number, hex: number, seg = 22): void => k.add('shop', new THREE.CircleGeometry(r, seg).translate(px, py, pz), hex);
  disc(x, y, front - 0.005, 0.37, 0x34383c, 28);
  k.fine(() => {
    disc(x, y, front, 0.23, 0x120c08);
    k.add('shop', new THREE.TorusGeometry(0.25, 0.022, 5, 22).translate(x, y, front + 0.005), BRASS);
  });
  // (From over the street the window and its ring were left out for being small, and it was a grey plate.)
  k.afar(() => {
    disc(x, y, front, 0.232, 0x2a1810, 14);
    k.add('shop', new THREE.RingGeometry(0.23, 0.272, 14, 1).translate(x, y, front + 0.001), BRASS);
  });
  // The hopper, and the chimney: up, in collars.
  const h = new Faces();
  h.turned(x, z + 0.3, [[0.08, y + 0.34, c(COPPER, 0.6)], [0.09, y + 0.4, c(COPPER, 0.8)], [0.2, y + 0.62, c(COPPER, 1.15)], [0.212, y + 0.621, c(BRASS, 0.9)], [0.212, y + 0.65, c(BRASS, 1.2)], [0.19, y + 0.65, c(BRASS, 0.7)], [0.18, y + 0.615, c(0x6a7a48, 0.7)], [0, y + 0.68, c(0x9aa86a, 1.1)]], 14);
  h.turned(x + 0.27, z + 0.2, [[0.06, y + 0.1, c(STEEL, 0.75)], [0.06, 3.05, c(STEEL, 0.95)]], 10);
  for (const v of [1.98, 2.5]) h.turned(x + 0.27, z + 0.2, [[0.06, v, c(STEEL, 0.6)], [0.072, v + 0.002, c(STEEL, 0.8)], [0.072, v + 0.04, c(STEEL, 1.25)], [0.06, v + 0.042, c(STEEL, 1.1)]], 10);
  h.put(k);
  k.fine(() => {
    const o = new Faces();
    // Its door, a grille with the fire behind, the handle and two hinges.
    o.quad(x - 0.26, 0.2, x + 0.26, 0.62, s, c(0x3c4044));
    o.quad(x - 0.245, 0.215, x + 0.245, 0.605, s + 0.001, c(IRON, 0.8));
    for (let i = 0; i < 6; i++) o.quad(x - 0.205 + i * 0.075, 0.29, x - 0.17 + i * 0.075, 0.53, s + 0.002, c(0x0c0a0a));
    for (const v of [0.27, 0.53]) o.quad(x - 0.3, v, x - 0.21, v + 0.026, s + 0.003, c(BRASS, 0.9));
    o.stick([x + 0.225, 0.36, s + 0.02], [x + 0.2255, 0.47, s + 0.02], 0.02, c(BRASS));
    // Three dials and a lever over it: how hot, how long, how much.
    for (const [i, t] of [2.2, 0.9, 1.6].entries()) {
      const u = x - 0.2 + i * 0.15;
      const ring = (r: number, d: number, hex: number, n = 12): void => { for (let j = 0; j < n; j++) o.tri([u, 0.78, s + d], [u + Math.cos((j / n) * 6.2832) * r, 0.78 + Math.sin((j / n) * 6.2832) * r, s + d], [u + Math.cos(((j + 1) / n) * 6.2832) * r, 0.78 + Math.sin(((j + 1) / n) * 6.2832) * r, s + d], c(hex)); };
      ring(0.058, 0.002, BRASS);
      ring(0.047, 0.003, 0xf4efe0);
      const [px, py] = [Math.cos(t), Math.sin(t)];
      o.tri([u - py * 0.006, 0.78 + px * 0.006, s + 0.004], [u + py * 0.006, 0.78 - px * 0.006, s + 0.004], [u + px * 0.04, 0.78 + py * 0.04, s + 0.004], c(0xa8281e));
      for (let j = 0; j < 5; j++) { const a = -0.5 + j * 1.035; o.quad(u + Math.cos(a) * 0.038 - 0.003, 0.777 + Math.sin(a) * 0.038, u + Math.cos(a) * 0.038 + 0.003, 0.783 + Math.sin(a) * 0.038, s + 0.0035, c(0x2a2a2c)); }
    }
    o.quad(x + 0.225, 0.72, x + 0.265, 0.84, s + 0.002, c(0x14161a));
    o.stick([x + 0.245, 0.78, s + 0.005], [x + 0.2451, 0.835, s + 0.05], 0.012, c(0xb8281e));
    // Bolts round its face, each with a light side.
    for (let i = 0; i < 12; i++) {
      const [bx, bv] = [x + Math.cos(i * 0.5236 + 0.26) * 0.318, y + Math.sin(i * 0.5236 + 0.26) * 0.318];
      for (let j = 0; j < 6; j++) o.tri([bx, bv, front + 0.012], [bx + Math.cos(j * 1.0472) * 0.015, bv + Math.sin(j * 1.0472) * 0.015, front - 0.003], [bx + Math.cos((j + 1) * 1.0472) * 0.015, bv + Math.sin((j + 1) * 1.0472) * 0.015, front - 0.003], c(BRASS, j < 3 ? 1.25 : 0.65));
    }
    o.put(k);
    // The fire: seen between the bars.
    const f = new Faces();
    for (let i = 0; i < 6; i++) {
      const [u, up] = [x - 0.1875 + i * 0.075, 0.1 + ((i * 5) % 4) * 0.03];
      f.tri([u - 0.0165, 0.292, s + 0.003], [u + 0.0165, 0.292, s + 0.003], [u + ((i % 3) - 1) * 0.008, 0.3 + up, s + 0.003], col(0xffc860), col(0xffa030), col(0xe0481a));
    }
    f.put(k, 'bulb');
  });
}
