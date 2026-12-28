import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 643: a department store's counter as they are made: a kicking plate, a panelled foot, and above it a lit
 * case with what is sold at that yard of it. It was a white box as long as the window.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const [GILT, IVORY, KICK, DARK] = [0xd6b060, 0xf4ede0, 0x3a322a, 0x2a2024];
const [FOOT, SILL, TOP, HALF] = [0.07, 0.37, 0.79, 0.25];
const OUT = new THREE.Vector3(0, 0, 1);
/** What the back of the case is lined with. */
const VELVET = [0x6a2836, 0x2c4a4a, 0x34385a, 0x5a4a34] as const;

/** A raised panel on a face at z: a bevel lit from above, in shade below. */
export function panel(o: Faces, x0: number, y0: number, x1: number, y1: number, z: number, c: number, by: number, e = 0.022): void {
  const at = (x: number, y: number, up: number): number[] => [x, y, z + up];
  const [a0, b0, a1, b1] = [x0 + e, y0 + e, x1 - e, y1 - e];
  if (a1 <= a0 || b1 <= b0) return;
  const four = (p: number[], q: number[], r: number[], s: number[], t: number): void => {
    o.tri(p, q, r, col(c, by * t));
    o.tri(p, r, s, col(c, by * t));
  };
  four(at(x0, y0, 0.002), at(x1, y0, 0.002), at(a1, b0, 0.009), at(a0, b0, 0.009), 0.62);
  four(at(a0, b1, 0.009), at(a1, b1, 0.009), at(x1, y1, 0.002), at(x0, y1, 0.002), 1.06);
  four(at(x0, y0, 0.002), at(a0, b0, 0.009), at(a0, b1, 0.009), at(x0, y1, 0.002), 0.78);
  four(at(a1, b0, 0.009), at(x1, y0, 0.002), at(x1, y1, 0.002), at(a1, b1, 0.009), 0.86);
  four(at(a0, b0, 0.009), at(a1, b0, 0.009), at(a1, b1, 0.009), at(a0, b1, 0.009), 0.97);
}

