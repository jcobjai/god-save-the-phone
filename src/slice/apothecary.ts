import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 604: what stands on a chemist's shelves. Only the side to the room is made. No writing: a paper label with
 * its border and two lines, as one sees it from the pavement.
 */
interface Jar {
  /** Half its width; how far on the next one of its kind stands. */
  r: number;
  step: number;
  /** Radius (of r), height (m), colour (0 body, 1 lid, 2 dark), how light. */
  rings: readonly (readonly [number, number, number, number])[];
  body: readonly number[];
  lid: readonly number[];
  /** The label: from, to (m). */
  paper: readonly [number, number];
}
const WHITE = 0xf2efe6;
export const JARS: readonly Jar[] = [
  // Porcelain, with a waist and a knob to its lid.
  { r: 0.046, step: 0.108, rings: [[0.9, 0, 0, 0.6], [0.82, 0.03, 0, 0.95], [1, 0.16, 0, 1.05], [0.84, 0.178, 1, 0.85], [0.28, 0.208, 1, 1.1], [0.3, 0.226, 1, 1.2], [0, 0.232, 1, 1.2]], body: [WHITE], lid: [WHITE, 0xc9a24a], paper: [0.055, 0.125] },
  // Brown glass, a rubber bulb on its dropper.
  { r: 0.03, step: 0.074, rings: [[1, 0, 0, 0.55], [1, 0.088, 0, 1.15], [0.46, 0.106, 0, 0.9], [0.46, 0.126, 2, 1.8], [0.27, 0.128, 1, 0.8], [0.22, 0.162, 1, 1.15]], body: [0x8a4a1c, 0x7a3c16], lid: [0xa83228, 0x3a3a3c], paper: [0.02, 0.074] },
  // Ointment: low and wide, a coloured lid.
  { r: 0.05, step: 0.112, rings: [[0.94, 0, 0, 0.6], [0.94, 0.045, 0, 1], [1, 0.046, 1, 0.7], [1, 0.07, 1, 1.05], [0, 0.074, 1, 1.25]], body: [WHITE, 0xd8e4dc], lid: [0x2f7a5a, 0xc8402f, 0x2f5a9a], paper: [0.01, 0.038] },
  // Pills: a white tub, a ribbed lid.
  { r: 0.036, step: 0.084, rings: [[0.95, 0, 0, 0.6], [0.95, 0.115, 0, 1.05], [0.88, 0.122, 1, 0.75], [0.88, 0.15, 1, 1.1], [0, 0.152, 1, 1.25]], body: [WHITE, 0x2f8a6a, 0xe07a2a], lid: [0x2f5a9a, WHITE, 0x2a2c30], paper: [0.024, 0.096] },
  // Blue glass, tall, a stopper.
  { r: 0.034, step: 0.082, rings: [[1, 0, 0, 0.5], [1, 0.135, 0, 1.2], [0.4, 0.165, 0, 0.85], [0.4, 0.2, 0, 1.2], [0.56, 0.22, 1, 1.1], [0, 0.236, 1, 1.3]], body: [0x1f4fa8, 0x2a7a4a], lid: [0xb8c8d4], paper: [0.035, 0.105] },
];
const INK = [0x2c4a6a, 0x8a2f2f, 0x2f5a44, 0x3a2c20] as const;
/** Half round, to the room: its corners. */
const N = 3;

