import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/** GFX-MAP, step 608: what a fryer sells, and what one eats it at. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const UP = new THREE.Vector3(0, 1, 0);
const [CRUST, CHIP, BONE, STEEL] = [0xc27a2c, 0xe9b94e, 0xf2e6cc, 0xb8bcbe];

/** Along its length (0..1): how thick each kind is. */
const KINDS = [
  // A leg: thick, thinning to its bone.
  { long: 0.1, r: [0.014, 0.036, 0.04, 0.032, 0.018, 0.011], bone: true },
  // A thigh: a lump.
  { long: 0.095, r: [0.016, 0.034, 0.044, 0.043, 0.032, 0.012], bone: false },
  // A wing: two lumps and a bend between.
  { long: 0.13, r: [0.01, 0.026, 0.024, 0.017, 0.025, 0.012], bone: false },
] as const;

/** The n-th piece, lying on (x, y, z). */
export function piece(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  const kind = KINDS[n % 3]!;
  const by = shade(new THREE.Vector3(x, y, z), UP);
  const turn = hash01(n, 608) * 1.6 - 0.8;
  const dark = 0.85 + 0.35 * hash01(n, 609);
  k.fine(() => k.move(x, y, z, () => {
    const o = new Faces();
    // (Step 682: eight round and six along where there were six and five, and crumbs that stand up from it.)
    const [M, N] = [8, 6];
    const thick = (t: number): number => {
      const [i, f] = [Math.min(kind.r.length - 2, Math.floor(t * (kind.r.length - 1))), t * (kind.r.length - 1)];
      return kind.r[i]! + (kind.r[i + 1]! - kind.r[i]!) * (f - i);
    };
    const ring = (i: number, j: number, up = 0): [number[], THREE.Color] => {
      const a = ((j % M) / M) * Math.PI * 2;
      const rough = hash01(n * 64 + i * 8 + (j % M), 610);
      const t = i / N;
      const r = thick(t) * (0.88 + 0.24 * rough) + up;
      const bend = kind === KINDS[2] ? 0.022 * Math.abs(t * 5 - 3) : 0;
      // (Flat where it lies.)
      const h = Math.max(0.001, kind.r[2]! * 0.8 + Math.sin(a) * r * 0.86);
      // Dark in the hollows of the crust, gold on its edges.
      return [[(t - 0.5) * kind.long, h, Math.cos(a) * r + bend], col(rough > 0.72 ? 0xe0a04a : CRUST, by * dark * (0.42 + 0.42 * (Math.sin(a) * 0.5 + 0.5) + 0.42 * rough))];
    };
    for (let i = 1; i <= N; i++) for (let j = 0; j < M; j++) {
      const [[a, ca], [b, cb], [d, cd], [e, ce]] = [ring(i - 1, j), ring(i, j), ring(i, j + 1), ring(i - 1, j + 1)];
      o.tri(a, b, d, ca, cb, cd);
      o.tri(a, d, e, ca, cd, ce);
    }
    for (let q = 0; q < 9; q++) {
      const [i, j] = [1 + Math.floor(hash01(n * 13 + q, 6820) * (N - 1)), Math.floor(hash01(n * 13 + q, 6825) * (M / 2 + 1))];
      const [[a], [b], [d]] = [ring(i, j, 0.001), ring(i, j + 1, 0.001), ring(i + 1 > N ? N : i + 1, j, 0.007)];
      const c = col(q % 3 ? 0xeab45c : 0x9a5418, by * dark * (0.85 + 0.3 * hash01(q, n)));
      o.tri(a, d, b, c);
      o.tri(a, b, d, c);
    }
    if (kind.bone) {
      o.stick([kind.long * 0.5, 0.026, 0], [kind.long * 0.5 + 0.022, 0.026, 0], 0.011, col(BONE, by));
      o.stick([kind.long * 0.5 + 0.02, 0.023, -0.009], [kind.long * 0.5 + 0.02, 0.023, 0.009], 0.015, col(BONE, by * 1.05));
    }
    o.put(k);
  }, turn));
  k.afar(() => k.box('shop', x, y, z, 0.09, 0.055, 0.06, CRUST, 0, shade));
}

