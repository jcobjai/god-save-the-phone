import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { label } from './packets';

/** GFX-MAP, step 609: what a food hall sells loose: fruit in heaps, cheese by the wheel, jam under a cloth. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const UP = new THREE.Vector3(0, 1, 0);

interface Fruit {
  /** How wide (m, half), and its rings from the foot up: of that width, height in it. */
  r: number;
  rings: readonly (readonly [number, number])[];
  /** Its colour, and that of the side the sun had. */
  skin: number;
  sun: number;
  stem: number;
}
export const FRUIT: readonly Fruit[] = [
  { r: 0.062, rings: [[0.5, 0.12], [0.96, 0.62], [0.95, 1.2], [0.62, 1.7], [0, 1.88]], skin: 0xe07a18, sun: 0xf49a2c, stem: 0x4a6a2a },
  { r: 0.06, rings: [[0.55, 0.05], [0.98, 0.85], [0.92, 1.45], [0.36, 1.76], [0, 1.52]], skin: 0xa81e1c, sun: 0xd8b040, stem: 0x4a3018 },
  { r: 0.052, rings: [[0.7, 0.1], [1, 0.9], [0.5, 1.95], [0.42, 2.5], [0, 2.72]], skin: 0x8aa03a, sun: 0xc8bc4c, stem: 0x4a3018 },
  { r: 0.06, rings: [[0.55, 0.05], [0.98, 0.85], [0.92, 1.45], [0.36, 1.76], [0, 1.52]], skin: 0x6a9a2a, sun: 0xa8c84a, stem: 0x4a3018 },
  { r: 0.05, rings: [[0.5, 0.1], [0.97, 0.65], [0.93, 1.2], [0.55, 1.68], [0, 1.78]], skin: 0x46203c, sun: 0x7a4470, stem: 0x4a3018 },
  { r: 0.066, rings: [[0.5, 0.1], [0.97, 0.6], [0.93, 1.15], [0.56, 1.58], [0, 1.66]], skin: 0xe49a5a, sun: 0xd0503a, stem: 0x4a6a2a },
];

/** Three courses of them on (x, y, z), `w` by `d` at the foot. */
export function heap(k: Kit, shade: Shade, which: number, x: number, y: number, z: number, w: number, d: number): void {
  const f = FRUIT[((which % FRUIT.length) + FRUIT.length) % FRUIT.length]!;
  const by = shade(new THREE.Vector3(x, y + 0.1, z), UP);
  const M = 7;
  const step = Math.min(w / 4, f.r * 2.05);
  const deep = Math.min(d / 3, f.r * 2.05);
  k.fine(() => {
    const o = new Faces();
    let n = 0;
    for (const [nx, nz, up] of [[4, 3, 0], [3, 2, 1], [2, 1, 2]] as const) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const [a, b, c] = [hash01(which * 90 + n, 614), hash01(which * 90 + n, 615), hash01(which * 90 + n, 616)];
      n++;
      const [px, pz, foot] = [x + (i - (nx - 1) / 2) * step, z + (j - (nz - 1) / 2) * deep, y + up * f.r * 1.45];
      const [skin, sun] = [new THREE.Color(f.skin).multiplyScalar(0.9 + 0.2 * a), new THREE.Color(f.sun)];
      const lean = (b - 0.5) * 0.5;
      const at = (t: number, [r, h]: readonly [number, number]): number[] => [px + (Math.cos(t) * r + lean * (h - 0.8)) * f.r, foot + h * f.r, pz + Math.sin(t) * r * f.r];
      // The far side of each is never seen: only what is turned to the street is made.
      const tone = (t: number, h: number): THREE.Color => skin.clone().lerp(sun, Math.max(0, Math.cos(t - c * 6.3)) * 0.75).multiplyScalar(by * (0.42 + 0.36 * h + (h > 1.3 && h < 1.6 ? 0.12 : 0)));
      for (let g = 1; g < f.rings.length; g++) {
        const [lo, hi] = [f.rings[g - 1]!, f.rings[g]!];
        for (let s = 0; s < M; s++) {
          const [t0, t1] = [((s - 0.5) / M) * Math.PI * 2, ((s + 0.5) / M) * Math.PI * 2];
          if (Math.sin((t0 + t1) / 2) < (g < 3 ? -0.2 : -0.75)) continue;
          o.tri(at(t0, lo), at(t1, lo), at(t0, hi), tone(t0, lo[1]), tone(t1, lo[1]), tone(t0, hi[1]));
          if (hi[0]) o.tri(at(t1, lo), at(t1, hi), at(t0, hi), tone(t1, lo[1]), tone(t1, hi[1]), tone(t0, hi[1]));
        }
      }
      if (n % 2) {
        const top = f.rings[f.rings.length - 1]![1];
        const p = at(0, [0, top - 0.05]);
        o.tri([p[0]! - 0.003, p[1]!, p[2]!], [p[0]! + 0.003, p[1]!, p[2]!], [p[0]! + 0.008 * (a - 0.5), p[1]! + 0.02, p[2]!], col(f.stem, by));
      }
    }
    o.put(k);
  });
  k.afar(() => {
    k.box('shop', x, y, z, step * 4, f.r * 1.6, deep * 3, f.skin, 0, shade);
    k.box('shop', x, y + f.r * 1.6, z, step * 2.6, f.r * 1.8, deep * 1.8, f.sun, 0, shade);
  });
}

