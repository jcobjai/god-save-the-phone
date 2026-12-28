import * as THREE from 'three';
import type { Kit } from './kit';
import { type Ring, limb } from './mannequin';

/** GFX-MAP, step 402: what hangs and stands in the windows of the roast-meat shops and the tailors. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const LAMP = new THREE.Vector3(0.35, 0.62, 0.7).normalize();
/** Lacquer under a lamp: bright where it looks at it, deep where it turns away. */
const lacquer: Shade = (_, n) => 0.5 + 0.42 * Math.max(0, n.z * 0.6 + n.y * 0.35 + 0.3) + 1.5 * Math.max(0, n.dot(LAMP)) ** 14;

/** A duck about x, hung from a rail at height `rail`, its breast to the street; the `n`th of a row. */
export function roastDuck(k: Kit, x: number, rail: number, z: number, color: number, n: number): void {
  const s = 0.94 + ((n * 7) % 5) * 0.03;
  const round = k.lean ? 6 : 10;
  const deep = new THREE.Color(color).multiplyScalar(0.72).getHex();
  k.rod('shop', [x, rail + 0.03, z], [x, rail - 0.1, z], 0.005, 0xc4c8ca, 4);
  k.move(x, rail - 0.09, z, () => {
    const part = (rings: readonly Ring[], c: number, m: number): void => limb(k, rings.map(([a, b, d, w, e]) => [a * s, b * s, d * s, w * s, e * s] as const), c, m, lacquer);
    part([[0, 0, 0, 0.013, 0.015], [0, -0.1, 0.004, 0.018, 0.02], [0, -0.17, 0.004, 0.032, 0.034], [0, -0.25, 0.008, 0.074, 0.066], [0, -0.35, 0.012, 0.098, 0.086], [0, -0.44, 0.008, 0.094, 0.08], [0, -0.52, 0, 0.056, 0.046], [0, -0.57, -0.004, 0.02, 0.014]], color, round);
    // The head fallen forward, with its bill.
    part([[0, 0.022, 0.006, 0.014, 0.014], [0, 0.012, 0.03, 0.026, 0.024], [0, -0.016, 0.052, 0.018, 0.016]], color, k.lean ? 4 : 7);
    part([[0, -0.01, 0.052, 0.014, 0.008], [0, -0.05, 0.078, 0.011, 0.004]], 0xc88a2c, 4);
    for (const a of [-1, 1]) {
      part([[a * 0.07, -0.23, 0.01, 0.014, 0.018], [a * 0.106, -0.33, 0.012, 0.022, 0.026], [a * 0.1, -0.41, 0.036, 0.014, 0.016], [a * 0.085, -0.45, 0.05, 0.006, 0.008]], deep, k.lean ? 4 : 6);
      part([[a * 0.04, -0.47, 0.012, 0.034, 0.036], [a * 0.052, -0.56, 0.012, 0.018, 0.018], [a * 0.05, -0.63, 0.006, 0.01, 0.01]], deep, k.lean ? 4 : 6);
    }
  }, (((n * 13) % 7) - 3) * 0.09);
}

/** Pork by the strip: red, charred along its edges, a little crooked. */
export function roastPork(k: Kit, x: number, rail: number, z: number, n: number): void {
  k.rod('shop', [x, rail + 0.03, z], [x, rail - 0.12, z], 0.005, 0xc4c8ca, 4);
  for (const [i, q] of [-0.048, 0.048].entries()) {
    const w = 0.03 + ((n + i) % 3) * 0.004;
    limb(k, [[x + q * 0.7, rail - 0.1, z, w * 0.5, 0.014], [x + q, rail - 0.2, z + 0.006, w, 0.026], [x + q * 1.1, rail - 0.36, z, w * 1.12, 0.028], [x + q, rail - 0.5, z + 0.004, w * 0.9, 0.024], [x + q * 0.9, rail - 0.58 - i * 0.03, z, w * 0.4, 0.012]], i ? 0x9a2018 : 0x86190f, k.lean ? 4 : 8, lacquer);
  }
}

const BODY: readonly Ring[] = [[0, 1.5, -0.012, 0.056, 0.052], [0, 1.472, -0.012, 0.112, 0.068], [0, 1.432, -0.01, 0.182, 0.086], [0, 1.365, 0, 0.205, 0.11], [0, 1.26, 0.01, 0.193, 0.122], [0, 1.11, 0.004, 0.163, 0.108], [0, 0.95, 0.002, 0.184, 0.118], [0, 0.78, 0.004, 0.2, 0.126], [0, 0.79, 0.004, 0.18, 0.108]];
/** How far forward the coat is at (x, y). */
function front(x: number, y: number): number {
  const i = Math.max(1, BODY.findIndex((r) => r[1] <= y));
  const [a, b] = [BODY[i - 1]!, BODY[i]!];
  const t = (a[1] - y) / (a[1] - b[1] || 1);
  const at = (q: 2 | 3 | 4): number => a[q] + (b[q] - a[q]) * t;
  return at(2) + at(4) * Math.sqrt(Math.max(0.05, 1 - (x / at(3)) ** 2));
}

