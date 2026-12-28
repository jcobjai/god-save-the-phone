import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { steelAt } from './dumplingBar';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import type { Room } from './taproom';
import { STEEL } from './trades';

/**
 * GFX-MAP, step 693: what a pearl tea shop makes it with. Its jars were drums of one colour, its urns and its sealer white and
 * grey boxes with a black square on, its cups two drums with a stick. One sees the pearls in the jars and at the bottom of
 * the cups, tea and milk not yet stirred; the urns shine, with a glass up the side that says how full they are; the sealer
 * has a cup in it and its roll of film on top.
 */
type P = number[];
type Shade = Room['shade'];
const [GILT, WHITE, ROSE, INK] = [0xd8b060, 0xfaf6f4, 0xc82a6a, 0x24262a] as const;
export const PEARLS = [0x2a1810, 0xfaf2ea, 0xd8a83a, 0xc23a5e, 0x4a7a4a, 0x6a3a8a, 0xe88a3a] as const;
const OUT = new THREE.Vector3(0, 0, 1);

/** The half of a turned thing that is to the street: rings of radius, height and colour; `n` faces round it. */
function half(o: Faces, x: number, z: number, n: number, rings: readonly (readonly [r: number, y: number, c: THREE.Color, shine?: number])[]): void {
  const [from, to] = [-0.3, Math.PI + 0.3];
  const at = (i: number, r: number, y: number): P => [x + Math.cos(from + ((to - from) * i) / n) * r, y, z + Math.sin(from + ((to - from) * i) / n) * r];
  const lit = (i: number, c: THREE.Color, shine = 0): THREE.Color => {
    const a = from + ((to - from) * i) / n;
    return c.clone().multiplyScalar(shine ? steelAt(a) * shine : 0.72 + 0.3 * Math.max(0, Math.cos(a - 1.95)) + 0.06 * Math.sin(a));
  };
  for (let j = 1; j < rings.length; j++) {
    const [[r0, y0, c0, s0], [r1, y1, c1, s1]] = [rings[j - 1]!, rings[j]!];
    if (r0 === r1 && y0 === y1) continue;
    for (let i = 0; i < n; i++) {
      if (r0 > 0) o.tri(at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), lit(i, c0, s0), lit(i + 1, c0, s0), lit(i + 1, c1, s1));
      if (r1 > 0) o.tri(at(i, r0, y0), at(i + 1, r1, y1), at(i, r1, y1), lit(i, c0, s0), lit(i + 1, c1, s1), lit(i, c1, s1));
    }
  }
}
/** A pearl seen through glass: a lozenge with its light at the top. */
function seen(o: Faces, x: number, y: number, z: number, r: number, c: THREE.Color): void {
  const hi = c.clone().lerp(new THREE.Color(0xffffff), 0.45);
  o.tri([x - r, y, z], [x, y - r, z], [x + r, y, z], c);
  o.tri([x - r, y, z], [x + r, y, z], [x, y + r, z], c, c, hi);
}

/** A flat of steel with an edge to the street, its top at y. */
function tray(o: Faces, x0: number, x1: number, y: number, z0: number, z1: number, edge: THREE.Color, top: THREE.Color): void {
  o.quad(x0, y - 0.014, x1, y, z1, edge);
  o.tri([x0, y, z1], [x1, y, z1], [x1, y, z0], top, top, edge);
  o.tri([x0, y, z1], [x1, y, z0], [x0, y, z0], top, edge, edge);
}

/** A cup of it, from height y. `tea`: what it is of. `n`: which. */
export function teaCup(o: Faces, by: number, x: number, y: number, z: number, tea: number, n: number): void {
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  const milk = c(tea).lerp(c(0xfff6ea), 0.62);
  const dark = c(tea, 0.62);
  half(o, x, z, 6, [[0.043, y, dark], [0.052, y + 0.085, c(tea)], [0.058, y + 0.14, milk], [0.061, y + 0.168, c(0xfff8f0)], [0.066, y + 0.17, c(WHITE)], [0.052, y + 0.2, c(0xf0e4ea)], [0, y + 0.22, c(WHITE, 1.1)]]);
  // The pearls, two deep along its foot; milk that has begun to go down.
  for (let i = 0; i < 6; i++) {
    const a = 0.55 + (i / 5) * 2.05 + 0.16 * hash01(n * 7 + i, 693);
    const up = i % 2 ? 0.031 : 0.013;
    seen(o, x + Math.cos(a) * 0.05, y + up, z + Math.sin(a) * 0.05, 0.0105, c(0x24130c));
  }
  const s = 1.1 + 0.8 * hash01(n, 694);
  o.tri([x + Math.cos(s) * 0.0585, y + 0.14, z + Math.sin(s) * 0.0585], [x + Math.cos(s + 0.5) * 0.0585, y + 0.14, z + Math.sin(s + 0.5) * 0.0585], [x + Math.cos(s + 0.3) * 0.053, y + 0.075, z + Math.sin(s + 0.3) * 0.053], milk);
  const lean = (hash01(n, 695) - 0.5) * 0.08;
  o.stick([x, y + 0.2, z], [x + lean, y + 0.31, z + 0.006], 0.014, c([ROSE, 0x6a3a8a, 0x3a9a8a][n % 3]!, 1.05));
}

