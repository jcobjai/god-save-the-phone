import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { dome, pastry } from './pastries';

/**
 * GFX-MAP, step 708: what lies on a baker's counter, by the kind of baker: a loaf half cut on its board with the knife, long
 * ones on end in a basket and paper bags; or a cake under a glass dome, and boxes tied with ribbon that somebody will call for.
 */
type P3 = readonly [number, number, number];
const [CRUST, CRUMB, KRAFT, BOARD, WICKER, STEEL] = [0xb5742f, 0xf2dcae, 0xc69a62, 0x9a6a3c, 0xa8804a, 0xcfd4d8];
const RIBBON = [0xc9222f, 0x2f6a5a, 0xd6a030, 0x2c4a86] as const;
/** How far along the counter from its middle, in halves of its length, each of the three stands. */
export const ALONG = [-0.72, -0.3, 0.36] as const;

/** A box that may be turned: its top and the sides towards +z and ±x. */
function block(o: Faces, x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, c: number, side = 0.72): void {
  const [cs, sn] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (u: number, v: number, q: number): P3 => [x + u * w * cs + q * d * sn, y + v * h, z - u * w * sn + q * d * cs];
  const face = (a: P3, b: P3, e: P3, f: P3, t: number): void => {
    o.tri(a, b, e, col(c, t * 0.88), col(c, t * 0.88), col(c, t));
    o.tri(a, e, f, col(c, t * 0.88), col(c, t), col(c, t));
  };
  face(at(-0.5, 1, 0.5), at(0.5, 1, 0.5), at(0.5, 1, -0.5), at(-0.5, 1, -0.5), 1.08);
  face(at(-0.5, 0, 0.5), at(0.5, 0, 0.5), at(0.5, 1, 0.5), at(-0.5, 1, 0.5), 0.94);
  for (const e of [-0.5, 0.5]) face(at(e, 0, -0.5), at(e, 0, 0.5), at(e, 1, 0.5), at(e, 1, -0.5), side);
}

/** Boxes one on another, each with a ribbon round it and the topmost with a bow. */
export function tied(k: Kit, x: number, y: number, z: number, n: number): void {
  const card = [0xf6e2e4, 0xf4f0e6, 0xdcebe4][n % 3]!;
  const c = RIBBON[n % RIBBON.length]!;
  k.fine(() => {
    const o = new Faces();
    let h = y;
    for (const [i, w] of [0.27, 0.27, 0.2].entries()) {
      const [yaw, up] = [(((n + i * 3) % 5) - 2) * 0.06, i === 2 ? 0.085 : 0.1];
      block(o, x, h, z, w, up, w, yaw, card);
      block(o, x, h - 0.0005, z, 0.022, up + 0.002, w + 0.004, yaw, c);
      block(o, x, h - 0.0005, z, w + 0.004, up + 0.002, 0.022, yaw, c);
      h += up;
    }
    for (const e of [-1, 1]) {
      o.tri([x, h + 0.002, z], [x + e * 0.06, h + 0.036, z - 0.018], [x + e * 0.062, h + 0.01, z + 0.02], col(c, 0.8), col(c, 1.3), col(c, 1.05));
      o.tri([x, h + 0.003, z], [x + e * 0.03, h + 0.003, z + 0.07], [x + e * 0.05, h + 0.003, z + 0.055], col(c, 0.85), col(c, 1.1), col(c, 1.1));
    }
    o.put(k);
  });
  k.afar(() => k.box('shop', x, y, z, 0.26, 0.28, 0.26, card));
}

/** Something under a dome of glass, on a foot. */
export function cloche(k: Kit, x: number, y: number, z: number, n: number): void {
  const cake = [0x5a3018, 0xf4e6cc, 0xe98aa8][n % 3]!;
  const ice = n % 3 === 1 ? 0x7a4420 : 0xfff6ea;
  k.fine(() => {
    const o = new Faces();
    const c = (hex: number, by = 1): THREE.Color => col(hex, by);
    o.turned(x, z, [[0.075, y, c(BOARD, 0.6)], [0.03, y + 0.02, c(BOARD, 0.8)], [0.035, y + 0.06, c(BOARD, 0.9)], [0.17, y + 0.075, c(BOARD, 1.0)], [0.17, y + 0.088, c(BOARD, 1.3)], [0, y + 0.0885, c(BOARD, 1.1)]], 12);
    if (n % 4 === 3) for (let i = 0; i < 4; i++) pastry(o, 'bun', x + (i ? Math.cos(i * 2.094 + 0.5) * 0.058 : 0), y + (i ? 0.089 : 0.148), z + (i ? Math.sin(i * 2.094 + 0.5) * 0.058 : 0), i ? 0 : 1);
    else {
      // Layers, icing that has run a little, a slice gone.
      const [b, R] = [y + 0.089, 0.118];
      o.turned(x, z, [[R, b, c(cake, 0.75)], [R, b + 0.034, c(cake, 0.95)], [R + 0.001, b + 0.035, c(ice, 0.8)], [R + 0.001, b + 0.045, c(ice, 0.9)], [R, b + 0.046, c(cake, 0.8)], [R, b + 0.08, c(cake, 1)], [R + 0.004, b + 0.081, c(ice, 0.85)], [R - 0.008, b + 0.106, c(ice, 1.1)], [0, b + 0.108, c(ice, 1)]], 12);
      for (let i = 0; i < 7; i++) dome(o, x + Math.cos(i * 0.898) * 0.085, b + 0.105, z + Math.sin(i * 0.898) * 0.085, 0.014, 0.024, 0x9a1420, 0xf0505a, 4);
    }
    o.turned(x, z, [[0.017, y + 0.352, c(0xd6b060, 0.8)], [0.02, y + 0.366, c(0xd6b060, 1.2)], [0, y + 0.378, c(0xd6b060, 1.5)]], 8);
    o.put(k);
    k.add('glassware', new THREE.CylinderGeometry(0.15, 0.15, 0.17, 12, 1, true).translate(x, y + 0.174, z), 0xffffff);
    k.add('glassware', new THREE.SphereGeometry(0.15, 12, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1).translate(x, y + 0.259, z), 0xffffff);
  });
  k.afar(() => {
    k.tube('shop', x, y + 0.075, z, 0.17, 0.17, 0.014, BOARD, 8);
    k.tube('shop', x, y + 0.089, z, 0.115, 0.115, 0.1, cake, 8);
  });
}

