import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { packets } from './packets';

/** GFX-MAP, step 618: what stands on a souvenir shop's shelves. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
type Tone = (hex: number, t?: number) => THREE.Color;
const [RED, BLUE, CREAM, GOLD, INK] = [0xc02a22, 0x23408a, 0xf4f2ea, 0xd8a83a, 0x16161a];
const OUT = new THREE.Vector3(0, 0, 1);

/** As `turned`, but only the half that faces the shop: nobody has ever seen the back of a souvenir. */
function half(o: Faces, x: number, z: number, rings: readonly (readonly [r: number, y: number, c: THREE.Color])[], n: number): void {
  for (let j = 1; j < rings.length; j++) {
    const [[r0, y0, c0], [r1, y1, c1]] = [rings[j - 1]!, rings[j]!];
    for (let i = 0; i < n; i++) {
      const at = (v: number, r: number, y: number): number[] => [x + Math.cos((v / n) * Math.PI) * r, y, z + Math.sin((v / n) * Math.PI) * r];
      o.tri(at(i, r0, y0), at(i + 1, r0, y0), at(i, r1, y1), c0, c0, c1);
      if (r1 > 0) o.tri(at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1), c0, c1, c1);
    }
  }
}
/** A small picture, `s` high, at (x, y): a crown, a heart, a telephone, a teapot's cloud of steam. */
function mark(o: Faces, c: Tone, which: number, x: number, y: number, z: number, s: number, hex: number): void {
  const t = c(hex);
  const h = s / 2;
  if (which % 3 === 0) {
    o.quad(x - h, y - h, x + h, y - h * 0.4, z, t);
    for (const u of [-1, 0, 1]) o.tri([x + (u - 0.5) * h * 0.67, y - h * 0.4, z], [x + (u + 0.5) * h * 0.67, y - h * 0.4, z], [x + u * h * 0.9, y + h, z], t);
  } else if (which % 3 === 1) {
    o.tri([x - h, y + h * 0.3, z], [x, y - h, z], [x + h, y + h * 0.3, z], t);
    for (const u of [-1, 1]) o.quad(x + (u - 1) * h * 0.5, y + h * 0.3, x + (u + 1) * h * 0.5, y + h * 0.85, z, t, h * 0.25);
  } else {
    o.quad(x - h * 0.55, y - h, x + h * 0.55, y + h, z, t);
    o.quad(x - h * 0.4, y - h * 0.7, x + h * 0.4, y + h * 0.75, z + 0.001, c(0x9ad0e8));
  }
}

