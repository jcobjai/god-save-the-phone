import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/** GFX-MAP, step 613: what a vape shop has on its shelves. (Flavours are pairs of colours; nobody can tell them apart otherwise either.) */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const PAIRS = [[0xff4a8a, 0xffc04a], [0x3ac8ff, 0x7a5cff], [0x3affa8, 0xe8f04a], [0xff5a3a, 0xff3ad0], [0x7a5cff, 0xff7ac0], [0xf0f0f4, 0x3ac8ff], [0xffd83a, 0x3ad080], [0xff8a3a, 0xf03a4a]] as const;
const [DARK, WHITE] = [0x16161a, 0xf6f6f4];
const OUT = new THREE.Vector3(0, 0, 1);

/** Along a shelf from x0 to x1, its board at y, its middle at z. kind 0: pens, 1: bottles, 2: boxes. Three of a flavour side by side. */
export function vapours(k: Kit, shade: Shade, kind: number, x0: number, x1: number, y: number, z: number, seed: number): void {
  const step = [0.085, 0.1, 0.125][kind % 3]!;
  const n = Math.floor((x1 - x0) / step);
  if (n < 1) return;
  const from = (x0 + x1) / 2 - ((n - 1) * step) / 2;
  const flavour = (i: number): readonly [number, number] => PAIRS[Math.floor(hash01(seed * 97 + Math.floor(i / 3), 624) * PAIRS.length)]!;
  k.fine(() => {
    const o = new Faces();
    for (let i = 0; i < n; i++) {
      const x = from + i * step;
      const by = shade(new THREE.Vector3(x, y, z), OUT);
      const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
      const [a, b] = flavour(i);
      /** Upright, from one colour at its foot to another at its head. */
      const slab = (w: number, h0: number, h1: number, d: number, p: THREE.Color, q: THREE.Color): void => {
        const f = z + d;
        o.tri([x - w, y + h0, f], [x + w, y + h0, f], [x + w, y + h1, f], p, p, q);
        o.tri([x - w, y + h0, f], [x + w, y + h1, f], [x - w, y + h1, f], p, q, q);
      };
      if (kind % 3 === 0) {
        const h = 0.15 + 0.03 * hash01(seed + Math.floor(i / 3), 625);
        slab(0.021, 0.004, h, 0.03, c(a, 0.9), c(b, 1.05));
        // A light down one side of it, the other in shade; the end one puts in one's mouth.
        slab(0.004, 0.02, h - 0.02, 0.031, c(WHITE, 0.95), c(WHITE, 0.75));
        o.tri([x - 0.021, y + h, z + 0.03], [x + 0.021, y + h, z + 0.03], [x + 0.011, y + h + 0.012, z + 0.02], c(b, 0.7));
        o.tri([x - 0.021, y + h, z + 0.03], [x + 0.011, y + h + 0.012, z + 0.02], [x - 0.011, y + h + 0.012, z + 0.02], c(b, 0.7));
        slab(0.011, h + 0.01, h + 0.036, 0.022, c(DARK), c(0x3a3a40));
      } else if (kind % 3 === 1) {
        o.turned(x, z, [[0.027, y, c(a, 0.6)], [0.027, y + 0.09, c(a, 1.1)], [0.012, y + 0.108, c(a, 0.9)]], 5);
        o.turned(x, z, [[0.016, y + 0.106, c(DARK, 0.8)], [0.006, y + 0.17, c(DARK, 1.8)]], 4);
        slab(0.02, 0.02, 0.07, 0.029, c(WHITE), c(b));
      } else {
        const h = 0.17;
        slab(0.05, 0, h, 0.04, c(a, 0.8), c(a, 1.05));
        for (const s of [-1, 1]) {
          o.tri([x + s * 0.05, y, z + 0.04], [x + s * 0.05, y, z - 0.03], [x + s * 0.05, y + h, z - 0.03], c(a, 0.5));
          o.tri([x + s * 0.05, y, z + 0.04], [x + s * 0.05, y + h, z - 0.03], [x + s * 0.05, y + h, z + 0.04], c(a, 0.5));
        }
        // A cloud, and under it what it is said to taste of.
        for (const [u, v, r] of [[-0.018, 0.1, 0.016], [0.016, 0.1, 0.018], [0, 0.112, 0.02]] as const)
          for (let j = 1; j < 5; j++) {
            const p = (g: number): number[] => [x + u + Math.cos((g * Math.PI) / 3) * r, y + v + Math.sin((g * Math.PI) / 3) * r * 0.8, z + 0.0415];
            o.tri(p(0), p(j), p(j + 1), c(WHITE));
          }
        slab(0.036, 0.03, 0.055, 0.0415, c(b), c(b, 1.1));
      }
    }
    o.put(k);
  });
  // From across the street: a stretch of colour to a flavour.
  k.afar(() => {
    for (let i = 0; i < n; i += 6) {
      const some = Math.min(6, n - i);
      k.box('shop', from + (i + (some - 1) / 2) * step, y, z, some * step * 0.8, 0.15, 0.05, flavour(i)[0], 0, shade);
    }
  });
}

/** Three on a stand, as big as they come, to be tried by whoever dares. */
export function pens(k: Kit, shade: Shade, x: number, y: number, z: number, seed: number): void {
  const by = shade(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 1, 0));
  const o = new Faces();
  for (let i = 0; i < 3; i++) {
    const [a, b] = PAIRS[(seed + i * 3) % PAIRS.length]!;
    const px = x - 0.09 + i * 0.09;
    const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
    o.turned(px, z, [[0.03, y, c(DARK, 0.7)], [0.028, y + 0.015, c(DARK, 1.6)], [0.018, y + 0.016, c(a, 0.8)], [0.018, y + 0.13, c(b, 1.1)], [0.013, y + 0.137, c(0xc8ccd0)], [0.007, y + 0.175, c(DARK, 1.8)]], 6);
  }
  o.put(k);
}
