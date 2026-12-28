import * as THREE from 'three';
import { hash01 as hash } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

const hash01 = (a: number, b: number, c: number): number => hash(a * 31 + c * 7.3, b * 17 + c * 3.1);

/** GFX-MAP, step 640: pictures for a gallery, laid on in strokes: each a subject told as a colour at every point of the canvas. */
type Subject = (u: number, v: number) => THREE.Color;
const mix = (a: number, b: number, t: number): THREE.Color => col(a).lerp(col(b), Math.max(0, Math.min(1, t)));
const within = (u: number, v: number, x: number, y: number, rx: number, ry: number): boolean => ((u - x) / rx) ** 2 + ((v - y) / ry) ** 2 < 1;

const SUBJECTS: readonly Subject[] = [
  // The river at the end of the day: a dome, some roofs, the sun and what the water makes of it.
  (u, v) => {
    const roofs = 0.5 + 0.05 * Math.floor(3 * Math.abs(Math.sin(u * 17))) * 0.6;
    if (v > 0.46 && (v < roofs || within(u, v, 0.32, 0.6, 0.09, 0.12) || (Math.abs(u - 0.32) < 0.015 && v < 0.82))) return mix(0x3a3350, 0x6a4a5e, (v - 0.46) * 4);
    if (within(u, v, 0.7, 0.62, 0.07, 0.08)) return col(0xfff0b0);
    if (v > 0.46) return mix(0xf2a24a, 0x5a6fa0, (v - 0.46) * 1.9);
    const glint = Math.abs(u - 0.7) < 0.05 + (0.46 - v) * 0.25 && Math.sin(v * 95) > -0.2;
    return glint ? col(0xf8c468) : mix(0x23324f, 0x7a6480, v * 2.1);
  },
  // A street in the wet, lamps lit, three umbrellas.
  (u, v) => {
    for (const [x, y, c] of [[0.24, 0.42, 0x1c2230], [0.5, 0.36, 0xb8322c], [0.72, 0.46, 0x1f2a3a]] as const) {
      if (v > y && within(u, v, x, y, 0.12, 0.12)) return col(c);
      if (Math.abs(u - x) < 0.035 && v <= y && v > y - 0.24) return col(0x20242e);
      if (Math.abs(u - x) < 0.045 && v <= y - 0.24 && v > y - 0.36) return mix(c, 0x6a7078, 0.55);
    }
    for (const x of [0.1, 0.38, 0.88]) if (within(u, v, x, 0.74, 0.035, 0.05) || (Math.abs(u - x) < 0.025 && v < 0.24)) return col(0xffd98a);
    if (v > 0.3 && Math.abs(u - 0.5) > (v - 0.3) * 0.4 + 0.1) return mix(0x4a4a58, 0x7a6a62, (Math.sin(u * 40) + 1) / 2);
    return v > 0.3 ? mix(0xa8a8ae, 0xc8ccd2, v) : mix(0x4a525e, 0x8a9098, v * 3);
  },
  // Poppies up to a line of trees.
  (u, v) => {
    if (v > 0.62) return within(u, v, 0.2, 0.62, 0.16, 0.16) || within(u, v, 0.86, 0.62, 0.2, 0.1) ? mix(0x2a4a32, 0x4a6a3a, u) : mix(0xd8e4ea, 0x5f93c0, (v - 0.62) * 2.6);
    const near = 1 - v / 0.62;
    return hash01(Math.floor(u * 24), Math.floor(v * 30), 7) < 0.18 + near * 0.3 ? mix(0xd8402a, 0x9a1f1c, near) : mix(0xa8a850, 0x3f6a34, near);
  },
  // A portrait, three-quarter length, of a telephone.
  (u, v) => {
    if (within(u, v, 0.5, 0.92, 0.07, 0.05)) return col(0xe8c25e);
    if (Math.abs(u - 0.5) < 0.17 && v > 0.24 && v < 0.84) return Math.abs(u - 0.5) < 0.14 && v > 0.29 && v < 0.79 ? mix(0x9fd0e0, 0x2f5a80, 1 - v + (u - 0.36)) : col(0x17181c);
    if (v < 0.3 + 0.12 * Math.sin(u * 3.1)) return mix(0x5a1420, 0xa82a30, (Math.sin(u * 23 + v * 6) + 1) / 2);
    return mix(0x231a14, 0x6a4e30, 1 - Math.hypot(u - 0.42, v - 0.6) * 1.5);
  },
];
export const OILS = SUBJECTS.length;

/** Subject `n` on a canvas `w` by `h` with its middle at (x, y), facing the street; `seed` for the hand. */
export function oil(k: Kit, n: number, seed: number, x: number, y: number, z: number, w: number, h: number): void {
  const of = SUBJECTS[n % OILS]!;
  const lay = (across: number, up: number): void => {
    const o = new Faces();
    // Rows of strokes on a slant, along lines that wander, none over another: each runs from colour to colour with a little of
    // its own, so that what is painted holds together from the pavement and comes apart close to.
    const line = (u: number, j: number): number => (j <= 0 ? 0 : j >= up ? 1 : (j + 0.42 * Math.sin(u * 9 + j * 1.9 + seed) + 0.2 * Math.sin(u * 23 + j * 4.1)) / up);
    for (let j = 0; j < up; j++) {
      const lean = (hash01(j, seed, 3) - 0.5) * 1.2;
      const edge = (i: number, end: number): number => (i <= 0 ? 0 : i >= across ? 1 : Math.max(0, Math.min(1, (i + (j % 2 ? 0.25 : -0.25) + (hash01(i, j, seed) - 0.5) * 0.5 + end * lean) / across)));
      for (let i = 0; i < across; i++) {
        const own = 0.9 + hash01(i, j, seed + 11) * 0.2;
        const body = of((i + 0.5) / across, (j + 0.5) / up);
        const corner = (u: number, l: number): { p: number[]; c: THREE.Color } => {
          const v = line(u, l);
          return { p: [x + (u - 0.5) * w, y + (v - 0.5) * h, z], c: of(u, v).lerp(body, 0.45).multiplyScalar(own * (l > j ? 1.05 : 0.93)) };
        };
        const [a, b, d, e] = [corner(edge(i, -0.5), j), corner(edge(i + 1, -0.5), j), corner(edge(i + 1, 0.5), j + 1), corner(edge(i, 0.5), j + 1)];
        o.tri(a.p, b.p, d.p, a.c, b.c, d.c);
        o.tri(a.p, d.p, e.p, a.c, d.c, e.c);
      }
    }
    o.put(k);
  };
  k.fine(() => lay(17, 22));
  k.afar(() => lay(6, 8));
}

/** The card beside a picture: who, what and for how much, too small to read. */
export function caption(k: Kit, n: number, x: number, y: number, z: number): void {
  k.box('shop', x, y, z, 0.12, 0.085, 0.006, 0xf6f4ee);
  k.fine(() => {
    const o = new Faces();
    for (let i = 0; i < 4; i++) {
      const top = y + 0.07 - i * 0.017;
      o.quad(x - 0.048, top - (i ? 0.005 : 0.008), x - 0.048 + (i ? 0.045 : 0.06) + hash01(n, i, 5) * 0.035, top, z + 0.005, col(i ? 0x7a7a7c : 0x1c1c1e));
    }
    o.put(k);
  });
}
