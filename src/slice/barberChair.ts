import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { label } from './packets';

/** GFX-MAP, step 603: what a barber works with: the chair, the shelf before the glass, and the chairs of those who wait. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const [STEEL, CHINA, DARK] = [0xc4c8cc, 0xf4f1ea, 0x1e2022];

/** A pad standing up, its middle at (0, y, z): `w` by `h`, fuller in the middle by `full`, its corners taken off, a seam round it. */
function pad(o: Faces, y: number, z: number, w: number, h: number, full: number, lean: number, c: (by: number) => THREE.Color): void {
  const [N, M] = [6, 4];
  const at = (i: number, j: number, s: number): number[] => {
    const [u, v] = [(i / N) * 2 - 1, (j / M) * 2 - 1];
    const swell = (1 - u ** 4) * (1 - v ** 4);
    return [u * (w / 2) * (1 - 0.13 * v ** 6), y + v * (h / 2) * (1 - 0.1 * u ** 6), z + v * lean + s * (0.012 + full * swell)];
  };
  const tone = (i: number, j: number, s: number): THREE.Color => {
    const [u, v] = [(i / N) * 2 - 1, (j / M) * 2 - 1];
    return c((s > 0 ? 0.9 : 0.72) * (0.62 + 0.38 * (1 - u ** 4) * (1 - v ** 4) + 0.2 * v));
  };
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const [a, b, d, e] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const;
    const l = s > 0 ? [a, b, d, a, d, e] : [b, a, e, b, e, d];
    for (const t of [0, 3]) o.tri(at(l[t]![0], l[t]![1], s), at(l[t + 1]![0], l[t + 1]![1], s), at(l[t + 2]![0], l[t + 2]![1], s), tone(l[t]![0], l[t]![1], s), tone(l[t + 1]![0], l[t + 1]![1], s), tone(l[t + 2]![0], l[t + 2]![1], s));
  }
  // The piping between its two halves.
  for (let i = 0; i < N; i++) for (const j of [0, M]) {
    const [a, b, d, e] = [at(i, j, 1), at(i + 1, j, 1), at(i + 1, j, -1), at(i, j, -1)];
    o.tri(a, b, d, c(j ? 1.25 : 0.5));
    o.tri(a, d, e, c(j ? 1.25 : 0.5));
  }
  for (let j = 0; j < M; j++) for (const i of [0, N]) {
    const [a, b, d, e] = [at(i, j, 1), at(i, j + 1, 1), at(i, j + 1, -1), at(i, j, -1)];
    o.tri(a, b, d, c(0.8));
    o.tri(a, d, e, c(0.8));
  }
}

/** Whoever sits in it looks to −z; it stands about the origin. */
export function barberChair(k: Kit, shade: Shade, leather: number, short: boolean): void {
  const by = shade(new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(0, 1, 0));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  const o = new Faces();
  o.turned(0, 0, [[0.3, 0, c(STEEL, 0.5)], [0.3, 0.02, c(STEEL, 0.9)], [0.24, 0.05, c(STEEL, 1.15)], [0.08, 0.075, c(STEEL, 0.7)], [0.065, 0.24, c(STEEL, 1.1)], [0.05, 0.25, c(STEEL, 0.6)], [0.05, 0.4, c(STEEL, 0.95)]], 16);
  pad(o, short ? 0.68 : 0.83, 0.25, 0.52, short ? 0.26 : 0.6, 0.045, 0.03, (t) => c(leather, t));
  if (!short) pad(o, 1.22, 0.29, 0.28, 0.15, 0.035, 0, (t) => c(leather, t));
  o.put(k);
  k.box('shop', 0, 0.4, 0, 0.5, 0.05, 0.48, STEEL, 0, shade);
  k.box('shop', 0, 0.45, -0.01, 0.54, 0.1, 0.5, leather, 0.03, shade);
  for (const a of [-0.31, 0.31]) {
    k.box('shop', a, 0.68, 0, 0.075, 0.05, 0.42, leather, 0.02, shade);
    k.rod('shop', [a, 0.43, -0.13], [a, 0.68, -0.13], 0.014, STEEL, 5, true);
    k.rod('shop', [a, 0.43, 0.14], [a, 0.68, 0.14], 0.014, STEEL, 5, true);
  }
  k.box('shop', 0, 0.2, -0.42, 0.38, 0.03, 0.18, STEEL, 0, shade);
  k.fine(() => {
    if (!short) for (const a of [-0.05, 0.05]) k.rod('shop', [a, 1.1, 0.275], [a, 1.18, 0.285], 0.007, STEEL, 4, true);
    for (const a of [-0.13, 0.13]) k.rod('shop', [a, 0.4, -0.2], [a, 0.22, -0.4], 0.012, STEEL, 4, true);
    for (let i = 0; i < 4; i++) k.box('shop', 0, 0.23, -0.485 + i * 0.043, 0.34, 0.006, 0.014, DARK);
    // The lever that lets it down.
    k.rod('shop', [0.05, 0.3, 0.02], [0.33, 0.34, 0.12], 0.009, STEEL, 5, true);
    k.ball('shop', 0.33, 0.34, 0.12, 0.018, DARK, 1, 5);
  });
}

