import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import type { Room } from './taproom';
import { till } from './till';

/**
 * GFX-MAP, step 697: the counter of a corner shop, where one waits with one's milk. It was a green box with a black board
 * propped on it. Its front is steps of sweets at the height of a child's hand; on it a till, a jar of lollipops, a tin on a
 * string for some good cause, and gum; the evening papers lie before it.
 */
const WRAPS = [0xc8281e, 0x5a2a8a, 0xf0b81e, 0x1f5aa8, 0xe8641e, 0x2f8a4a, 0xf2ead8, 0x4a2414] as const;
const [CARCASS, TOP, SHELF, PAPER, INK] = [0x33463a, 0xc8c4b8, 0xe8e6de, 0xe4dfd0, 0x2a2a2e] as const;
export const COUNTER = { w: 1.25, d: 0.5, h: 0.96 } as const;

/** Its middle at (x, z), whoever serves at -z; `n`: which; `room`: how far before it things may stand (m). */
export function cornerCounter(k: Kit, shade: Room['shade'], x: number, z: number, n: number, room = 0.3): void {
  const { w, d, h } = COUNTER;
  const deep = Math.min(0.2, room - 0.01);
  k.box('shop', x, 0, z, w, h, d, CARCASS, 0.01, shade);
  k.box('shop', x, h, z, w + 0.05, 0.035, d + 0.06, TOP, 0, shade);
  const top = h + 0.035;
  till(k, shade, x + 0.3, top, z - 0.06, n);
  k.afar(() => k.box('shop', x + 0.3, top, z - 0.08, 0.3, 0.3, 0.2, 0x1c1c1e, 0, shade));
  const by = shade(new THREE.Vector3(x, 0.7, z + d / 2), new THREE.Vector3(0, 0.3, 0.95));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.fine(() => k.move(x, 0, z, () => {
    const o = new Faces();
    const front = d / 2;
    const flat = (x0: number, z0: number, x1: number, z1: number, y: number, t: THREE.Color): void => {
      o.tri([x0, y, z1], [x1, y, z1], [x1, y, z0], t);
      o.tri([x0, y, z1], [x1, y, z0], [x0, y, z0], t);
    };
    // Steps of sweets: each row in its own tray, some of it sold.
    const half = w / 2 - 0.04;
    for (let row = 0; row < 4; row++) {
      const [y, out] = [0.3 + row * 0.155, front + deep * (1 - row * 0.16)];
      flat(-half, front, half, out, y, c(SHELF, 0.8));
      o.quad(-half, y - 0.012, half, y + 0.028, out, c(SHELF, 1.08));
      let at = -half + 0.02;
      for (let g = 0; at < half - 0.1; g++) {
        const roll = (s: number): number => hash01(n * 31 + row * 17 + g, s);
        const [wrap, band] = [WRAPS[Math.floor(roll(1) * WRAPS.length)]!, WRAPS[Math.floor(roll(2) * WRAPS.length)]!];
        const [bw, bh] = roll(3) < 0.5 ? [0.05, 0.115] : [0.075, 0.09];
        const many = 2 + Math.floor(roll(4) * 2);
        for (let i = 0; i < many && at + bw < half; i++, at += bw + 0.007) {
          // Each leans back on the ones behind it; its foil is crimped at the top.
          const [zf, zb] = [out - 0.016, out - 0.05];
          const lit = 0.92 + 0.2 * hash01(i + g * 5, row + 8);
          const p = (u: number, v: number): number[] => [at + bw * u, y + 0.004 + bh * v, zf + (zb - zf) * v];
          const face = (u0: number, v0: number, u1: number, v1: number, lift: number, t: THREE.Color, t2 = t): void => {
            const up = (q: number[]): number[] => [q[0]!, q[1]!, q[2]! + lift];
            o.tri(up(p(u0, v0)), up(p(u1, v0)), up(p(u1, v1)), t, t, t2);
            o.tri(up(p(u0, v0)), up(p(u1, v1)), up(p(u0, v1)), t, t2, t2);
          };
          face(0, 0, 1, 1, 0, c(wrap, lit * 0.8), c(wrap, lit * 1.15));
          face(0.12, 0.34, 0.88, 0.66, 0.002, c(band === wrap ? 0xfff6e0 : band, lit * 1.1));
          face(0, 0.94, 1, 1, 0.002, c(0xd8d8dc, 1));
          flat(at, zb - 0.02, at + bw, zb, y + bh, c(wrap, 0.7));
        }
        o.quad(at - many * (bw + 0.007) + 0.01, y - 0.006, at - many * (bw + 0.007) + 0.06, y + 0.022, out + 0.002, c(0xf2d02a, 1.05));
        at += 0.012;
      }
    }
    // Papers, folded, on a low board, the top one read already.
    for (let i = 0; i < (room < 0.28 ? 0 : 2); i++) {
      const px = -0.3 + i * 0.58;
      const zf = front + 0.27;
      o.quad(px - 0.21, 0, px + 0.21, 0.06, zf + 0.004, c(CARCASS, 0.8));
      for (const e of [-1, 1]) for (const [a, b, t] of [[0, 0.06, 0.6], [0.06, 0.186, 0]] as const) {
        const [xs, hex] = [px + e * (t ? 0.21 : 0.19), t ? CARCASS : PAPER];
        o.tri([xs, a, front], [xs, a, zf], [xs, b, zf], c(hex, 0.6));
        o.tri([xs, a, front], [xs, b, zf], [xs, b, front], c(hex, 0.6));
      }
      for (let s = 0; s < 4; s++) o.quad(px - 0.19, 0.06 + s * 0.032, px + 0.19, 0.088 + s * 0.032, zf - 0.004 * (s % 2), c(PAPER, 0.78 + 0.08 * (s % 2)));
      flat(px - 0.19, front + 0.03, px + 0.19, zf, 0.186, c(PAPER, 1.02));
      flat(px - 0.17, front + 0.07, px + 0.17, front + 0.115, 0.188, c(INK));
      flat(px - 0.17, front + 0.14, px + 0.02, zf - 0.03, 0.188, c(i ? 0x6a7a8a : 0x8a7a6a));
      for (let l = 0; l < 4; l++) flat(px + 0.04, front + 0.145 + l * 0.026, px + 0.17, front + 0.156 + l * 0.026, 0.188, c(0x8a8a88));
    }
    // On it: lollipops in a jar, a tin for a cause with a slot in it, a rack of gum.
    o.turned(-0.46, 0.08, [[0.062, top, c(0xb8ccd0, 0.8)], [0.068, top + 0.03, c(0xc8dce0, 1)], [0.068, top + 0.13, c(0xd8e8ea, 1.1)], [0.055, top + 0.15, c(0xe8f2f2, 1.2)]], 10);
    for (let i = 0; i < 9; i++) {
      const [a, r] = [i * 2.4, 0.018 + 0.012 * (i % 3)];
      const [lx, ly, lz] = [-0.46 + Math.cos(a) * r * 2.6, top + 0.2 + 0.045 * hash01(n + i, 5), 0.08 + Math.sin(a) * r * 2];
      o.stick([-0.46 + Math.cos(a) * r, top + 0.14, 0.08 + Math.sin(a) * r], [lx, ly, lz], 0.004, c(0xf4f0e4));
      const w0 = c(WRAPS[(i + n) % 5]!, 1);
      o.turned(lx, lz, [[0.008, ly - 0.004, w0], [0.021, ly + 0.013, w0], [0.012, ly + 0.03, c(WRAPS[(i + n) % 5]!, 1.4)], [0, ly + 0.034, c(0xfff0e0, 1.2)]], 6);
    }
    o.turned(-0.24, 0.1, [[0.045, top, c(0xb0201c, 0.7)], [0.045, top + 0.11, c(0xd02a24, 1)], [0.04, top + 0.118, c(0xe8e0d0, 1.1)], [0, top + 0.12, c(0xe8e0d0, 1.1)]], 10);
    o.quad(-0.265, top + 0.03, -0.215, top + 0.08, 0.147, c(0xf6f0e0, 1.1));
    flat(-0.255, 0.096, -0.225, 0.104, top + 0.122, c(INK));
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) o.quad(-0.14 + i * 0.04, top + j * 0.05, -0.105 + i * 0.04, top + 0.044 + j * 0.05, 0.17 - j * 0.05, c(WRAPS[(i + j * 3 + n) % WRAPS.length]!, 1.05));
    flat(-0.145, 0.06, 0.1, 0.17, top + 0.002, c(SHELF, 0.8));
    o.put(k);
  }));
}

