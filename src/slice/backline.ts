import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/** GFX-MAP, step 611: what stands behind the guitars: amplifiers, a kit of drums, pedals. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const UP = new THREE.Vector3(0, 1, 0);
const OUT = new THREE.Vector3(0, 0, 1);
const [CHROME, SKIN, GOLD] = [0xc4c8ca, 0xf0ece0, 0xc8a24a];

/** Covering, cloth over the speakers, panel. */
const MAKES = [[0x17171a, 0x8a7a5a, 0xc8b070], [0x6a2a1c, 0xd8c8a0, 0x2a2a2c], [0x17171a, 0x3c3c40, 0xb8bcc0], [0xc8a868, 0x5a3420, 0x3a2418]] as const;

/** A disc facing +z, lit at its rim. */
function disc(o: Faces, x: number, y: number, z: number, r: number, n: number, mid: THREE.Color, rim: THREE.Color): void {
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((j) => (j / n) * Math.PI * 2) as [number, number];
    o.tri([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], mid, rim, rim);
  }
}

/** One standing on (x, y, z): `w` by `h`, its face to the shop. */
export function amplifier(k: Kit, shade: Shade, x: number, y: number, z: number, w: number, h: number, n: number): void {
  const [cover, cloth, panel] = MAKES[n % MAKES.length]!;
  k.box('shop', x, y + 0.02, z, w, h - 0.02, 0.28, cover, 0.02, shade);
  const by = shade(new THREE.Vector3(x, y + h / 2, z + 0.15), OUT);
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.fine(() => {
    const o = new Faces();
    const f = z + 0.143;
    const [cw, y0, y1] = [w / 2 - 0.045, y + 0.06, y + h - 0.13];
    // A gilt line, and in it the cloth, darker to its foot.
    o.quad(x - cw - 0.008, y0 - 0.008, x + cw + 0.008, y1 + 0.008, f, c(GOLD, 0.85));
    o.tri([x - cw, y0, f + 0.001], [x + cw, y0, f + 0.001], [x + cw, y1, f + 0.001], c(cloth, 0.62), c(cloth, 0.62), c(cloth));
    o.tri([x - cw, y0, f + 0.001], [x + cw, y1, f + 0.001], [x - cw, y1, f + 0.001], c(cloth, 0.62), c(cloth), c(cloth));
    // The speakers show through it.
    const R = Math.min((y1 - y0) / 2 - 0.015, cw / 2 - 0.01);
    for (const s of [-1, 1]) {
      disc(o, x + (s * cw) / 2, (y0 + y1) / 2, f + 0.002, R, 14, c(cloth, 0.3), c(cloth, 0.62));
      disc(o, x + (s * cw) / 2, (y0 + y1) / 2, f + 0.003, R * 0.34, 10, c(cloth, 0.85), c(cloth, 0.42));
    }
    // The panel: knobs with a white mark, two sockets, a red lamp.
    const p = y + h - 0.075;
    o.quad(x - cw, p - 0.03, x + cw, p + 0.03, f + 0.001, c(panel, 0.95));
    for (let i = 0; i < 6; i++) {
      const px = x - cw + 0.13 + i * ((cw * 2 - 0.22) / 5);
      disc(o, px, p, f + 0.012, 0.015, 5, c(0x3a3a3c), c(0x101012));
      const a = hash01(n * 7 + i, 622) * 4 - 0.4;
      o.tri([px, p, f + 0.0135], [px + Math.cos(a) * 0.014, p + Math.sin(a) * 0.014, f + 0.0135], [px + Math.cos(a + 0.35) * 0.014, p + Math.sin(a + 0.35) * 0.014, f + 0.0135], c(0xf4f0e4, 1.1));
    }
    for (const u of [0.03, 0.068]) disc(o, x - cw + u, p, f + 0.003, 0.009, 6, c(0x0a0a0a), c(CHROME));
    disc(o, x + cw - 0.035, p, f + 0.006, 0.011, 6, c(0xff5a40, 1.7), c(0xc01810, 1.4));
    o.put(k);
    // Metal corners and a strap to carry it by.
    for (const s of [-1, 1]) k.box('shop', x + s * (w / 2 - 0.02), y + h - 0.045, z + 0.123, 0.046, 0.046, 0.04, CHROME, 0, shade);
    k.box('shop', x, y + h, z, 0.2, 0.024, 0.03, 0x101012, 0, shade);
    for (const s of [-1, 1]) k.box('shop', x + s * (w / 2 - 0.06), y, z + 0.09, 0.05, 0.02, 0.05, 0x101012, 0, shade);
  });
  k.afar(() => k.box('shop', x, y + 0.06, z + 0.141, w - 0.09, h - 0.19, 0.008, cloth, 0, shade));
}

