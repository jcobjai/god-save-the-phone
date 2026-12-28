import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 685: the pictures on a Chinese restaurant's walls. Every one of them hung the same two prints that any café
 * has. These are brush paintings on hanging scrolls: bamboo, hills in mist, two carp, plum blossom, a heron in the reeds.
 */
export const PAINTED = ['bamboo', 'hills', 'carp', 'blossom', 'heron'] as const;
/** The scroll: its width and height, and the painting in it (m). */
export const SCROLL = { w: 0.56, h: 1.16, pw: 0.42, ph: 0.82, up: 0.03 } as const;
type At = (u: number, v: number, out: number) => readonly number[];
type XY = readonly [number, number];
const SILK = [0x7a2420, 0x2f5a4a, 0xb08a48, 0x2a3f5a, 0x6a4a5a] as const;
const [PAPER, INK, WOOD] = [0xeee4cb, 0x23282a, 0x3a1a12] as const;

/** One of them about the middle of the frame `at` puts it in: u across, v up, `out` from the wall (m). `by`: how light it is there. */
export function hangingScroll(k: Kit, at: At, n: number, by: number): void {
  const c = (hex: number, t = 1): THREE.Color => col(hex, by * t);
  const kind = PAINTED[((n % PAINTED.length) + PAINTED.length) % PAINTED.length]!;
  const { w, h, pw, ph, up } = SCROLL;
  const o = new Faces();
  let z = 0.012;
  /** A flat shape with a colour to each corner, or one for all. */
  const shape = (l: readonly XY[], ...t: readonly THREE.Color[]): void => {
    for (let i = 1; i + 1 < l.length; i++) o.tri(at(...l[0]!, z), at(...l[i]!, z), at(...l[i + 1]!, z), t[0]!, t[Math.min(i, t.length - 1)]!, t[Math.min(i + 1, t.length - 1)]!);
  };
  const rect = (u: number, v: number, hw: number, hh: number, lo: THREE.Color, hi = lo): void => shape([[u - hw, v - hh], [u + hw, v - hh], [u + hw, v + hh], [u - hw, v + hh]], lo, lo, hi, hi);
  rect(0, 0, w / 2, h / 2, c(SILK[n % SILK.length]!, 0.86), c(SILK[n % SILK.length]!, 1.08));
  z = 0.014;
  rect(0, up, pw / 2 + 0.008, ph / 2 + 0.008, c(0xc8a860));
  z = 0.0155;
  rect(0, up, pw / 2, ph / 2, c(PAPER, 0.94), c(PAPER, 1.05));
  o.put(k);
  // Its rods, the lower with a knob at each end, and the cord it hangs by.
  k.rod('shop', [...at(-w / 2 - 0.01, h / 2, 0.016)] as [number, number, number], [...at(w / 2 + 0.01, h / 2, 0.016)] as [number, number, number], 0.011, WOOD, 6);
  k.rod('shop', [...at(-w / 2 - 0.035, -h / 2, 0.02)] as [number, number, number], [...at(w / 2 + 0.035, -h / 2, 0.02)] as [number, number, number], 0.017, WOOD, 6);
  k.fine(() => {
    for (const s of [-1, 1]) k.rod('shop', [...at(s * w * 0.28, h / 2, 0.012)] as [number, number, number], [...at(0, h / 2 + 0.13, 0.012)] as [number, number, number], 0.003, 0x8a2420, 4);
    const f = new Faces();
    // (What runs off the paper stops at its edge.)
    const on = (n: number): number => Math.min(1, Math.max(0, n));
    const y = (v: number): number => up - ph / 2 + on(v) * ph;
    const x = (u: number): number => (on(u) - 0.5) * pw;
    const ink = (t: number, hex: number = INK): THREE.Color => c(PAPER).lerp(c(hex), t);
    const draw = (l: readonly XY[], ...t: readonly THREE.Color[]): void => {
      z += 0.00004;
      for (let i = 1; i + 1 < l.length; i++) f.tri(at(x(l[0]![0]), y(l[0]![1]), z), at(x(l[i]![0]), y(l[i]![1]), z), at(x(l[i + 1]![0]), y(l[i + 1]![1]), z), t[0]!, t[Math.min(i, t.length - 1)]!, t[Math.min(i + 1, t.length - 1)]!);
    };
    const tall = ph / pw;
    /** One stroke: pointed at both ends, darkest where the brush came down. */
    const blade = (u: number, v: number, turn: number, long: number, wide: number, a: THREE.Color, b = a): void => {
      const p = (s: number, e: number): XY => [u + Math.cos(turn) * s - Math.sin(turn) * e, v + (Math.sin(turn) * s + Math.cos(turn) * e) / tall];
      draw([p(0, 0), p(long * 0.4, -wide), p(long, 0), p(long * 0.4, wide)], a, a, b, a);
    };
    /** A line through points, `w0` wide at its start and `w1` at its end. */
    const line = (l: readonly XY[], w0: number, w1: number, t: THREE.Color): void => {
      for (let i = 1; i < l.length; i++) {
        const [p, q] = [l[i - 1]!, l[i]!];
        const [dx, dy] = [q[0] - p[0], (q[1] - p[1]) * tall];
        const d = Math.hypot(dx, dy) || 1;
        const [nx, ny] = [-dy / d, dx / d / tall];
        const [a, b] = [w0 + ((w1 - w0) * (i - 1)) / (l.length - 1), w0 + ((w1 - w0) * i) / (l.length - 1)];
        draw([[p[0] - nx * a, p[1] - ny * a], [q[0] - nx * b, q[1] - ny * b], [q[0] + nx * b, q[1] + ny * b], [p[0] + nx * a, p[1] + ny * a]], t);
      }
    };
    const round = (u: number, v: number, r: number, t: THREE.Color, m = 10, flat = 1): void => draw(Array.from({ length: m }, (_, i): XY => [u + Math.cos((i / m) * 6.283) * r, v + (Math.sin((i / m) * 6.283) * r * flat) / tall]), t);

    if (kind === 'bamboo') {
      for (const [u, lean, from, t, wide] of [[0.62, 0.07, 0, 0.42, 0.016], [0.36, -0.05, 0, 0.9, 0.024], [0.78, 0.02, 0, 0.25, 0.012]] as const)
        for (let j = 0; j < 7; j++) {
          const [a, b] = [from + j * 0.135, from + j * 0.135 + 0.127];
          line([[u + lean * a, a], [u + lean * b, Math.min(0.97, b)]], wide, wide * 0.94, ink(t * (j % 2 ? 0.86 : 1), 0x2c4636));
        }
      for (const [u, v, s, t] of [[0.33, 0.8, 1, 0.95], [0.31, 0.56, -1, 0.9], [0.68, 0.68, 1, 0.5], [0.34, 0.4, 1, 0.8], [0.66, 0.42, -1, 0.42]] as const)
        for (let j = 0; j < 5; j++) blade(u, v, (s > 0 ? -0.1 : Math.PI + 0.1) - s * (0.25 + j * 0.34) + s * 0.3, 0.2 + (j % 3) * 0.05, 0.019, ink(t, 0x20382a), ink(t * 0.5, 0x2c4636));
    } else if (kind === 'hills') {
      round(0.72, 0.84, 0.075, c(0xc0392c), 14);
      const ridge = (base: number, l: readonly number[], t: number): void => {
        for (let i = 1; i < l.length; i++) {
          const [a, b] = [(i - 1) / (l.length - 1), i / (l.length - 1)];
          const top = (q: number): THREE.Color => ink(t * (0.8 + 0.4 * q), 0x2a4048);
          draw([[a, base], [b, base], [b, l[i]!], [a, l[i - 1]!]], ink(0.02), ink(0.02), top(l[i]!), top(l[i - 1]!));
        }
      };
      ridge(0.5, [0.6, 0.72, 0.66, 0.78, 0.9, 0.76, 0.68, 0.7, 0.62], 0.28);
      ridge(0.32, [0.62, 0.68, 0.5, 0.46, 0.52, 0.48, 0.6, 0.7, 0.55], 0.52);
      ridge(0.16, [0.3, 0.42, 0.36, 0.26, 0.22, 0.2, 0.26, 0.24, 0.3], 0.85);
      // Two pines on the nearest, and a boat under it with nobody in a hurry.
      for (const [u, v] of [[0.14, 0.4], [0.24, 0.37]] as const) {
        line([[u, v], [u + 0.015, v + 0.1]], 0.007, 0.004, ink(0.9));
        for (let j = 0; j < 3; j++) blade(u - 0.055 + j * 0.012, v + 0.05 + j * 0.025, 0, 0.13 - j * 0.026, 0.016, ink(0.92, 0x1c3328));
      }
      draw([[0.55, 0.1], [0.6, 0.085], [0.72, 0.085], [0.78, 0.105]], ink(0.9));
      draw([[0.62, 0.1], [0.72, 0.1], [0.7, 0.125], [0.64, 0.125]], ink(0.7, 0x5a3a20));
      for (const v of [0.05, 0.065]) line([[0.42, v], [0.9, v + 0.002]], 0.002, 0.001, ink(0.35));
    } else if (kind === 'carp') {
      const fish = (u: number, v: number, turn: number, s: number, body: THREE.Color, patch: THREE.Color): void => {
        // Along a bent back: how far along, how wide.
        const spine = (t: number): XY => {
          const [px, py] = [Math.cos(turn) * (t - 0.4) - Math.sin(turn) * (t - 0.4) ** 2 * 0.7, Math.sin(turn) * (t - 0.4) + Math.cos(turn) * (t - 0.4) ** 2 * 0.7];
          return [u + px * s, v + (py * s) / tall];
        };
        const wide = [0.03, 0.095, 0.125, 0.105, 0.06, 0.025].map((q) => q * s);
        const edge = (i: number, e: number): XY => {
          const [p, q] = [spine(Math.max(0, i / 5 - 0.05)), spine(i / 5 + 0.05)];
          const [dx, dy] = [q[0] - p[0], (q[1] - p[1]) * tall];
          const d = Math.hypot(dx, dy);
          const m = spine(i / 5);
          return [m[0] - (dy / d) * wide[i]! * e, m[1] + ((dx / d) * wide[i]! * e) / tall];
        };
        // Fins under it, then the body, then its patches, then its tail.
        for (const e of [-1, 1]) for (const i of [1, 3]) blade(...edge(i, e), turn + e * 2.2, 0.13 * s * (i === 1 ? 1.2 : 0.8), 0.028 * s, ink(0.28), ink(0.1));
        for (let i = 0; i < 5; i++) draw([edge(i, -1), edge(i + 1, -1), edge(i + 1, 1), edge(i, 1)], body);
        for (const i of [0, 2, 3]) draw([edge(i, -0.85), edge(i + 1, -0.5), edge(i + 1, 0.7), edge(i, 0.6)], patch);
        const end = spine(1);
        const way = turn + 0.8;
        for (const e of [-1, 1]) blade(...end, way + e * 0.42, 0.24 * s, 0.045 * s, patch, ink(0.12, 0xc0392c));
        for (const e of [-1, 1]) round(...edge(1, e * 0.62), 0.008, ink(1), 5);
      };
      fish(0.52, 0.7, 2.4, 0.78, c(0xf6efe2), c(0xc8402c));
      fish(0.44, 0.33, -0.6, 0.82, ink(0.72), c(0xc89a3a));
      for (const [u, v, r] of [[0.75, 0.82, 0.1], [0.2, 0.2, 0.13]] as const) for (let j = 0; j < 2; j++) line(Array.from({ length: 8 }, (_, i): XY => [u + Math.cos(i * 0.6 + j) * (r + j * 0.05), v + (Math.sin(i * 0.6 + j) * (r + j * 0.05) * 0.5) / tall]), 0.003, 0.001, ink(0.35, 0x3a6a7a));
    } else if (kind === 'blossom') {
      const bough: readonly XY[] = [[0.02, 0.12], [0.2, 0.26], [0.3, 0.44], [0.5, 0.56], [0.58, 0.74], [0.8, 0.88]];
      line(bough, 0.04, 0.01, ink(0.92, 0x3a2a22));
      line([[0.3, 0.44], [0.24, 0.62], [0.32, 0.8]], 0.015, 0.004, ink(0.85, 0x3a2a22));
      line([[0.5, 0.56], [0.72, 0.54], [0.88, 0.62]], 0.014, 0.004, ink(0.85, 0x3a2a22));
      line([[0.2, 0.26], [0.46, 0.27], [0.6, 0.34]], 0.013, 0.004, ink(0.8, 0x3a2a22));
      for (const [i, [u, v]] of ([[0.24, 0.63], [0.31, 0.78], [0.47, 0.6], [0.6, 0.72], [0.79, 0.86], [0.7, 0.55], [0.87, 0.62], [0.45, 0.28], [0.6, 0.35], [0.33, 0.47], [0.13, 0.2]] as const).entries()) {
        const s = 0.034 + (i % 3) * 0.008;
        for (let j = 0; j < 5; j++) round(u + Math.cos(j * 1.257 + i) * s * 0.8, v + (Math.sin(j * 1.257 + i) * s * 0.8) / tall, s * 0.62, c([0xd8586a, 0xe88a96, 0xc8384c][(i + j) % 3]!), 6);
        round(u, v, s * 0.3, c(0xe8c050), 5);
      }
    } else {
      // The heron: a white back, a black crest, one leg.
      round(0.3, 0.8, 0.11, ink(0.1), 14);
      for (const [u, a, t] of [[0.16, 1.45, 0.6], [0.24, 1.62, 0.4], [0.84, 1.75, 0.7], [0.92, 1.5, 0.45], [0.76, 1.6, 0.35]] as const) blade(u, 0.1, a, 0.95, 0.016, ink(t, 0x33503a), ink(t * 0.5, 0x33503a));
      line([[0.52, 0.12], [0.53, 0.36]], 0.007, 0.007, ink(0.9));
      line([[0.53, 0.25], [0.46, 0.3], [0.49, 0.38]], 0.006, 0.006, ink(0.8));
      draw([[0.4, 0.4], [0.52, 0.34], [0.66, 0.38], [0.86, 0.3], [0.68, 0.48], [0.54, 0.52], [0.43, 0.5]], c(0xfcfaf2), c(0xd8dcd8), c(0xf4f4ee));
      for (let j = 0; j < 3; j++) blade(0.58 + j * 0.05, 0.42 - j * 0.02, -0.62, 0.32, 0.018, ink(0.75 - j * 0.12, 0x3a4a58));
      line([[0.46, 0.48], [0.36, 0.57], [0.44, 0.65], [0.38, 0.73]], 0.034, 0.02, c(0xf8f6ee));
      line([[0.475, 0.48], [0.385, 0.57], [0.465, 0.65], [0.4, 0.73]], 0.004, 0.003, ink(0.5));
      round(0.37, 0.745, 0.036, c(0xf8f6ee), 8, 0.8);
      blade(0.39, 0.755, 0.1, 0.18, 0.011, ink(0.95));
      blade(0.345, 0.745, 3.3, 0.2, 0.012, c(0xc8862a));
      round(0.355, 0.75, 0.007, ink(1), 5);
      for (const v of [0.08, 0.1, 0.12]) line([[0.3, v], [0.76, v + 0.003]], 0.003, 0.001, ink(0.4, 0x3a6a7a));
    }
    // The painter's seal.
    draw([[0.06, 0.05], [0.15, 0.05], [0.15, 0.1], [0.06, 0.1]], c(0xb8281e));
    f.put(k);
  });
}