/** A shelf from x0 to x1, its top at y, its middle at z: a few of one make, then a few of another. */
export function rowOfJars(k: Kit, shade: (p: THREE.Vector3, n: THREE.Vector3) => number, x0: number, x1: number, y: number, z: number, seed: number): void {
  const of = (i: number, s: number): number => hash01(seed * 37 + i, s);
  const runs: { j: Jar; x: number; n: number; i: number }[] = [];
  let was = -1;
  for (let x = x0, i = 0; ; i++) {
    let m = Math.floor(of(i, 604) * JARS.length);
    if (m === was) m = (m + 1) % JARS.length;
    was = m;
    const j = JARS[m]!;
    const n = Math.min(2 + Math.floor(of(i, 605) * 3), Math.floor((x1 - x) / j.step));
    if (n < 1) break;
    runs.push({ j, x, n, i });
    x += n * j.step + 0.012;
  }
  // From across the street: a block of the colour of each.
  k.afar(() => {
    for (const { j, x, n, i } of runs) {
      const h = j.rings[j.rings.length - 1]![1] * 0.85;
      k.box('shop', x + (n * j.step) / 2, y, z, n * j.step - 0.02, h, j.r * 1.6, j.body[Math.floor(of(i, 606) * j.body.length)]!, 0, shade);
    }
  });
  k.fine(() => {
    const o = new Faces();
    for (const { j, x, n, i } of runs) {
      const [body, lid, ink] = [j.body[Math.floor(of(i, 606) * j.body.length)]!, j.lid[Math.floor(of(i, 607) * j.lid.length)]!, INK[Math.floor(of(i, 608) * INK.length)]!];
      for (let c = 0; c < n; c++) {
        const px = x + (c + 0.5) * j.step;
        const by = shade(new THREE.Vector3(px, y + 0.1, z), new THREE.Vector3(0, 0, 1));
        // Light on its left shoulder, none at its edges.
        const tone = (hex: number, t: number, a: number): THREE.Color => col(hex, by * t * (0.62 + 0.42 * Math.sin(a) + 0.12 * Math.cos(a) * -1));
        for (let g = 1; g < j.rings.length; g++) {
          const [[r0, h0, c0, t0], [r1, h1, c1, t1]] = [j.rings[g - 1]!, j.rings[g]!];
          const hue = [body, lid, 0x26282a];
          const kind = hue[Math.max(c0, c1)]!;
          for (let s = 0; s < N; s++) {
            const [a, b] = [(s / N) * Math.PI, ((s + 1) / N) * Math.PI];
            const at = (t: number, r: number, h: number): number[] => [px + Math.cos(t) * r * j.r, y + h, z + Math.sin(t) * r * j.r];
            if (r0) o.tri(at(a, r0, h0), at(b, r0, h0), at(a, r1, h1), tone(kind, t0, a), tone(kind, t0, b), tone(kind, t1, a));
            if (r1) o.tri(at(b, r0, h0), at(b, r1, h1), at(a, r1, h1), tone(kind, t0, b), tone(kind, t1, b), tone(kind, t1, a));
          }
        }
        // The label, on the face that looks at one.
        const [lo, hi] = j.paper;
        const f = z + j.r * 1.0 + 0.002;
        const lw = j.r * 0.72;
        o.quad(px - lw, y + lo, px + lw, y + hi, f, col(ink, by));
        o.quad(px - lw + 0.004, y + lo + 0.004, px + lw - 0.004, y + hi - 0.004, f + 0.001, col(0xf4ecd4, by));
        const mid = (lo + hi) / 2;
        o.quad(px - lw * 0.62, y + mid + 0.003, px + lw * 0.62, y + mid + 0.003 + (hi - lo) * 0.2, f + 0.002, col(ink, by));
      }
    }
    o.put(k);
  });
}

/** Step 605: a great jar of coloured water, `s` m to a metre: the light goes through it from the street and gathers low on the far side. */
export function carboy(k: Kit, shade: (p: THREE.Vector3, n: THREE.Vector3) => number, x: number, y: number, z: number, s: number, c: number): void {
  const by = shade(new THREE.Vector3(x, y + 0.2 * s, z), new THREE.Vector3(0, 0, 1));
  const [M, CLEAR] = [k.lean ? 16 : 20, 0xc8dce0];
  const g = new Faces();
  const rim = (rings: readonly (readonly [number, number, number, number])[], sides = M): void => {
    for (let j = 1; j < rings.length; j++) for (let i = 0; i < sides; i++) {
      const [lo, hi] = [rings[j - 1]!, rings[j]!];
      const corner = (R: typeof lo, n: number): [number[], THREE.Color] => {
        const a = (n / sides) * Math.PI * 2;
        // Bright on the left where the light comes in, brighter low on the right where it gathers.
        const t = R[2]! * (0.72 + 0.3 * Math.max(0, -Math.cos(a - 0.7)) + 0.5 * Math.max(0, Math.cos(a - 0.6)) ** 3 * (R[3]! ? 1 : 0.4));
        return [[x + Math.cos(a) * R[0]! * s, y + R[1]! * s, z + Math.sin(a) * R[0]! * s], col(R[3]! ? c : CLEAR, t * by)];
      };
      const [[a, ca], [b, cb], [d, cd], [e, ce]] = [corner(lo, i), corner(lo, i + 1), corner(hi, i + 1), corner(hi, i)];
      if (lo[0]) g.tri(a, b, d, ca, cb, cd);
      if (hi[0]) g.tri(a, d, e, ca, cd, ce);
    }
  };
  // The water, and its top; the glass over it, its lip and its stopper.
  rim([[0.1, 0, 0.6, 1], [0.135, 0.03, 1.25, 1], [0.152, 0.1, 1.1, 1], [0.146, 0.16, 0.9, 1], [0.122, 0.215, 0.75, 1], [0, 0.216, 1.5, 1]]);
  rim([[0.036, 0.35, 0.8, 0], [0.032, 0.44, 1, 0], [0.056, 0.455, 0.75, 0], [0.05, 0.468, 1.15, 0], [0.022, 0.47, 0.7, 0]], M / 2);
  rim([[0.022, 0.47, 0.7, 0], [0.05, 0.525, 1, 0], [0.03, 0.57, 1.25, 0], [0, 0.6, 1.3, 0]], M / 2);
  g.put(k);
  k.add('glassware', new THREE.LatheGeometry([[0.154, 0.1], [0.148, 0.165], [0.122, 0.225], [0.078, 0.29], [0.036, 0.35]].map(([r, h]) => new THREE.Vector2(r! * s, h! * s)), M).translate(x, y, z), 0xffffff);
}