/** A drum standing up: shell with a glint down it, hoops, a white skin a little below the upper one. */
function drum(o: Faces, x: number, y: number, z: number, r: number, h: number, c: (hex: number, t?: number) => THREE.Color, paint: number, n = 10): void {
  o.turned(x, z, [[r + 0.008, y, c(CHROME, 0.55)], [r + 0.008, y + 0.02, c(CHROME, 0.9)], [r, y + 0.021, c(paint, 0.45)], [r, y + h - 0.021, c(paint, 1.1)], [r + 0.008, y + h - 0.02, c(CHROME, 0.8)], [r + 0.008, y + h, c(CHROME, 1.25)], [r - 0.006, y + h - 0.006, c(SKIN, 0.75)], [0, y + h - 0.006, c(SKIN, 1.05)]], n);
}

/** Round (x, z), 1.6 m across, facing the glass. */
export function drumKit(k: Kit, shade: Shade, x: number, z: number, paint: number): void {
  const by = shade(new THREE.Vector3(x, 0.6, z), UP);
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.fine(() => {
    const o = new Faces();
    const [R, y, f, b] = [0.28, 0.3, z + 0.18, z - 0.18];
    const N = 16;
    // The great drum, on its side: shell, hoop, skin.
    const at = (i: number, r: number, d: number): number[] => [x + Math.cos((i / N) * Math.PI * 2) * r, y + Math.sin((i / N) * Math.PI * 2) * r, d];
    const lit = (i: number): number => 0.62 + 0.4 * Math.sin((i / N) * Math.PI * 2) + (i === 3 || i === 4 ? 0.35 : 0);
    const band = (r0: number, d0: number, r1: number, d1: number, hex: number, t: number): void => {
      for (let i = 0; i < N; i++) {
        o.tri(at(i, r0, d0), at(i + 1, r0, d0), at(i + 1, r1, d1), c(hex, t * lit(i)), c(hex, t * lit(i + 1)), c(hex, t * lit(i + 1)));
        o.tri(at(i, r0, d0), at(i + 1, r1, d1), at(i, r1, d1), c(hex, t * lit(i)), c(hex, t * lit(i + 1)), c(hex, t * lit(i)));
      }
    };
    band(R, b, R, f - 0.04, paint, 0.95);
    band(R + 0.012, f - 0.04, R + 0.012, f + 0.012, paint, 1.25);
    band(R + 0.012, f + 0.012, R - 0.02, f + 0.012, CHROME, 1);
    disc(o, x, y, f, R - 0.02, N, c(SKIN, 1.05), c(SKIN, 0.8));
    // A crown on it, as on everything.
    const g = f + 0.002;
    o.quad(x - 0.09, y - 0.07, x + 0.09, y - 0.035, g, c(paint, 0.95));
    for (const u of [-1, 0, 1]) o.tri([x + u * 0.06 - 0.03, y - 0.03, g], [x + u * 0.06 + 0.03, y - 0.03, g], [x + u * 0.075, y + (u ? 0.05 : 0.075), g], c(paint));
    for (let i = 0; i < 8; i++) {
      const [p, q] = [at(i * 2 + 1, R + 0.02, f - 0.045), at(i * 2 + 1, R + 0.02, f - 0.13)];
      o.stick(p, q, 0.01, c(CHROME, lit(i * 2 + 1)));
    }
    for (const s of [-1, 1]) o.stick([x + s * 0.24, 0.17, z + 0.1], [x + s * 0.34, 0, z + 0.2], 0.012, c(CHROME));
    // Two on top of it, one on the floor on three legs, one flat on its stand.
    for (const s of [-1, 1]) drum(o, x + s * 0.17, 0.62, z, 0.145, 0.18, c, paint);
    o.turned(x, z, [[0.01, 0.56, c(CHROME, 0.7)], [0.01, 0.72, c(CHROME)]], 5);
    drum(o, x + 0.5, 0.17, z - 0.02, 0.19, 0.36, c, paint);
    for (let i = 0; i < 3; i++) {
      const [u, v] = [Math.cos(i * 2.094 + 0.5), Math.sin(i * 2.094 + 0.5)];
      o.stick([x + 0.5 + u * 0.195, 0.36, z - 0.02 + v * 0.195], [x + 0.5 + u * 0.2, 0, z - 0.02 + v * 0.2], 0.01, c(CHROME));
      o.stick([x - 0.48, 0.2, z], [x - 0.48 + u * 0.17, 0, z + v * 0.17], 0.01, c(CHROME));
    }
    o.turned(x - 0.48, z, [[0.009, 0.18, c(CHROME, 0.7)], [0.009, 0.5, c(CHROME)]], 5);
    drum(o, x - 0.48, 0.5, z, 0.17, 0.12, c, 0xaeb2b4);
    // Two cymbals, tipped to who plays, on three feet each.
    for (const [a, h, tip] of [[-0.6, 1.0, 0.12], [0.44, 1.2, -0.14]] as const) {
      const [cx, cz] = [x + a, z - 0.16];
      o.turned(cx, cz, [[0.007, 0.22, c(CHROME, 0.7)], [0.007, h, c(CHROME)]], 5);
      for (let i = 0; i < 3; i++) o.stick([cx, 0.24, cz], [cx + Math.cos(i * 2.094 + 1) * 0.15, 0, cz + Math.sin(i * 2.094 + 1) * 0.15], 0.01, c(CHROME, 0.8));
      const M = 10;
      const p = (i: number, r: number, up: number): number[] => {
        const [u, v] = [Math.cos((i / M) * Math.PI * 2) * r, Math.sin((i / M) * Math.PI * 2) * r];
        return [cx + u, h + up + u * tip + v * 0.2, cz + v];
      };
      for (let i = 0; i < M; i++) {
        // (A bow tie of light lies on turned brass.)
        const t = (j: number): number => 0.72 + 0.6 * Math.abs(Math.cos((j / M) * Math.PI * 2 + 0.9)) ** 3;
        o.tri(p(i, 0.2, 0), p(i + 1, 0.2, 0), p(i + 1, 0.05, 0.02), c(0xd2a63c, t(i)), c(0xd2a63c, t(i + 1)), c(0xe8c868, 1));
        o.tri(p(i, 0.2, 0), p(i + 1, 0.05, 0.02), p(i, 0.05, 0.02), c(0xd2a63c, t(i)), c(0xe8c868, 1), c(0xe8c868, 1));
        o.tri(p(i, 0.05, 0.02), p(i + 1, 0.05, 0.02), [cx, h + 0.04, cz], c(0xb88a2c), c(0xb88a2c), c(0xf0dc90, 1.1));
      }
    }
    o.put(k);
  });
  k.afar(() => {
    k.add('shop', new THREE.CylinderGeometry(0.28, 0.28, 0.36, 12).rotateX(Math.PI / 2).translate(x, 0.3, z), paint);
    k.add('shop', new THREE.CircleGeometry(0.26, 12).translate(x, 0.3, z + 0.182), SKIN);
    for (const a of [-0.17, 0.17]) k.tube('shop', x + a, 0.62, z, 0.145, 0.145, 0.18, paint, 8);
    k.tube('shop', x + 0.5, 0.17, z, 0.19, 0.19, 0.36, paint, 8);
    for (const [a, h] of [[-0.6, 1.0], [0.44, 1.2]] as const) k.tube('shop', x + a, h, z - 0.16, 0.2, 0.05, 0.03, 0xd2a63c, 8);
  });
}