const mug = (o: Faces, c: Tone, x: number, y: number, z: number, n: number): void => {
  const [cup, on] = ([[CREAM, RED], [CREAM, BLUE], [BLUE, GOLD], [RED, CREAM]] as const)[n % 4]!;
  half(o, x, z, [[0.04, y, c(cup, 0.75)], [0.043, y + 0.095, c(cup)]], 4);
  o.turned(x, z, [[0.043, y + 0.095, c(cup, 0.9)], [0, y + 0.05, c(cup, 0.3)]], 8);
  for (const [u0, v0, u1, v1] of [[0.036, 0.02, 0.066, 0.032], [0.036, 0.066, 0.066, 0.078], [0.062, 0.026, 0.074, 0.072]] as const) o.quad(x + u0, y + v0, x + u1, y + v1, z + 0.002, c(cup, 0.85));
  mark(o, c, n, x - 0.002, y + 0.048, z + 0.045, 0.046, on);
};
const tin = (o: Faces, c: Tone, x: number, y: number, z: number, n: number): void => {
  const body = [BLUE, RED, 0x1f5a48][n % 3]!;
  half(o, x, z, [[0.076, y, c(body, 0.65)], [0.076, y + 0.09, c(body)]], 5);
  half(o, x, z, [[0.08, y + 0.09, c(GOLD, 0.8)], [0.08, y + 0.11, c(GOLD, 1.1)]], 5);
  o.turned(x, z, [[0.08, y + 0.11, c(body, 1.1)], [0, y + 0.112, c(body, 1.1)]], 10);
  o.quad(x - 0.036, y + 0.014, x + 0.036, y + 0.08, z + 0.079, c(CREAM));
  mark(o, c, n + 1, x, y + 0.047, z + 0.081, 0.042, body);
};
/** On its edge on a little easel, for the wall of somebody's aunt. */
const plate = (o: Faces, c: Tone, x: number, y: number, z: number, n: number): void => {
  const [rim, on] = ([[BLUE, GOLD], [RED, BLUE], [GOLD, RED]] as const)[n % 3]!;
  const R = 0.098;
  const at = (i: number, r: number): number[] => [x + Math.cos((i * Math.PI) / 5) * r, y + 0.012 + R + Math.sin((i * Math.PI) / 5) * r, z - 0.02 - (Math.sin((i * Math.PI) / 5) * r) * 0.25 - (r < 0.08 ? 0.006 : 0)];
  for (let i = 0; i < 10; i++) {
    for (const [r0, r1, t] of [[R, 0.074, c(rim)]] as const) {
      o.tri(at(i, r0), at(i + 1, r0), at(i + 1, r1), t);
      o.tri(at(i, r0), at(i + 1, r1), at(i, r1), t);
    }
    o.tri(at(i, 0.074), at(i + 1, 0.074), [x, y + 0.012 + R, z - 0.026], c(CREAM, 0.95));
  }
  mark(o, c, n, x, y + 0.012 + R, z - 0.004, 0.066, on);
  for (const s of [-1, 1]) o.quad(x + s * 0.04 - 0.005, y, x + s * 0.04 + 0.005, y + 0.03, z + 0.02, c(0x5a3a20));
};
/** A red bus with two rows of windows, going nowhere. */
const bus = (o: Faces, c: Tone, x: number, y: number, z: number, n: number): void => {
  const [w, h, f] = [0.082, 0.108, z + 0.032];
  const go = n % 2 ? 1 : -1;
  o.quad(x - w, y + 0.012, x + w, y + h, f, c(RED));
  o.tri([x - w, y + h, f], [x + w, y + h, f], [x + w, y + h, z - 0.03], c(CREAM, 1.05));
  o.tri([x - w, y + h, f], [x + w, y + h, z - 0.03], [x - w, y + h, z - 0.03], c(CREAM, 1.05));
  for (const s of [-1, 1]) {
    o.tri([x + s * w, y + 0.012, f], [x + s * w, y + 0.012, z - 0.03], [x + s * w, y + h, z - 0.03], c(RED, 0.6));
    o.tri([x + s * w, y + 0.012, f], [x + s * w, y + h, z - 0.03], [x + s * w, y + h, f], c(RED, 0.6));
  }
  o.quad(x - w * 0.93, y + 0.072, x + w * 0.93, y + 0.093, f + 0.001, c(0x24323c));
  o.quad(x - w * 0.93, y + 0.034, x + w * 0.93, y + 0.053, f + 0.001, c(0x24323c));
  o.quad(x - w, y + 0.059, x + w, y + 0.064, f + 0.001, c(CREAM));
  for (let i = 1; i < 4; i++) o.quad(x - w * 0.93 + i * w * 0.465 - 0.002, y + 0.034, x - w * 0.93 + i * w * 0.465 + 0.002, y + 0.093, f + 0.002, c(RED));
  o.quad(x + go * w * 0.78 - 0.01, y + 0.014, x + go * w * 0.78 + 0.01, y + 0.056, f + 0.003, c(INK, 1.6));
  for (const u of [-0.55, 0.5]) for (let i = 0; i < 4; i++) {
    const a = (v: number): number[] => [x + u * w + Math.cos((v * Math.PI) / 3) * 0.0145, y + 0.0145 + Math.sin((v * Math.PI) / 3) * 0.0145, f + 0.004];
    o.tri(a(0), a(i + 1), a(i + 2), c(INK));
  }
};
const globe = (o: Faces, c: Tone, x: number, y: number, z: number, n: number): void => {
  const foot = [INK, 0x5a2f1a, RED][n % 3]!;
  const snow = (t: number): THREE.Color => c(0xa8cce4, t);
  half(o, x, z, [[0.055, y, c(foot, 1)], [0.046, y + 0.038, c(foot, 2)]], 4);
  half(o, x, z, [[0.042, y + 0.038, c(CREAM)], [0.058, y + 0.07, snow(0.9)], [0.05, y + 0.115, snow(1.1)], [0, y + 0.142, c(0xf8fcff)]], 4);
  mark(o, c, n * 2, x, y + 0.083, z + 0.058, 0.044, [GOLD, RED, INK][n % 3]!);
  o.quad(x - 0.03, y + 0.05, x + 0.03, y + 0.062, z + 0.059, c(CREAM), 0.004);
};
/** A sentry: boots, tunic, face, bearskin. He is not to be spoken to. */
const sentry = (o: Faces, c: Tone, x: number, y: number, z: number): void => {
  half(o, x, z, [[0.03, y, c(INK)], [0.027, y + 0.07, c(INK, 2)], [0.034, y + 0.07, c(RED, 0.8)], [0.037, y + 0.135, c(RED, 1.1)], [0.02, y + 0.142, c(0xe0b088, 0.8)], [0.023, y + 0.168, c(0xe0b088, 1.05)], [0.034, y + 0.166, c(INK)], [0.037, y + 0.205, c(INK, 2.4)], [0, y + 0.235, c(INK, 3)]], 3);
  o.quad(x - 0.032, y + 0.086, x + 0.032, y + 0.095, z + 0.037, c(CREAM));
  for (const u of [0.108, 0.122]) o.quad(x - 0.004, y + u, x + 0.004, y + u + 0.007, z + 0.0385, c(GOLD));
};