export const CHEESES = [
  // Rind, paste, height of its radius, how much of it is sold (of a round), what is in it.
  { rind: 0xc8923a, paste: 0xf2cf6a, h: 0.62, cut: 0.2, in: 'holes' },
  { rind: 0xb02a22, paste: 0xf4d888, h: 0.55, cut: 0.16, in: 'none' },
  { rind: 0xc4b8a0, paste: 0xf0ead2, h: 0.8, cut: 0.22, in: 'blue' },
  { rind: 0xf4f0e4, paste: 0xf6e6b0, h: 0.32, cut: 0.18, in: 'none' },
  { rind: 0x8a6a42, paste: 0xe8a83c, h: 1.15, cut: 0.25, in: 'none' },
] as const;
/** A wheel of radius R with a wedge gone, turned so that one sees in. */
export function cheese(k: Kit, shade: Shade, which: number, x: number, y: number, z: number, R: number): void {
  const p = CHEESES[((which % CHEESES.length) + CHEESES.length) % CHEESES.length]!;
  const by = shade(new THREE.Vector3(x, y + 0.1, z), UP);
  const c = (hex: number, t: number): THREE.Color => col(hex, t * by);
  const h = R * p.h;
  k.fine(() => {
    const o = new Faces();
    const N = 14;
    const gap = p.cut * Math.PI * 2;
    // (Its opening a little to one side of who looks: from there round to there again.)
    const from = Math.PI / 2 + 0.25 + gap / 2;
    const at = (i: number, r: number, up: number): number[] => {
      const a = from + (i / N) * (Math.PI * 2 - gap);
      return [x + Math.cos(a) * r, y + up, z + Math.sin(a) * r];
    };
    const e = Math.min(0.012, h * 0.2);
    for (let i = 0; i < N; i++) {
      const lit = (j: number): number => 0.72 + 0.28 * Math.sin(from + (j / N) * (Math.PI * 2 - gap) + 0.5);
      o.tri(at(i, R, 0), at(i + 1, R, 0), at(i + 1, R, h - e), c(p.rind, lit(i) * 0.7), c(p.rind, lit(i + 1) * 0.7), c(p.rind, lit(i + 1)));
      o.tri(at(i, R, 0), at(i + 1, R, h - e), at(i, R, h - e), c(p.rind, lit(i) * 0.7), c(p.rind, lit(i + 1)), c(p.rind, lit(i)));
      o.tri(at(i, R, h - e), at(i + 1, R, h - e), at(i + 1, R - e, h), c(p.rind, 1.05), c(p.rind, 1.05), c(p.rind, 1.2));
      o.tri(at(i, R, h - e), at(i + 1, R - e, h), at(i, R - e, h), c(p.rind, 1.05), c(p.rind, 1.2), c(p.rind, 1.2));
      o.tri([x, y + h, z], at(i, R - e, h), at(i + 1, R - e, h), c(p.rind, 1.12), c(p.rind, 1.18), c(p.rind, 1.18));
    }
    // The two cut faces: rind, then paste, and what is in it.
    for (const [i, t] of [[0, 0.86], [N, 1.04]] as const) {
      const f = (u: number, v: number, out = 0): number[] => {
        const q = at(i, u * R, v * h);
        const a = from + (i / N) * (Math.PI * 2 - gap) + (i ? 1 : -1) * (Math.PI / 2);
        return [q[0]! + Math.cos(a) * out, q[1]!, q[2]! + Math.sin(a) * out];
      };
      const four = (u0: number, v0: number, u1: number, v1: number, hex: number, m: number, out: number): void => {
        o.tri(f(u0, v0, out), f(u1, v0, out), f(u1, v1, out), c(hex, m * t));
        o.tri(f(u0, v0, out), f(u1, v1, out), f(u0, v1, out), c(hex, m * t));
      };
      four(0, 0, 1, 1 - e / h, p.rind, 0.9, 0);
      four(0, 0.05, 0.93, 0.94, p.paste, 1.02, 0.0015);
      for (let j = 0; j < (p.in === 'none' ? 0 : p.in === 'blue' ? 9 : 6); j++) {
        // (Of its own to each face: the same on both looks back at one.)
        const [u, v] = [0.1 + 0.68 * hash01(which * 90 + i + j * 3, 617), 0.14 + 0.68 * hash01(which * 90 + i + j * 3, 618)];
        const s = p.in === 'holes' ? 0.03 + 0.055 * hash01(i + j, 619) : 0.012 + 0.03 * hash01(i + j, 619);
        four(u - s, v - s * (p.in === 'holes' ? 0.9 : 1.6 * hash01(i + j, 620)), u + s, v + s * (p.in === 'holes' ? 0.9 : 2.6 * hash01(i + j, 621)), p.in === 'holes' ? 0xc89a3c : 0x7a96a0, 1, 0.003);
      }
    }
    o.put(k);
  });
  k.afar(() => k.tube('shop', x, y, z, R, R, h, p.rind, 10));
}