const PEDALS = [0xe07a1c, 0x2f8a4a, 0xc8a010, 0x2a5aa0, 0xb0202a, 0x8a4a9a, 0xd8d4c8] as const;
/** `n` of them in a row from x, 0.12 m each. */
export function pedals(k: Kit, shade: Shade, x: number, y: number, z: number, n: number, seed: number): void {
  const by = shade(new THREE.Vector3(x, y, z), UP);
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.fine(() => {
    const o = new Faces();
    for (let i = 0; i < n; i++) {
      const hex = PEDALS[(i * 3 + seed) % PEDALS.length]!;
      const [l, r, f, b] = [x + i * 0.12, x + i * 0.12 + 0.085, z + 0.065, z - 0.065];
      // A wedge, low to who treads on it.
      const [lo, hi] = [y + 0.035, y + 0.06];
      o.quad(l, y, r, lo, f, c(hex, 0.6));
      o.tri([l, lo, f], [r, lo, f], [r, hi, b], c(hex, 0.95), c(hex, 0.95), c(hex, 1.15));
      o.tri([l, lo, f], [r, hi, b], [l, hi, b], c(hex, 0.95), c(hex, 1.15), c(hex, 1.15));
      for (const s of [l, r]) {
        o.tri([s, y, f], [s, y, b], [s, hi, b], c(hex, 0.6));
        o.tri([s, y, f], [s, hi, b], [s, lo, f], c(hex, 0.6));
      }
      const mid = (l + r) / 2;
      o.turned(mid, z + 0.035, [[0.014, y + 0.036, c(CHROME, 0.6)], [0.012, y + 0.056, c(CHROME, 1.2)], [0, y + 0.057, c(CHROME, 1.3)]], 4);
      for (const u of [-0.022, 0.022]) o.turned(mid + u, z - 0.03, [[0.011, y + 0.05, c(0x101012)], [0.009, y + 0.074, c(0x2a2a2c)], [0, y + 0.074, c(0xf0ece0)]], 4);
      o.tri([mid - 0.005, y + 0.052, z], [mid + 0.005, y + 0.052, z], [mid, y + 0.055, z - 0.01], c(0xff3020, 1.8));
    }
    o.put(k);
  });
  k.afar(() => k.box('shop', x + n * 0.06 - 0.017, y, z, n * 0.12 - 0.035, 0.05, 0.13, PEDALS[seed % PEDALS.length]!, 0, shade));
}