type Ware = (o: Faces, x: number, y: number, z: number, half: number, n: number) => void;
const TINT = [0xe8a0a8, 0xb8d0c0, 0xf2dc90, 0xc0b0d8, 0xf0c8a0, 0x9ac0d8] as const;
const row = (half: number, step: number, put: (dx: number, i: number) => void): void => {
  const n = Math.max(1, Math.floor((half * 2) / step));
  for (let i = 0; i < n; i++) put((i - (n - 1) / 2) * step, i);
};
/** Jars of cream with gilt lids, on two steps. */
const jars: Ware = (o, x, y, z, half, n) => row(half, 0.115, (dx, i) => {
  const [c, r, up] = [TINT[(n + (i >> 1)) % 6]!, i % 3 === 1 ? 0.042 : 0.034, i % 2 ? 0.05 : 0];
  if (up) o.turned(x + dx, z - 0.05, [[0.05, y, col(IVORY, 0.7)], [0.05, y + up, col(IVORY, 0.8)], [0, y + up, col(IVORY)]], 6);
  o.turned(x + dx, z - (up ? 0.05 : -0.03), [[r, y + up, col(c, 0.7)], [r, y + up + 0.05, col(c)], [r * 1.04, y + up + 0.052, col(GILT, 0.7)], [r * 1.04, y + up + 0.075, col(GILT)], [0, y + up + 0.077, col(GILT, 1.1)]], 7);
});
/** Lipsticks in a rank, light to dark. */
const sticks: Ware = (o, x, y, z, half, n) => {
  const [a, b] = [col([0xf08a9a, 0xe07a5a, 0xd05a9a][n % 3]!), col([0x6a1024, 0x7a2410, 0x4a1040][n % 3]!)];
  for (const [r, dz] of [0.03, -0.06].entries()) row(half, 0.05, (dx, i) => {
    const c = a.clone().lerp(b, Math.min(1, (i * 0.05) / (half * 2)));
    const h = y + r * 0.05;
    o.turned(x + dx, z + dz, [[0.014, h, col(DARK)], [0.014, h + 0.05, col(DARK, 1.6)], [0.011, h + 0.05, col(GILT)], [0.011, h + 0.07, col(GILT)], [0.009, h + 0.07, c], [0.009, h + 0.095, c], [0, h + 0.11, c]], 4);
  });
};
/** Bracelets round little bolsters. */
const bangles: Ware = (o, x, y, z, half, n) => row(half, 0.2, (dx, i) => {
  const bolster = col([0xf2eadc, 0x3a2a4a, 0x7a2430][(n + i) % 3]!);
  const across = (r: number, a: number, b: number, c: THREE.Color, dark: number): void => {
    for (let s = 0; s < 5; s++) {
      const [t, u] = [(s / 5) * Math.PI - 0.2, ((s + 1) / 5) * Math.PI - 0.2];
      const p = (t_: number, w: number): number[] => [x + dx + w, y + 0.045 + Math.sin(t_) * r, z + Math.cos(t_) * r];
      const k = c.clone().multiplyScalar(dark + (1 - dark) * Math.sin(Math.max(0, (t + u) / 2)));
      o.tri(p(t, a), p(t, b), p(u, b), k);
      o.tri(p(t, a), p(u, b), p(u, a), k);
    }
  };
  across(0.055, -0.08, 0.08, bolster, 0.5);
  for (const [j, w] of [-0.05, 0, 0.05].entries()) across(0.06, w - 0.008 - (j === 1 ? 0.006 : 0), w + 0.008, col(j === (n + i) % 3 ? 0xdfe6ea : GILT), 0.55);
});
/** Scarves in a fan. */
const scarves: Ware = (o, x, y, z, half, n) => row(half, 0.27, (dx, i) => {
  for (let s = 0; s < 7; s++) {
    const [t, u] = [Math.PI * (0.08 + s * 0.12), Math.PI * (0.08 + (s + 1) * 0.12)];
    const c = col(TINT[(n + i * 2 + (s % 2) * 3) % 6]!, s % 2 ? 0.72 : 0.95);
    const p = (a: number, r: number, f: number): number[] => [x + dx - Math.cos(a) * r, y + 0.004 + Math.sin(a) * r * 0.92, z - 0.07 + f];
    o.tri(p(t, 0.02, 0.05), p(u, 0.02, 0.05), p(u, 0.13, 0), c);
    o.tri(p(t, 0.02, 0.05), p(u, 0.13, 0), p(t, 0.13, 0.014), c);
  }
});
/** Boxes, the lid off, tipped to be looked into. */
const boxes: Ware = (o, x, y, z, half, n) => row(half, 0.21, (dx, i) => {
  const [c, a, b] = [[0x2c4a3c, 0x7a2430, 0x23304a][(n + i) % 3]!, x + dx - 0.08, x + dx + 0.08];
  const lean = (u: number, v: number, up = 0): number[] => [u, y + 0.03 + v * 0.13 + up, z + 0.05 - v * 0.1 + up * 0.6];
  const flat = (u0: number, v0: number, u1: number, v1: number, up: number, t: THREE.Color): void => {
    o.tri(lean(u0, v0, up), lean(u1, v0, up), lean(u1, v1, up), t);
    o.tri(lean(u0, v0, up), lean(u1, v1, up), lean(u0, v1, up), t);
  };
  o.quad(a, y, b, y + 0.032, z + 0.052, col(c, 0.7));
  flat(a, 0, b, 1, 0, col(c));
  flat(a + 0.012, 0.1, b - 0.012, 0.9, 0.003, col(IVORY));
  for (let s = 0; s < 6; s++) {
    const [u, v] = [a + 0.022 + (s % 3) * 0.041, s < 3 ? 0.16 : 0.54];
    flat(u, v, u + 0.032, v + 0.3, 0.008, col(TINT[(n + s + i) % 6]!, 0.85));
  }
});
const WARES: readonly Ware[] = [jars, sticks, bangles, scarves, boxes];
export const VITRINES = WARES.length;