const FILLING = [0xa81a24, 0x5a1a44, 0xd88a1c, 0x2c1a3a, 0xc83a2c, 0x8a9a2c] as const;
const CLOTHS = [0xb8302a, 0x2f5a8a, 0x3a7a4a, 0xf2e8d0] as const;
/** A jar a hand high; `n`: what is in it, and what cloth is tied over it. */
export function jam(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  const by = shade(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 0, 1));
  const [fill, cloth] = [FILLING[n % FILLING.length]!, CLOTHS[(n * 3 + 1) % CLOTHS.length]!];
  k.fine(() => {
    const o = new Faces();
    const N = 5;
    const rings = [[0.048, 0, fill, 0.55], [0.05, 0.085, fill, 1.15], [0.042, 0.102, 0xdfe8ea, 0.9], [0.062, 0.1, cloth, 0.6], [0.05, 0.124, cloth, 1], [0.04, 0.134, cloth, 1.2], [0, 0.136, cloth, 1.25]] as const;
    for (let g = 1; g < rings.length; g++) for (let s = 0; s < N; s++) {
      const [lo, hi] = [rings[g - 1]!, rings[g]!];
      const pt = (r: typeof lo | typeof hi, i: number): [number[], THREE.Color] => {
        const a = (i / N) * Math.PI;
        // (The cloth hangs in points.)
        const drop = g > 2 && r[0] === 0.062 && i % 2 ? 0.014 : 0;
        return [[x + Math.cos(a) * r[0], y + r[1] - drop, z + Math.sin(a) * r[0]], col(g >= 3 ? cloth : r[2], by * r[3] * (0.66 + 0.36 * Math.sin(a) - 0.12 * Math.cos(a)))];
      };
      const [[a, ca], [b, cb], [d, cd], [e, ce]] = [pt(lo, s), pt(lo, s + 1), pt(hi, s + 1), pt(hi, s)];
      if (g === 3) continue;
      o.tri(a, b, d, ca, cb, cd);
      if (hi[0]) o.tri(a, d, e, ca, cd, ce);
    }
    o.put(k);
    label(k, [9, 13, 10, 15, 5, 3][n % 6]!, x, y + 0.018, z + 0.0515, 0.052, 0.058);
  });
  k.afar(() => k.box('shop', x, y, z, 0.09, 0.12, 0.08, fill, 0, shade));
}