/** A suit on its stand about (x, z), facing +z: shirt, tie and lapels; `tacked`: still in white thread. */
export function suit(k: Kit, x: number, z: number, cloth: number, tie: number, tacked: boolean): void {
  const n = k.lean ? 6 : 8;
  const tone = (q: number): number => new THREE.Color(cloth).multiplyScalar(q).getHex();
  k.move(x, 0, z, () => {
    k.tube('shop', 0, 0, 0, 0.19, 0.15, 0.03, 0x3a2416, 12);
    k.tube('shop', 0, 0.03, 0, 0.02, 0.02, 0.78, 0x3a2416, 6);
    limb(k, BODY, cloth, k.lean ? 10 : 16);
    limb(k, [[0, 1.6, -0.012, 0.012, 0.012], [0, 1.585, -0.012, 0.04, 0.04], [0, 1.545, -0.012, 0.047, 0.047], [0, 1.47, -0.012, 0.05, 0.048]], 0xd8c8a8, n);
    k.ball('shop', 0, 1.625, -0.012, 0.024, 0x3a2416, 1, 6);
    limb(k, [[0, 1.525, -0.012, 0.055, 0.054], [0, 1.485, -0.008, 0.072, 0.064]], 0xf2efe6, n);
    for (const a of [-1, 1]) limb(k, [[a * 0.15, 1.436, -0.006, 0.04, 0.05], [a * 0.202, 1.402, -0.006, 0.058, 0.064], [a * 0.228, 1.3, -0.012, 0.055, 0.062], [a * 0.246, 1.1, -0.012, 0.047, 0.052], [a * 0.252, 0.94, 0.012, 0.042, 0.045], [a * 0.25, 0.86, 0.026, 0.036, 0.04]], tone(0.92), n);
    // The opening: down to a point at the button, the shirt in it, a lapel each side of it with its notch.
    const [top, foot] = [1.485, 1.12];
    const open = (y: number): number => 0.056 * ((y - foot) / (top - foot)) ** 0.8;
    const lapel = (y: number): number => (y > 1.37 ? 0.034 + (top - y) * 0.2 : 0.078 * Math.max(0, (y - foot) / (1.37 - foot)) ** 0.9);
    const strip = (from: (y: number) => number, to: (y: number) => number, out: number, c: number, y0: number, y1: number, steps: number): void => {
      const at: [number, number, number][][] = [];
      for (let i = 0; i <= steps; i++) {
        const y = y0 + ((y1 - y0) * i) / steps;
        at.push([from(y), to(y)].map((q) => [q, y, front(q, y) + out]));
      }
      for (let i = 0; i < steps; i++) {
        const [a, b, d, e] = [at[i]![0]!, at[i]![1]!, at[i + 1]![1]!, at[i + 1]![0]!];
        k.poly('shop', b[0] > a[0] ? [a, b, d, e] : [b, a, e, d], c);
      }
    };
    strip((y) => -open(y), open, 0.004, 0xf2efe6, foot, top, 4);
    strip((y) => -(0.013 + 0.016 * ((top - y) / (top - foot))) * Math.min(1, (y - foot) * 16), (y) => (0.013 + 0.016 * ((top - y) / (top - foot))) * Math.min(1, (y - foot) * 16), 0.012, tie, foot + 0.004, top - 0.03, 4);
    for (const a of [-1, 1]) {
      strip((y) => a * open(y), (y) => a * (open(y) + lapel(y)), 0.01, tone(1.25), foot, 1.37, 4);
      strip((y) => a * open(y), (y) => a * (open(y) + lapel(y)), 0.01, tone(1.25), 1.378, top, 2);
      k.box('shop', a * 0.1, 0.93, front(0.1, 0.94) - 0.002, 0.11, 0.035, 0.01, tone(0.7));
      if (tacked) for (let y = 0.84; y < 1.34; y += 0.055) k.box('shop', a * 0.135, y, front(0.135, y) + 0.001, 0.004, 0.03, 0.004, 0xf2efe6);
    }
    for (const y of [1.085, 0.985]) k.ball('shop', 0.006, y, front(0, y) + 0.004, 0.011, 0x16161a, 0.8, 6);
    k.poly('shop', [[0.085, 1.292, front(0.085, 1.29) + 0.004], [0.128, 1.292, front(0.128, 1.29) + 0.004], [0.112, 1.322, front(0.112, 1.32) + 0.006]], 0xf2efe6);
  });
}