const MAKE = [mug, tin, plate, bus, globe, sentry] as const;
/** How much of the shelf each takes (m). */
const WIDE = [0.165, 0.2, 0.225, 0.21, 0.155, 0.115, 0.165] as const;
/** And a box of something, with its name on (`PRESENTS`, step 561). */
const BOX = MAKE.length;
export const KEEPSAKES_ON_SHELF = MAKE.length + 1;

/** Along a shelf from x0 to x1, its board at y, its middle at z: two or three of a kind, then of another. */
export function keepsakes(k: Kit, shade: Shade, x0: number, x1: number, y: number, z: number, seed: number): void {
  const all: { which: number; x: number; n: number }[] = [];
  let x = x0;
  for (let g = 0, last = -1; ; g++) {
    let which = Math.floor(hash01(seed * 31 + g, 626) * KEEPSAKES_ON_SHELF);
    if (which === last) which = (which + 1) % KEEPSAKES_ON_SHELF;
    last = which;
    const w = WIDE[which]!;
    const some = 2 + Math.floor(hash01(seed * 31 + g, 627) * 2);
    const look = Math.floor(hash01(seed * 31 + g, 628) * 12);
    let i = 0;
    for (; i < some && x + w <= x1; i++, x += w) all.push({ which, x: x + w / 2, n: look + i });
    if (i < some) break;
  }
  // What is left over is shared out between them.
  const spare = all.length > 1 ? (x1 - x) / all.length : 0;
  all.forEach((a, i) => (a.x += spare * (i + 0.5)));
  k.fine(() => {
    const o = new Faces();
    for (const a of all) {
      if (a.which === BOX) continue;
      const by = shade(new THREE.Vector3(a.x, y, z), OUT);
      MAKE[a.which]!(o, (hex, t = 1) => col(hex, t * by), a.x, y, z, a.n);
    }
    if (all.some((a) => a.which !== BOX)) o.put(k);
    for (const a of all) if (a.which === BOX) packets(k, shade, a.n - (a.n % 3), a.x - 0.07, y, z, 0.14, 0.2, 0.1, 1, 0.14, 'present');
  });
  k.afar(() => {
    for (const a of all) k.box('shop', a.x, y, z, WIDE[a.which]! * 0.72, [0.09, 0.11, 0.19, 0.105, 0.13, 0.21, 0.2][a.which]!, 0.05, [CREAM, BLUE, CREAM, RED, 0xa8cce4, RED, BLUE][a.which]!, 0, shade);
  });
}

/** One of them by itself, `q` times as large, for the window. */
export function keepsake(k: Kit, shade: Shade, which: 'mug' | 'globe', x: number, y: number, z: number, n: number, q: number): void {
  const by = shade(new THREE.Vector3(x, y, z), OUT);
  const o = new Faces();
  (which === 'mug' ? mug : globe)(o, (hex, t = 1) => col(hex, t * by), 0, 0, 0, n);
  k.at(new THREE.Matrix4().makeTranslation(x, y, z).scale(new THREE.Vector3(q, q, q)), () => o.put(k));
}