/** From x0 to x1, its middle at z, its front to the street; the slab on it (from `TOP` up) is laid by whoever calls. */
export function vitrine(k: Kit, shade: Shade, x0: number, x1: number, z: number, look: number): void {
  const w = x1 - x0;
  if (w <= 0.02) return;
  const m = (x0 + x1) / 2;
  const front = z + HALF;
  const by = shade(new THREE.Vector3(m, 0.5, front), OUT);
  k.box('shop', m, 0, z - 0.02, w - 0.02, FOOT, HALF * 2 - 0.08, KICK, 0, shade);
  const n = w < 0.5 ? 0 : Math.max(1, Math.round(w / 0.86));
  k.box('shop', m, FOOT, z, w, (n ? SILL : TOP) - FOOT, HALF * 2, IVORY, 0, shade);
  if (!n) return;
  // The case: its back a hand's breadth in, a lid over it, posts between the bays.
  const back = z - 0.03;
  k.box('shop', m, SILL, (z - HALF + back) / 2, w, TOP - SILL, back - z + HALF, IVORY, 0, shade);
  k.box('shop', m, TOP - 0.045, (back + front) / 2, w, 0.045, front - back, IVORY, 0, shade);
  const o = new Faces();
  const bay = w / n;
  for (let i = 0; i <= n; i++) {
    const x = Math.min(x1 - 0.016, Math.max(x0 + 0.016, x0 + i * bay));
    k.box('shop', x, SILL, (back + front) / 2, 0.032, TOP - 0.045 - SILL, front - back, IVORY, 0, shade);
    o.quad(x - 0.006, SILL, x + 0.006, TOP - 0.045, front + 0.002, col(GILT, by));
  }
  o.quad(x0, TOP - 0.046, x1, TOP - 0.034, front + 0.003, col(GILT, by));
  o.quad(x0, SILL - 0.014, x1, SILL + 0.002, front + 0.003, col(GILT, by * 0.9));
  o.quad(x0, FOOT, x1, FOOT + 0.02, front + 0.002, col(GILT, by * 0.6));
  k.box('bulb', m, TOP - 0.058, front - 0.03, w - 0.08, 0.012, 0.016, 0xfff2d8);
  const lining = VELVET[Math.floor(hash01(look, 643) * VELVET.length)]!;
  for (let i = 0; i < n; i++) {
    const [a, b] = [x0 + i * bay, x0 + (i + 1) * bay];
    panel(o, a + 0.07, FOOT + 0.05, b - 0.07, SILL - 0.045, front, IVORY, by);
    // Lined, and lighter towards the lamp.
    const [lo, hi] = [col(lining, 0.75), col(lining, 1.7)];
    const [p, q, r, s] = [[a + 0.016, SILL, back + 0.002], [b - 0.016, SILL, back + 0.002], [b - 0.016, TOP - 0.05, back + 0.002], [a + 0.016, TOP - 0.05, back + 0.002]];
    o.tri(p, q, r, lo, lo, hi);
    o.tri(p, r, s, lo, hi, hi);
    o.tri([a + 0.016, SILL + 0.003, front], [b - 0.016, SILL + 0.003, front], q, col(lining, 1.3), col(lining, 1.3), lo);
    o.tri([a + 0.016, SILL + 0.003, front], q, p, col(lining, 1.3), lo, lo);
    const kind = (Math.floor(hash01(look, 644) * WARES.length) + i * 2 + (i >> 2)) % WARES.length;
    const goods = new Faces();
    WARES[kind]!(goods, (a + b) / 2, SILL + 0.006, z + 0.11, bay / 2 - 0.07, (look % 7) + i);
    k.fine(() => goods.put(k));
  }
  o.put(k);
}

/** What something stands on in a window: a foot, and a panel to each side that is seen. */
export function plinth(k: Kit, shade: Shade, x: number, z: number, w: number, d: number, h: number, c: number): void {
  k.box('shop', x, 0, z, w, h, d, c, 0, shade);
  k.box('shop', x, 0, z, w + 0.02, 0.05, d + 0.02, GILT, 0, shade);
  if (h < 0.24) return;
  const face = (yaw: number, half: number, out: number): void => k.move(x, 0, z, () => {
    const o = new Faces();
    const n = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    panel(o, -half + 0.05, 0.1, half - 0.05, h - 0.05, out, c, shade(new THREE.Vector3(x + n.x * out, h / 2, z + n.z * out), n));
    o.put(k);
  }, yaw);
  face(0, w / 2, d / 2);
  face(Math.PI / 2, d / 2, w / 2);
  face(-Math.PI / 2, d / 2, w / 2);
}