/** A loaf on its board, a third of it in slices, and what cut it. */
export function cutLoaf(k: Kit, x: number, y: number, z: number, n: number): void {
  k.fine(() => {
    const o = new Faces();
    block(o, x, y, z, 0.5, 0.022, 0.26, 0, BOARD);
    const b = y + 0.022;
    /** Its outline seen from the end: from the board up one side, over the top and down the other. */
    const ring: readonly (readonly [number, number])[] = [[-0.052, 0], [-0.058, 0.055], [-0.068, 0.075], [-0.045, 0.11], [0, 0.122], [0.045, 0.11], [0.068, 0.075], [0.058, 0.055], [0.052, 0]];
    /** From x0 to x1, its end at x1 cut, leaning by `lean`. */
    const piece = (x0: number, x1: number, lean: number): void => {
      const at = (px: number, [v, h]: readonly [number, number], s = 1): P3 => [px + h * lean, b + h * s, z - 0.01 + v * s];
      for (let i = 1; i < ring.length; i++) {
        const t = 0.7 + 0.5 * Math.sin(((i - 0.5) / (ring.length - 1)) * Math.PI);
        o.tri(at(x0, ring[i - 1]!), at(x1, ring[i - 1]!), at(x1, ring[i]!), col(CRUST, t));
        o.tri(at(x0, ring[i - 1]!), at(x1, ring[i]!), at(x0, ring[i]!), col(CRUST, t));
        o.tri(at(x1, ring[i - 1]!), at(x1, [0, 0.055]), at(x1, ring[i]!), col(CRUST, 1.1));
        o.tri([x1 + 0.0008 + ring[i - 1]![1] * lean, b + 0.006 + ring[i - 1]![1] * 0.9, z - 0.01 + ring[i - 1]![0] * 0.88], [x1 + 0.0008 + 0.055 * lean, b + 0.055, z - 0.01], [x1 + 0.0008 + ring[i]![1] * lean, b + 0.006 + ring[i]![1] * 0.9, z - 0.01 + ring[i]![0] * 0.88], col(CRUMB, 0.92), col(CRUMB, 1.05), col(CRUMB, 0.92));
      }
    };
    piece(x - 0.2, x - 0.01, 0);
    for (const [i, a] of [0.03, 0.058, 0.09].entries()) piece(x + a, x + a + 0.014, 0.25 + i * 0.22 + (n % 3) * 0.05);
    // The knife, laid in front.
    const [ky, kz] = [b + 0.004, z + 0.095];
    o.tri([x - 0.12, ky, kz - 0.012], [x - 0.12, ky, kz + 0.014], [x + 0.1, ky, kz + 0.014], col(STEEL), col(STEEL, 0.8), col(STEEL, 0.8));
    o.tri([x - 0.12, ky, kz - 0.012], [x + 0.1, ky, kz + 0.014], [x + 0.1, ky, kz - 0.012], col(STEEL), col(STEEL, 0.8), col(STEEL, 1.1));
    block(o, x + 0.15, b, kz, 0.1, 0.018, 0.024, 0, 0x2a1c14);
    o.put(k);
  });
  k.afar(() => {
    k.box('shop', x, y, z, 0.5, 0.022, 0.26, BOARD);
    k.box('shop', x - 0.06, y + 0.022, z, 0.28, 0.11, 0.12, CRUST);
  });
}