/** A glass jar of pearls, from height y, as wide as `R` each way. */
function jar(o: Faces, by: number, x: number, y: number, z: number, R: number, hex: number, n: number): void {
  const c = (h: number, t = 1): THREE.Color => col(h, t * by);
  const full = 0.12 + 0.07 * hash01(n, 696);
  const inside = c(hex, 0.7);
  const glass = c(0xf6e4ea, 0.95);
  half(o, x, z, 5, [[R * 0.97, y, inside], [R, y + full, c(hex, 0.95)], [R, y + full + 0.001, glass], [R * 0.97, y + 0.24, c(0xffffff, 1.05)]]);
  half(o, x, z, 5, [[R * 0.92, y + 0.24, c(GILT, 0.7)], [R * 0.92, y + 0.262, c(GILT, 1.25)], [0, y + 0.275, c(GILT, 0.9)]]);
  o.quad(x - 0.018, y + 0.268, x + 0.018, y + 0.298, z + 0.01, c(GILT, 1.25), 0.006);
  // Pearl on pearl, as they settled.
  for (let j = 0, v = y + 0.03; v < y + full - 0.006; j++, v += 0.034) for (let i = 0; i < 4; i++) {
    const a = 0.75 + ((i + (j % 2) * 0.5) / 4) * 1.95;
    seen(o, x + Math.cos(a) * (R + 0.002), v + 0.006 * hash01(n * 5 + i, j), z + Math.sin(a) * (R + 0.002), 0.0165, c(hex, 1.25).lerp(c(0xffffff), 0.08));
  }
}

/** A shelf of them; `xs`: where. */
export function jars(k: Kit, shade: Shade, xs: readonly number[], y: number, z: number, first: number): void {
  if (!xs.length) return;
  const by = shade(new THREE.Vector3(xs[0]!, y + 0.1, z), OUT);
  const hex = (i: number): number => PEARLS[(i * 3 + first) % PEARLS.length]!;
  k.fine(() => {
    const o = new Faces();
    for (const [i, x] of xs.entries()) jar(o, by, x, y, z, 0.088, hex(i), i + first * 31);
    o.put(k);
  });
  k.afar(() => {
    for (const [i, x] of xs.entries()) k.tube('shop', x, y, z, 0.085, 0.085, 0.24, hex(i), 6, false);
  });
}

/** An urn of tea: polished, a tap, a glass up its side. */
export function urn(k: Kit, shade: Shade, x: number, y: number, z: number, tea: number): void {
  const by = shade(new THREE.Vector3(x, y + 0.2, z), OUT);
  const c = (h: number, t = 1): THREE.Color => col(h, t * by);
  k.fine(() => {
    const o = new Faces();
    const S = 1.12 * by;
    const steel = (t: number): readonly [THREE.Color, number] => [col(STEEL, 1), S * t];
    const ring = (r: number, h: number, t: number): readonly [number, number, THREE.Color, number] => [r, y + h, ...steel(t)];
    half(o, x, z, 12, [ring(0.1, 0, 0.5), ring(0.1, 0.03, 0.6), ring(0.13, 0.035, 0.7), ring(0.13, 0.36, 1), ring(0.138, 0.365, 1.2), ring(0.138, 0.38, 1.2), ring(0.09, 0.42, 1), ring(0.05, 0.435, 0.8)]);
    half(o, x, z, 8, [[0.018, y + 0.43, c(INK)], [0.026, y + 0.455, c(INK, 1.6)], [0, y + 0.468, c(INK, 2.2)]]);
    // The glass up its side, the tea in it; the tap, and its black handle; a drip tray.
    const f = z + 0.1325;
    o.quad(x + 0.045, y + 0.12, x + 0.063, y + 0.33, f, c(0xf4f8fa, 1.05));
    o.quad(x + 0.048, y + 0.125, x + 0.06, y + 0.125 + 0.16, f + 0.001, c(tea));
    for (const v of [0.112, 0.325]) o.quad(x + 0.041, y + v, x + 0.067, y + v + 0.014, f + 0.002, c(STEEL, 0.6));
    o.quad(x - 0.075, y + 0.2, x + 0.02, y + 0.28, f - 0.001, c(ROSE));
    o.quad(x - 0.055, y + 0.232, x, y + 0.24, f, c(WHITE));
    o.stick([x - 0.01, y + 0.085, z + 0.12], [x - 0.01, y + 0.08, z + 0.19], 0.022, c(STEEL, 1.1));
    o.stick([x - 0.03, y + 0.11, z + 0.17], [x + 0.01, y + 0.11, z + 0.1701], 0.014, c(INK, 1.4));
    o.quad(x - 0.022, y + 0.052, x + 0.002, y + 0.085, z + 0.191, c(STEEL, 0.75));
    tray(o, x - 0.07, x + 0.05, y + 0.016, z + 0.125, z + 0.215, c(STEEL, 0.5), c(STEEL, 0.9));
    o.put(k);
  });
  k.afar(() => {
    k.tube('shop', x, y, z, 0.13, 0.13, 0.4, STEEL, 8);
  });
}