/** For those who wait, their backs to the street: a pad on a frame of steel tube. */
export function waitingChair(k: Kit, shade: Shade, leather: number): void {
  const by = shade(new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(0, 1, 0));
  const o = new Faces();
  pad(o, 0.69, 0.2, 0.46, 0.34, 0.028, 0.025, (t) => col(leather, t * by * 1.05));
  o.put(k);
  k.box('shop', 0, 0.39, 0, 0.47, 0.075, 0.43, leather, 0.02, shade);
  for (const a of [-0.225, 0.225]) {
    // One tube: along the floor, up before, back beneath the seat, up behind.
    const run = [[0.2, 0.013], [-0.19, 0.013], [-0.21, 0.385], [0.17, 0.385], [0.215, 0.8]] as const;
    for (let i = 1; i < run.length; i++) k.rod('shop', [a, run[i - 1]![1], run[i - 1]![0]], [a, run[i]![1], run[i]![0]], 0.012, STEEL, 5, true);
  }
}

const THINGS = ['combs', 'bottles', 'clippers', 'brush', 'spray'] as const;
/** The shelf before one glass, its middle at x, its top at y. `n`: which of them it is. */
export function station(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  const by = shade(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 1, 0));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  // Towels, rolled, in a heap.
  const side = n % 2 ? -1 : 1;
  k.move(x + side * 0.33, y, z, () => {
    const o = new Faces();
    for (const [u, v] of [[-0.066, 0], [0, 0], [0.066, 0], [-0.033, 0.055], [0.033, 0.055], [0, 0.11]] as const) {
      const hex = [CHINA, 0xd8e4e4, CHINA][Math.round((u + v) * 60 + 9) % 3]!;
      for (let i = 0; i < 7; i++) {
        const at = (j: number, r: number, d: number): number[] => [u + Math.cos((j / 7) * Math.PI * 2) * r, v + 0.032 + Math.sin((j / 7) * Math.PI * 2) * r, d];
        const lit = (j: number): THREE.Color => c(hex, 0.78 + 0.3 * Math.sin((j / 7) * Math.PI * 2));
        o.tri(at(i, 0.032, 0.1), at(i, 0.032, -0.08), at(i + 1, 0.032, -0.08), lit(i), lit(i), lit(i + 1));
        o.tri(at(i, 0.032, 0.1), at(i + 1, 0.032, -0.08), at(i + 1, 0.032, 0.1), lit(i), lit(i + 1), lit(i + 1));
        // Its end, wound: dark, then light.
        o.tri([u, v + 0.032, 0.092], at(i, 0.032, 0.1), at(i + 1, 0.032, 0.1), c(hex, 0.45), c(hex, 0.98), c(hex, 0.98));
      }
    }
    o.put(k);
  });
  k.fine(() => {
    const o = new Faces();
    for (let i = 0; i < THINGS.length; i++) {
      const what = THINGS[(i + n) % THINGS.length]!;
      const u = x - side * 0.39 + side * i * 0.126;
      if (what === 'combs') {
        // In something blue, in a jar with a steel lid.
        o.turned(u, z, [[0.034, y + 0.004, c(0x1c5a9a, 0.7)], [0.034, y + 0.105, c(0x3a8ad0)], [0, y + 0.105, c(0x5aa4e4)]], 8);
        for (const [d, hex] of [[-0.013, DARK], [0.004, 0xe8dcc0], [0.018, 0xa8402c]] as const) {
          o.quad(u + d - 0.007, y + 0.09, u + d + 0.007, y + 0.2, z + d * 0.4, c(hex));
          o.quad(u + d + 0.007, y + 0.09, u + d - 0.007, y + 0.2, z + d * 0.4, c(hex, 0.7));
        }
        k.add('glassware', new THREE.CylinderGeometry(0.038, 0.038, 0.15, 9, 1, true).translate(u, y + 0.075, z), 0xffffff);
        o.turned(u, z, [[0.041, y + 0.145, c(STEEL, 0.7)], [0.041, y + 0.158, c(STEEL, 1.1)], [0.032, y + 0.158, c(DARK)]], 9);
      } else if (what === 'bottles') {
        for (const [d, h, hex, l] of [[-0.034, 0.17, 0x2f6a5a, 7], [0.034, 0.145, 0xb8862e, 5]] as const) {
          o.turned(u + d, z - 0.02, [[0.029, y, c(hex, 0.6)], [0.03, y + h * 0.72, c(hex, 1.1)], [0.012, y + h * 0.82, c(hex, 0.8)], [0.012, y + h, c(DARK, 1.3)], [0, y + h, c(DARK, 2)]], 8);
          label(k, l, u + d, y + 0.03, z + 0.0105, 0.042, 0.07);
        }
      } else if (what === 'clippers') {
        o.turned(u, z, [[0.036, y, c(DARK)], [0.034, y + 0.02, c(DARK, 1.8)], [0, y + 0.024, c(DARK, 1.2)]], 8);
        o.turned(u, z, [[0.014, y + 0.02, c(DARK, 1.6)], [0.021, y + 0.07, c(0x8a1c1c, 1.2)], [0.018, y + 0.125, c(DARK, 1.8)], [0.021, y + 0.135, c(STEEL)], [0.019, y + 0.155, c(STEEL, 1.15)], [0, y + 0.155, c(STEEL, 0.7)]], 7, 1.1, 0.8);
      } else if (what === 'brush') {
        // A bowl of soap, the brush stood by it.
        o.turned(u - 0.022, z + 0.02, [[0.022, y, c(CHINA, 0.55)], [0.038, y + 0.034, c(CHINA)], [0.034, y + 0.03, c(0xffffff)], [0, y + 0.04, c(0xffffff, 1.05)]], 9);
        o.turned(u + 0.034, z - 0.02, [[0.016, y, c(0x3a1c10)], [0.009, y + 0.03, c(0x7a4424)], [0.016, y + 0.05, c(0x5a2c18)], [0.013, y + 0.054, c(0x6a5a44)], [0.024, y + 0.1, c(0xd8c8a8)], [0, y + 0.112, c(0xf0e6d0)]], 7);
      } else {
        o.turned(u, z, [[0.03, y, c(0xb8c4cc, 0.6)], [0.031, y + 0.09, c(0xd4e0e6)], [0.011, y + 0.12, c(0xb8c4cc)], [0.011, y + 0.135, c(DARK)]], 8);
        o.quad(u - 0.016, y + 0.133, u + 0.036, y + 0.153, z + 0.008, c(DARK, 1.5));
        o.stick([u + 0.02, y + 0.14, z], [u + 0.034, y + 0.1, z], 0.007, c(0xc8402f));
      }
    }
    o.put(k);
  });
}