/** Step 630: a bear on sentry duty, sitting down: 0.33 m high times q. He has been told not to smile either. */
export function bear(k: Kit, shade: Shade, x: number, y: number, z: number, q: number): void {
  const by = shade(new THREE.Vector3(x, y, z), OUT);
  const c: Tone = (hex, t = 1) => col(hex, t * by);
  const [FUR, PALE] = [0xb07a44, 0xe0c090];
  const o = new Faces();
  /** A round thing about (u, v, w). */
  const lump = (u: number, v: number, w: number, r: number, hex: number, n: number, tall = 1): void =>
    half(o, u, w, ([[0, -1, 0.5], [0.8, -0.6, 0.7], [1, 0, 0.95], [0.8, 0.6, 1.1], [0, 1, 1.15]] as const).map(([a, b, t]) => [a * r, v + b * r * tall, c(hex, t)] as const), n);
  // Tunic, belt, collar.
  half(o, 0, 0, [[0.05, 0, c(RED, 0.5)], [0.072, 0.03, c(RED, 0.8)], [0.076, 0.055, c(RED, 0.95)], [0.066, 0.11, c(RED, 1.1)], [0.036, 0.148, c(RED, 0.9)]], 6);
  half(o, 0, 0, [[0.0775, 0.046, c(CREAM, 0.9)], [0.0775, 0.064, c(CREAM)]], 6);
  o.quad(-0.012, 0.044, 0.012, 0.066, 0.0785, c(GOLD));
  for (const v of [0.084, 0.106, 0.126]) o.quad(-0.0045, v - 0.0045, 0.0045, v + 0.0045, 0.074 - (v - 0.084) * 0.42, c(GOLD));
  for (const a of [-1, 1]) {
    lump(a * 0.078, 0.095, 0.018, 0.026, RED, 3, 1.7);
    lump(a * 0.085, 0.052, 0.034, 0.017, FUR, 3);
    lump(a * 0.04, 0.026, 0.062, 0.027, INK, 4, 0.95);
    // The sole of a boot.
    o.quad(a * 0.04 - 0.013, 0.012, a * 0.04 + 0.013, 0.04, 0.0905, c(0x4a3428), 0.004);
    lump(a * 0.052, 0.222, 0, 0.02, FUR, 3);
    o.quad(a * 0.054 - 0.008, 0.214, a * 0.054 + 0.008, 0.232, 0.021, c(PALE, 0.8), 0.003);
  }
  lump(0, 0.19, 0, 0.06, FUR, 6);
  lump(0, 0.177, 0.045, 0.026, PALE, 5, 0.8);
  // Eyes, nose, and the line under it.
  for (const a of [-1, 1]) o.quad(a * 0.021 - 0.0055, 0.198, a * 0.021 + 0.0055, 0.211, 0.0595, c(INK, 0.6), 0.0015);
  o.quad(-0.009, 0.182, 0.009, 0.193, 0.0725, c(INK, 0.6), -0.002);
  o.quad(-0.0015, 0.17, 0.0015, 0.182, 0.0725, c(INK, 0.6));
  o.quad(-0.01, 0.168, 0.01, 0.171, 0.0725, c(INK, 0.6));
  half(o, 0, 0, [[0.056, 0.214, c(INK, 1.3)], [0.064, 0.236, c(INK, 1.8)], [0.063, 0.29, c(INK, 2.4)], [0.04, 0.325, c(INK, 3)], [0, 0.332, c(INK, 3)]], 6);
  // The chain of it, under his chin.
  for (const a of [-1, 1]) o.tri([a * 0.05, 0.218, 0.042], [a * 0.055, 0.212, 0.042], [a * 0.012, 0.15, 0.071], c(GOLD));
  k.at(new THREE.Matrix4().makeTranslation(x, y, z).scale(new THREE.Vector3(q, q, q)), () => o.put(k));
}

/** Bunting round the front of the counter, `w` wide about x, from `y0` to `y1`, before z; and a crown in the middle of it. */
export function giftCounter(k: Kit, shade: Shade, x: number, w: number, y0: number, y1: number, z: number): void {
  const by = shade(new THREE.Vector3(x, (y0 + y1) / 2, z), OUT);
  const c: Tone = (hex, t = 1) => col(hex, t * by);
  const o = new Faces();
  const n = Math.max(5, Math.round(w / 0.17));
  const each = w / n;
  o.quad(x - w / 2, y0, x + w / 2, y0 + 0.08, z + 0.002, c(INK, 1.5));
  for (let i = 0; i < n; i++) {
    const at = x - w / 2 + (i + 0.5) * each;
    // (It hangs a little lower between its nails.)
    const top = y1 - 0.05 - 0.035 * Math.abs(Math.sin(((i + 0.5) / n) * Math.PI * 2));
    const hex = [BLUE, CREAM, GOLD][i % 3]!;
    o.tri([at - each * 0.46, top, z + 0.004], [at, top - 0.17, z + 0.004], [at + each * 0.46, top, z + 0.004], c(hex, 0.95));
    o.quad(at - each / 2, top, at + each / 2, top + 0.012, z + 0.005, c(CREAM, 0.8));
  }
  mark(o, c, 0, x, y0 + (y1 - y0) * 0.4, z + 0.004, Math.min(0.26, w * 0.3), GOLD);
  o.put(k);
}