/** What puts the lid on: a cup in its mouth, a roll of film over it, and how many it has done. */
export function sealer(k: Kit, shade: Shade, x: number, y: number, z: number, tea: number, n: number): void {
  const [w, h, d] = [0.25, 0.44, 0.3];
  k.box('shop', x, y, z, w, 0.06, d, 0xf2eef0, 0, shade);
  k.box('shop', x, y + 0.06, z - 0.09, w, h - 0.2, 0.12, 0xe6dfe3, 0, shade);
  k.box('shop', x, y + h - 0.15, z, w, 0.15, d, 0xfaf6f6, 0, shade);
  k.fine(() => {
    const by = shade(new THREE.Vector3(x, y + 0.2, z + d / 2), OUT);
    const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
    const o = new Faces();
    const f = z + d / 2 + 0.001;
    // The mouth is dark at the back; the bed of it steel.
    o.quad(x - w / 2 + 0.012, y + 0.06, x + w / 2 - 0.012, y + h - 0.15, z - 0.029, c(0x8a7a84, 0.8));
    tray(o, x - 0.09, x + 0.09, y + 0.066, z - 0.03, z + 0.14, c(STEEL, 0.7), c(STEEL, 1.15));
    teaCup(o, by, x, y + 0.067, z + 0.06, tea, n);
    // Its brow: a rose band, what it has counted, two buttons.
    o.quad(x - w / 2, y + h - 0.15, x + w / 2, y + h - 0.135, f, c(ROSE));
    o.quad(x - 0.1, y + h - 0.105, x + 0.02, y + h - 0.045, f, c(INK, 0.7));
    for (let i = 0; i < 3; i++) for (const v of [0, 0.02]) o.quad(x - 0.085 + i * 0.033, y + h - 0.095 + v, x - 0.066 + i * 0.033, y + h - 0.08 + v, f + 0.001, col(hash01(n * 3 + i, 697) < 0.75 || v ? 0xff5a4a : 0x4a1814));
    for (const [u, hex] of [[0.05, 0x3aa86a], [0.085, 0xd8322a]] as const) seen(o, x + u, y + h - 0.075, f + 0.001, 0.014, c(hex));
    // The film, on its roll across the top.
    const [ry, rz, R] = [y + h + 0.045, z - 0.03, 0.05];
    for (let i = 0; i < 8; i++) {
      const [a, b] = [-0.4 + (i / 8) * 3.6, -0.4 + ((i + 1) / 8) * 3.6];
      const p = (t: number, u: number): P => [x + u, ry + Math.sin(t) * R, rz + Math.cos(t) * R];
      const t = (q: number): THREE.Color => c(0xf0a8c4, 0.62 + 0.5 * Math.max(0, Math.sin(q + 0.4)));
      o.tri(p(a, -0.09), p(a, 0.09), p(b, 0.09), t(a), t(a), t(b));
      o.tri(p(a, -0.09), p(b, 0.09), p(b, -0.09), t(a), t(b), t(b));
    }
    for (const s of [-1, 1]) o.stick([x + s * 0.1, y + h, rz + 0.02], [x + s * 0.1 + 0.001, y + h, rz - 0.02], 0.055, c(0xe6dfe3));
    o.put(k);
  });
}