/** A squeezed bottle on a shelf, its front to +z: a waist, a shoulder and a cap in another colour. (Its back is to the wall.) */
export function squeezy(k: Kit, x: number, y: number, z: number, hex: number, h: number, n: number): void {
  const o = new Faces();
  const cap = col(WRAPS[(n + 6) % WRAPS.length] === hex ? 0xf2ead8 : WRAPS[(n + 6) % WRAPS.length]!, 1);
  const rings: readonly (readonly [number, number, THREE.Color])[] = [[0.035, 0, col(hex, 0.7)], [0.036, 0.62, col(hex, 1)], [0.015, 0.8, col(hex, 1.25)], [0.017, 0.8, cap], [0.012, 1, cap], [0, 1, cap]];
  const N = 4;
  for (let j = 1; j < rings.length; j++) {
    if (j === 3) continue;
    for (let i = 0; i < N; i++) {
      const p = (q: number, [r, v]: readonly [number, number, THREE.Color]): number[] => {
        const a = -0.25 + (q / N) * (Math.PI + 0.5);
        return [x - Math.cos(a) * r, y + v * h, z + Math.sin(a) * r];
      };
      const [lo, up] = [rings[j - 1]!, rings[j]!];
      o.tri(p(i, lo), p(i + 1, lo), p(i + 1, up), lo[2], lo[2], up[2]);
      if (up[0] > 0) o.tri(p(i, lo), p(i + 1, up), p(i, up), lo[2], up[2], up[2]);
    }
  }
  o.put(k);
}