/** A paper box of chips, red with a white band, its back higher than its front. */
export function chips(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  const by = shade(new THREE.Vector3(x, y, z), UP);
  k.fine(() => {
    const o = new Faces();
    const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
    const [w, W, d] = [0.034, 0.048, 0.022];
    const side = (y0: number, y1: number, hex: number, front: boolean): void => {
      const at = (h: number): number => w + ((W - w) * h) / 0.09;
      const f = (h: number): number => z + (front ? 1 : -1) * (d + h * 0.08);
      o.tri([x - at(y0), y + y0, f(y0)], [x + at(y0), y + y0, f(y0)], [x + at(y1), y + y1, f(y1)], c(hex, front ? 0.9 : 0.6));
      o.tri([x - at(y0), y + y0, f(y0)], [x + at(y1), y + y1, f(y1)], [x - at(y1), y + y1, f(y1)], c(hex, front ? 0.9 : 0.6));
    };
    side(0, 0.025, 0xc8281e, true);
    side(0.025, 0.045, 0xf6f0e2, true);
    side(0.045, 0.075, 0xc8281e, true);
    side(0, 0.1, 0xc8281e, false);
    for (const s of [-1, 1]) {
      const p = [[x + s * w, y, z + d], [x + s * w, y, z - d], [x + s * W * 1.03, y + 0.1, z - d - 0.008], [x + s * W * 0.97, y + 0.075, z + d + 0.006]] as const;
      o.tri(p[0], p[1], p[2], c(0xc8281e, 0.7));
      o.tri(p[0], p[2], p[3], c(0xc8281e, 0.7));
    }
    // The chips, every way up.
    for (let i = 0; i < 15; i++) {
      const [a, b, h] = [hash01(n * 20 + i, 611), hash01(n * 20 + i, 612), hash01(n * 20 + i, 613)];
      const [px, pz] = [x + ((i % 5) - 2) * 0.017, z + (Math.floor(i / 5) - 1) * 0.013];
      const [tx, ty, tz] = [px + (a - 0.5) * 0.034, y + 0.095 + h * 0.045, pz + (b - 0.5) * 0.02];
      const t = 0.0055;
      const tone = 0.85 + 0.3 * a;
      for (const [s, u] of [[0, 1], [1, 0.7]] as const) {
        const [ox, oz] = s ? [0, t] : [t, 0];
        o.tri([px - ox, y + 0.05, pz - oz + (s ? 0 : t)], [px + ox, y + 0.05, pz + oz + (s ? 0 : t)], [tx + ox, ty, tz + oz + (s ? 0 : t)], c(CHIP, tone * u));
        o.tri([px - ox, y + 0.05, pz - oz + (s ? 0 : t)], [tx + ox, ty, tz + oz + (s ? 0 : t)], [tx - ox, ty, tz - oz + (s ? 0 : t)], c(CHIP, tone * u));
      }
      o.tri([tx - t, ty, tz + t], [tx + t, ty, tz + t], [tx, ty, tz - t], c(CHIP, 1.2));
    }
    o.put(k);
  });
  k.afar(() => k.box('shop', x, y, z, 0.08, 0.11, 0.05, 0xd87a34, 0, shade));
}

/** Red and yellow, to squeeze. */
export function sauces(k: Kit, shade: Shade, x: number, y: number, z: number): void {
  const by = shade(new THREE.Vector3(x, y, z), UP);
  k.fine(() => {
    const o = new Faces();
    for (const [u, hex] of [[-0.04, 0xb5281e], [0.04, 0xe8b43a]] as const) {
      const c = (t: number): THREE.Color => col(hex, t * by);
      o.turned(x + u, z, [[0.028, y, c(0.55)], [0.031, y + 0.02, c(0.95)], [0.027, y + 0.075, c(0.85)], [0.031, y + 0.125, c(1.1)], [0.029, y + 0.14, c(0.7)], [0.012, y + 0.152, c(1.15)], [0.004, y + 0.195, c(1.25)]], 9);
    }
    o.put(k);
  });
  k.afar(() => {
    for (const [u, hex] of [[-0.04, 0xb5281e], [0.04, 0xe8b43a]] as const) k.box('shop', x + u, y, z, 0.05, 0.15, 0.05, hex, 0, shade);
  });
}

/** On one steel leg: a padded top with a chrome band, a ring for the feet, a bell on the floor. */
export function barStool(k: Kit, shade: Shade, x: number, z: number, seat: number): void {
  const by = shade(new THREE.Vector3(x, 0.7, z), UP);
  const c = (hex: number, t: number): THREE.Color => col(hex, t * by);
  const o = new Faces();
  o.turned(x, z, [[0.18, 0, c(STEEL, 0.5)], [0.17, 0.018, c(STEEL, 1)], [0.05, 0.05, c(STEEL, 0.7)], [0.028, 0.08, c(STEEL, 1)], [0.028, 0.68, c(STEEL, 0.85)]], 10);
  o.turned(x, z, [[0.13, 0.68, c(STEEL, 0.4)], [0.175, 0.69, c(STEEL, 0.75)], [0.178, 0.715, c(STEEL, 1.15)], [0.18, 0.716, c(seat, 0.6)], [0.172, 0.76, c(seat, 1)], [0.12, 0.78, c(seat, 1.2)], [0, 0.772, c(seat, 1.05)]], 14);
  o.put(k);
}