/** Long loaves on end in a basket. */
export function onEnd(k: Kit, x: number, y: number, z: number, n: number): void {
  k.fine(() => {
    const o = new Faces();
    // Woven: every other patch paler.
    const N = 12;
    const at = (i: number, j: number): P3 => { const r = 0.12 + j * 0.0085; return [x + Math.cos((i / N) * Math.PI) * r, y + j * 0.055, z + Math.sin((i / N) * Math.PI) * r]; };
    for (let j = 0; j < 4; j++) for (let i = 0; i < N; i++) {
      const t = (i + j) % 2 ? 1.12 : 0.72;
      o.tri(at(i, j), at(i + 1, j), at(i + 1, j + 1), col(WICKER, t));
      o.tri(at(i, j), at(i + 1, j + 1), at(i, j + 1), col(WICKER, t * 0.94));
    }
    o.turned(x, z, [[0.157, y + 0.215, col(WICKER, 0.8)], [0.16, y + 0.232, col(WICKER, 1.25)], [0.145, y + 0.234, col(WICKER, 0.6)], [0.1, y + 0.15, col(0x3a2612)]], 12);
    o.put(k);
    for (let i = 0; i < 8; i++) {
      const [a, r] = [i * 2.4 + n, 0.03 + (i % 3) * 0.032];
      const lean = 0.05 + r * 1.3;
      const g = new THREE.CylinderGeometry(0.018, 0.03, 0.5, 6).toNonIndexed();
      // Slashed slantwise: a paler band, twice.
      k.add('shop', g.translate(0, 0.27, 0).rotateZ(-lean).rotateY(-a).translate(x + Math.cos(a) * r, y + 0.03 + (i % 3) * 0.02, z + Math.sin(a) * r), [CRUST, 0xc98a42, 0xa8682c][(i + n) % 3]!, (p, q) => (0.72 + 0.3 * Math.max(0, q.z) + 0.12 * q.y) * (p.y > y + 0.38 ? 1.22 : 1));
    }
  });
  k.afar(() => {
    k.tube('shop', x, y, z, 0.155, 0.12, 0.22, WICKER, 8);
    k.tube('shop', x, y + 0.22, z, 0.12, 0.09, 0.28, CRUST, 6);
  });
}

/** Paper bags: a pile, and one stood open. */
export function bags(k: Kit, x: number, y: number, z: number, n: number): void {
  k.fine(() => {
    const o = new Faces();
    for (let i = 0; i < 4; i++) block(o, x - 0.1, y + i * 0.013, z, 0.19, 0.013, 0.26, (((n + i * 2) % 5) - 2) * 0.035, KRAFT, i % 2 ? 0.62 : 0.8);
    const [a, b, d, h] = [x + 0.05, x + 0.21, 0.05, 0.27];
    const teeth = 8;
    for (const [q, t] of [[z - d, 0.62], [z + d, 1]] as const) {
      o.quad(a, y, b, y + h, q, col(KRAFT, t));
      for (let i = 0; i < teeth; i++) o.tri([a + ((b - a) * i) / teeth, y + h, q], [a + ((b - a) * (i + 1)) / teeth, y + h, q], [a + ((b - a) * (i + 0.5)) / teeth, y + h + 0.012, q], col(KRAFT, t * 1.05));
    }
    for (const [px, s] of [[a, 1], [b, -1]] as const) for (const [z0, z1, t] of [[z + d, z, 0.8], [z, z - d, 0.68]] as const) {
      const m = (v: number): number => (v === z ? px + s * 0.018 : px);
      o.tri([m(z0), y, z0], [m(z1), y, z1], [m(z1), y + h, z1], col(KRAFT, t));
      o.tri([m(z0), y, z0], [m(z1), y + h, z1], [m(z0), y + h, z0], col(KRAFT, t));
    }
    // An ear of wheat on its front.
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) o.tri([(a + b) / 2, y + 0.1 + i * 0.024, z + d + 0.001], [(a + b) / 2 + s * 0.022, y + 0.118 + i * 0.024, z + d + 0.001], [(a + b) / 2 + s * 0.006, y + 0.13 + i * 0.024, z + d + 0.001], col(0x6a3f1c));
    o.put(k);
  });
  k.afar(() => k.box('shop', x + 0.13, y, z, 0.16, 0.27, 0.1, KRAFT));
}

/** What the baker of this kind has on a counter `cw` long, its middle at (m, z), its top at y. */
export function onCounter(k: Kit, kind: 'bread' | 'pastry' | 'cake', m: number, cw: number, y: number, z: number, look: number): void {
  const at = (i: number): number => m + (ALONG[i]! * cw) / 2;
  if (cw < 2.1) return;
  if (kind === 'bread') {
    onEnd(k, at(0), y, z - 0.04, look % 7);
    if (cw > 2.6) cutLoaf(k, at(1), y, z + 0.03, look % 11);
    if (cw > 2.6) bags(k, at(2), y, z - 0.02, look % 5);
  } else if (kind === 'pastry') {
    // (A tower of choux stands between.)
    if (cw > 2.6) cloche(k, at(2), y, z, 3 + (look % 3) * 4);
    if (cw > 3.4) tied(k, at(0) - 0.08, y, z, look % 12);
  } else {
    tied(k, at(0), y, z, look % 12);
    if (cw > 2.6) cloche(k, at(2), y, z, look % 3);
  }
}
