import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Draw } from './framed';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 681: the kebab shop, too, was a chicken shop: no kebab in it anywhere. Now meat turns before two fires, skewers
 * lie over charcoal under a copper hood, there is salad to go with it, and the tiles are those of such a house.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const [OUT, UP] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)];
const [STEEL, COPPER, TURQ, COBALT, WHITE, RED] = [0xc4c8cc, 0xc8743c, 0x2a9a98, 0x244a8c, 0xf2eee2, 0xb8402c];

/** Its posters: a skewer, a wrap, a glass of tea. */
export const GRILL_POSTERS: readonly Draw[] = [
  (s) => {
    s.over();
    s.bar([-0.27, -0.13], [0.28, 0.15], 0.009, 0xa8acb0);
    s.over();
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      s.oval(-0.18 + t * 0.36, -0.085 + t * 0.183, 0.036, 0.062, [0x9a5228, 0xd84a30, 0x9a5228, 0x5a8a34, 0x9a5228, 0xe8b83a, 0x9a5228][i]!, [0x5e2c12, 0xa82c1c, 0x5e2c12, 0x3a6420, 0x5e2c12, 0xc08a20, 0x5e2c12][i]!, 11, 0.47);
    }
  },
  (s) => {
    s.over();
    for (let i = 0; i < 7; i++) s.oval(-0.1 + i * 0.033, 0.13 + (i % 2) * 0.02, 0.036, 0.04, [0x7ab04a, 0xd8442c, 0x9a5228, 0x8a3a78, 0x7ab04a, 0x9a5228, 0xf0e8d0][i]!, [0x4a7a2a, 0xa82c1c, 0x5e2c12, 0x5a2450, 0x4a7a2a, 0x5e2c12, 0xd0c4a4][i]!, 8);
    s.over();
    s.fan([[-0.05, -0.26], [0.06, -0.26], [0.14, 0.1], [0.03, 0.14], [-0.13, 0.1]], 0xf0d8a4, 0xd0a868);
    s.over();
    s.fan([[-0.05, -0.27], [0.06, -0.27], [0.105, -0.05], [-0.095, -0.02]], 0xfaf6ea, 0xdcd4c0);
    s.bar([-0.08, -0.07], [0.09, -0.11], 0.012, TURQ);
  },
  (s) => {
    s.over();
    s.oval(0, -0.22, 0.17, 0.035, 0xf4f0e4, 0xc4beb0, 18);
    s.over();
    s.fan([[-0.07, -0.21], [0.07, -0.21], [0.09, -0.13], [0.055, -0.01], [0.095, 0.15], [-0.095, 0.15], [-0.055, -0.01], [-0.09, -0.13]], 0xc8501c, 0x8a2c10);
    s.over();
    s.fan([[-0.095, 0.15], [0.095, 0.15], [0.105, 0.21], [-0.105, 0.21]], 0xe8f0f0, 0xc4d4d8);
    for (const u of [-0.035, 0.05]) s.bar([u - 0.03, -0.15], [u - 0.025, 0.1], 0.006, 0xf0a060);
  },
];

/** Tiles `size` across with a star of eight points on each, from x0 to x1 and y0 to y1 on the plane z = 0. */
export function starTiles(k: Kit, x0: number, x1: number, y0: number, y1: number, by: number, size = 0.24): void {
  k.fine(() => {
    const o = new Faces();
    const [n, m] = [Math.max(1, Math.round((x1 - x0) / size)), Math.max(1, Math.round((y1 - y0) / size))];
    const [w, h] = [(x1 - x0) / n, (y1 - y0) / m];
    o.quad(x0, y0, x1, y1, 0.004, col(0xb4b0a0, by));
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const [cx, cy, g] = [x0 + (i + 0.5) * w, y0 + (j + 0.5) * h, by * (0.92 + 0.14 * hash01(i * 37 + j, 6810))];
      o.quad(cx - w / 2 + 0.003, cy - h / 2 + 0.003, cx + w / 2 - 0.003, cy + h / 2 - 0.003, 0.006, col(WHITE, g));
      // Two squares, one turned on the other, and a flower of the other colour.
      const [a, b] = (i + j) % 2 ? [TURQ, COBALT] : [COBALT, TURQ];
      const r = Math.min(w, h) * 0.45;
      for (const turn of [0, Math.PI / 4]) {
        const at = (q: number): number[] => [cx + Math.cos(turn + (q * Math.PI) / 2) * r, cy + Math.sin(turn + (q * Math.PI) / 2) * r, 0.008];
        o.tri(at(0), at(1), at(2), col(a, g));
        o.tri(at(0), at(2), at(3), col(a, g));
      }
      const f = (q: number): number[] => [cx + Math.cos((q * Math.PI) / 2) * r * 0.42, cy + Math.sin((q * Math.PI) / 2) * r * 0.42, 0.0095];
      o.tri(f(0), f(1), f(2), col(b, g * 1.15));
      o.tri(f(0), f(2), f(3), col(b, g * 1.15));
    }
    o.put(k);
  });
}

/** Meat on an upright spit before a fire, in its steel frame, `y` its foot and its back to the wall behind z. */
export function doner(k: Kit, shade: Shade, x: number, y: number, z: number, n: number, high = 0.78): void {
  const by = shade(new THREE.Vector3(x, y + 0.4, z), OUT);
  const c = (h: number, t = 1): THREE.Color => col(h, t * by);
  k.fine(() => {
    const o = new Faces();
    // The tray, the back, and four bars of fire up it.
    k.box('shop', x, y, z, 0.46, 0.05, 0.44, STEEL, 0, shade);
    k.box('shop', x, y + 0.05, z - 0.2, 0.42, high + 0.06, 0.03, 0x4a4442, 0, shade);
    k.box('shop', x, y + high + 0.1, z - 0.02, 0.44, 0.03, 0.4, STEEL, 0, shade);
    for (let i = 0; i < 4; i++) k.box('bulb', x + (i - 1.5) * 0.09, y + 0.12, z - 0.182, 0.05, high - 0.1, 0.004, i % 2 ? 0xff6a24 : 0xff8434);
    // Slices one on another, wider upwards, browned where the knife has not been.
    const [rows, M] = [15, 16];
    const [lo, hi] = [y + 0.09, y + high + 0.01];
    const cut = hash01(n, 6811) * Math.PI;
    const at = (i: number, j: number): [number[], THREE.Color] => {
      const a = ((j % M) / M) * Math.PI * 2;
      const t = i / rows;
      const rough = hash01(n * 991 + i * 17 + (j % M), 6812);
      const shorn = Math.max(0, Math.cos(a - cut)) ** 3;
      const r = (0.075 + 0.085 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5)) * (t > 0.93 ? 0.82 : 1) * (0.93 + 0.12 * rough) * (i % 2 ? 1 : 0.94) - shorn * 0.018;
      // (Lit by the fire from behind, by the room from before.)
      const glow = 0.7 + 0.35 * Math.max(0, -Math.sin(a)) + 0.25 * rough;
      return [[x + Math.cos(a) * r, lo + (hi - lo) * t, z + 0.02 + Math.sin(a) * r], c(shorn > 0.35 ? 0xb8764a : i % 2 ? 0x9a5426 : 0x74381a, glow)];
    };
    for (let i = 0; i < rows; i++) for (let j = 0; j < M; j++) {
      const [[a, ca], [b, cb], [d, cd], [e, ce]] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      o.tri(e, a, b, ce, ca, cb);
      o.tri(e, b, d, ce, cb, cd);
    }
    o.turned(x, z + 0.02, [[0.135, hi, c(0x8a4a22)], [0, hi + 0.012, c(0xa86030, 1.1)]], 12);
    // On top of it a tomato and a pepper, and the spit through all.
    o.turned(x, z + 0.02, [[0.02, hi + 0.008, c(RED, 0.8)], [0.042, hi + 0.03, c(0xd8402c, 1.1)], [0.02, hi + 0.056, c(0xe85a40, 1.2)], [0, hi + 0.06, c(0x4a7a2a)]], 9);
    o.turned(x, z + 0.02, [[0.008, y + 0.05, c(STEEL, 0.8)], [0.008, lo, c(STEEL)]], 5);
    // What has fallen, and the shovel it is taken up with.
    for (let i = 0; i < 9; i++) {
      const [u, v] = [(hash01(n * 9 + i, 6813) - 0.5) * 0.34, 0.06 + hash01(n * 9 + i, 6814) * 0.13];
      o.stick([x + u, y + 0.05, z + v], [x + u + 0.035, y + 0.056, z + v + 0.012], 0.009, c(0x9a5426, 0.9 + 0.4 * hash01(i, 6815)));
    }
    o.put(k);
  });
  k.afar(() => {
    k.box('shop', x, y, z, 0.44, high + 0.12, 0.3, 0x5a4a44, 0, shade);
    k.tube('shop', x, y + 0.08, z + 0.05, 0.08, 0.15, high - 0.06, 0x8a4a22, 8);
  });
}

/** The charcoal under its copper hood, `w` wide about x, against the wall at `wall`. */
export function charcoal(k: Kit, shade: Shade, x: number, wall: number, w: number): void {
  const by = shade(new THREE.Vector3(x, 1, wall + 0.4), OUT);
  const c = (h: number, t = 1): THREE.Color => col(h, t * by);
  const front = wall + 0.62;
  const [l, r] = [x - w / 2, x + w / 2];
  k.fine(() => {
    const o = new Faces();
    const slab = (a: readonly number[], b: readonly number[], d: readonly number[], e: readonly number[], p: THREE.Color, q: THREE.Color): void => {
      o.tri(a, b, d, p, p, q);
      o.tri(a, d, e, p, q, q);
    };
    // Brick below, a lip of steel, coals.
    o.quad(l, 0.02, r, 0.86, front - 0.006, c(0x9a8a7a, 0.6));
    const rows = 9;
    for (let j = 0; j < rows; j++) for (let i = 0; i <= Math.round(w / 0.22); i++) {
      const [a, b] = [Math.max(l, l + (i - (j % 2 ? 0.5 : 0)) * 0.22 + 0.004), Math.min(r, l + (i + 1 - (j % 2 ? 0.5 : 0)) * 0.22 - 0.004)];
      if (b - a > 0.02) o.quad(a, 0.03 + j * 0.092, b, 0.03 + j * 0.092 + 0.084, front, c(0x9a4a30, 0.72 + 0.4 * hash01(i * 13 + j, 6816)));
    }
    o.quad(l - 0.02, 0.86, r + 0.02, 0.95, front + 0.012, c(STEEL, 0.95));
    slab([l, 0.95, front + 0.012], [r, 0.95, front + 0.012], [r, 0.95, front - 0.05], [l, 0.95, front - 0.05], c(STEEL, 1.1), c(STEEL, 1.3));
    const [nx, nz] = [Math.round(w / 0.095), 5];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const h = hash01(i * 29 + j, 6817);
      const [cx, cz] = [l + ((i + 0.5) * w) / nx, front - 0.1 - j * 0.09];
      const hot = h < 0.3 ? col(0xffb050, 1.1) : h < 0.65 ? col(0xe84a14) : col(0x3a2622, 0.9);
      o.turned(cx, cz, [[0.058, 0.9, hot.clone().multiplyScalar(0.6)], [0.034, 0.925 + h * 0.012, hot], [0, 0.93 + h * 0.012, hot]], 4);
    }
    // Skewers across it: lumps of meat, or minced along the flat of a sword; here and there a pepper.
    const many = Math.floor((w - 0.1) / 0.125);
    for (let i = 0; i < many; i++) {
      const u = l + 0.08 + (i * (w - 0.16)) / Math.max(1, many - 1);
      o.stick([u, 0.965, wall + 0.14], [u, 0.975, front + 0.1], 0.007, c(STEEL, 1.25));
      const minced = i % 3 === 1;
      for (let j = 0; j < 5; j++) {
        const t = hash01(i * 11 + j, 6818);
        const h = minced ? 0x8a4420 : t < 0.18 ? 0x5a8a34 : t < 0.34 ? 0xd84a30 : 0x9a5228;
        const cz = wall + 0.21 + j * 0.068;
        o.turned(u, cz, [[0.024, 0.958, c(h, 0.6)], [minced ? 0.03 : 0.036, 0.977, c(h, 0.9 + 0.3 * t)], [0, 1.004, c(h, 1.2)]], 6, 1, minced ? 1.2 : 0.95);
      }
    }
    // The hood: beaten copper, narrower upwards, its rim rolled.
    const [y0, y1, y2] = [1.72, 2.02, 3.08];
    const [z0, z1] = [front + 0.04, wall + 0.36];
    const C = 10;
    const beaten = (i: number, j: number): THREE.Color => c(COPPER, 0.72 + 0.5 * hash01(i * 7 + j * 31, 6819) + 0.25 * Math.sin(((i + 0.5) / C) * Math.PI));
    const at = (i: number, t: number): number[] => {
      const half = w / 2 + 0.05 - t * w * 0.22;
      return [x - half + (i / C) * half * 2, y0 + 0.05 + (y1 - y0 - 0.05) * t, z0 + (z1 - z0) * t];
    };
    for (let i = 0; i < C; i++) for (let j = 0; j < 3; j++) slab(at(i, j / 3), at(i + 1, j / 3), at(i + 1, (j + 1) / 3), at(i, (j + 1) / 3), beaten(i, j), beaten(i, j + 1));
    for (const s of [0, C]) {
      const back = (t: number): number[] => [at(s, t)[0]!, at(s, t)[1]!, wall + 0.02];
      for (const f of [[at(s, 0), back(0), back(1)], [at(s, 0), back(1), at(s, 1)]] as const) {
        o.tri(f[0], f[1], f[2], c(COPPER, 0.6));
        o.tri(f[0], f[2], f[1], c(COPPER, 0.6));
      }
    }
    slab([x - w / 2 - 0.06, y0, z0 + 0.012], [x + w / 2 + 0.06, y0, z0 + 0.012], [x + w / 2 + 0.06, y0 + 0.055, z0 + 0.012], [x - w / 2 - 0.06, y0 + 0.055, z0 + 0.012], c(0xe8a868, 0.8), c(0xf0bc80, 1.3));
    // Under it, what the coals light; over it, the pipe.
    slab([x - w / 2, y0 + 0.004, z0], [x + w / 2, y0 + 0.004, z0], [x + w / 2, y0 + 0.03, wall + 0.02], [x - w / 2, y0 + 0.03, wall + 0.02], col(0x8a3a18, 0.8), col(0xd8662a, 0.9));
    const p = w * 0.17;
    o.tri([x - p, y1, z1 - 0.01], [x + p, y1, z1 - 0.01], [x + p, y2, z1 - 0.01], c(COPPER, 1), c(COPPER, 0.75), c(COPPER, 0.8));
    o.tri([x - p, y1, z1 - 0.01], [x + p, y2, z1 - 0.01], [x - p, y2, z1 - 0.01], c(COPPER, 1), c(COPPER, 0.8), c(COPPER, 1.1));
    o.put(k);
  });
  k.afar(() => {
    k.box('shop', x, 0, wall + 0.32, w, 0.95, 0.6, 0x9a4a30, 0, shade);
    k.box('bulb', x, 0.95, wall + 0.34, w - 0.1, 0.02, 0.4, 0xe8581c);
    k.box('shop', x, 1.72, wall + 0.32, w * 0.9, 0.3, 0.6, COPPER, 0, shade);
  });
}

const SALAD: readonly (readonly [number, number])[] = [[0x7ab04a, 0x4e8230], [0x8a3a78, 0x6a2a5e], [0xd8442c, 0xb03020], [0xf4ece0, 0xd8b8c8], [0x9ac06a, 0x5a8a3c], [0xc83020, 0x8a1c14], [0xf0e8d8, 0xe0d4bc]];
/** Tubs of salad and sauce in two rows, `w` wide about x, on (y, z). */
export function salads(k: Kit, shade: Shade, x: number, y: number, z: number, w: number, seed: number): void {
  const by = shade(new THREE.Vector3(x, y, z), UP);
  const c = (h: number, t = 1): THREE.Color => col(h, t * by);
  const n = Math.max(3, Math.floor(w / 0.2));
  const each = w / n;
  k.fine(() => {
    const o = new Faces();
    const lip = y + 0.1;
    // (Higher at the back, so that one sees what there is.)
    const up = (at: number): number => lip + 0.42 * (z + 0.24 - at);
    const back = up(z - 0.22);
    o.quad(x - w / 2, y, x + w / 2, lip, z + 0.24, c(STEEL, 0.9));
    for (const s of [-1, 1]) {
      const X = x + (s * w) / 2;
      o.tri([X, y, z + 0.24], [X, y, z - 0.22], [X, back, z - 0.22], c(STEEL, 0.7));
      o.tri([X, y, z + 0.24], [X, back, z - 0.22], [X, lip, z + 0.24], c(STEEL, 0.7));
    }
    for (let i = 0; i < n; i++) for (const [j, d] of [0.115, -0.1].entries()) {
      const cx = x - w / 2 + (i + 0.5) * each;
      const [a, b] = SALAD[(i * 2 + j * 3 + seed) % SALAD.length]!;
      const [hw, hd] = [each / 2 - 0.008, 0.1];
      // The rim of the tub, then what is in it heaped to the middle.
      const rim = [[cx - hw, z + d + hd], [cx + hw, z + d + hd], [cx + hw, z + d - hd], [cx - hw, z + d - hd]] as const;
      o.tri([rim[0][0], up(rim[0][1]), rim[0][1]], [rim[1][0], up(rim[1][1]), rim[1][1]], [rim[2][0], up(rim[2][1]), rim[2][1]], c(STEEL, 1.2));
      o.tri([rim[0][0], up(rim[0][1]), rim[0][1]], [rim[2][0], up(rim[2][1]), rim[2][1]], [rim[3][0], up(rim[3][1]), rim[3][1]], c(STEEL, 1.2));
      const bed = rim.map(([u, v]): number[] => [cx + (u - cx) * 0.88, up(v) + 0.006, z + d + (v - z - d) * 0.88]);
      o.tri(bed[0]!, bed[1]!, bed[2]!, c(b, 0.85));
      o.tri(bed[0]!, bed[2]!, bed[3]!, c(b, 0.85));
      for (let q = 0; q < 20; q++) {
        const [u, v] = [((q % 5) - 2) / 2.5, (Math.floor(q / 5) - 1.5) / 2];
        const t = hash01(q * 7 + i * 31 + j * 131, 6821);
        const [px, pz, s] = [cx + u * hw * 0.78, z + d + v * hd * 0.8, 0.026];
        const h = up(pz) + 0.02 + 0.04 * (1 - (u * u + v * v) / 1.9) + t * 0.012;
        const e = t * 6;
        const f = (g: number, m: number): number[] => [px + Math.cos(e + g) * s, h + m, pz + Math.sin(e + g) * s];
        o.tri(f(0, 0.006), f(-2.1, -0.006), f(-4.2, 0.002), c(q % 3 ? a : b, 0.85 + 0.35 * t));
      }
    }
    o.put(k);
  });
  k.afar(() => {
    for (let i = 0; i < n; i++) k.box('shop', x - w / 2 + (i + 0.5) * each, y, z, each - 0.01, 0.17, 0.42, SALAD[(i * 2 + seed) % SALAD.length]![0], 0, shade);
  });
}

/** Flat loaves in a pile. */
export function flatbreads(k: Kit, shade: Shade, x: number, y: number, z: number): void {
  const by = shade(new THREE.Vector3(x, y, z), UP);
  k.fine(() => {
    const o = new Faces();
    for (let i = 0; i < 7; i++) {
      const [u, v, t] = [(hash01(i, 6822) - 0.5) * 0.03, (hash01(i, 6823) - 0.5) * 0.03, by * (0.92 + 0.2 * hash01(i, 6824))];
      const f = y + i * 0.017;
      o.turned(x + u, z + v, [[0.12, f, col(0xb88a50, t * 0.7)], [0.13, f + 0.009, col(0xe0b878, t)], [0.12, f + 0.017, col(0xf0d4a0, t)], [0, f + 0.019, col(0xe8c88c, t)]], 14);
    }
    for (let i = 0; i < 8; i++) {
      const [a, r] = [i * 2.4, 0.02 + 0.011 * i];
      o.turned(x + Math.cos(a) * r, z + Math.sin(a) * r, [[0.012, y + 0.1213, col(0x9a5c24, by)], [0, y + 0.1222, col(0x8a4a1c, by)]], 6);
    }
    o.put(k);
  });
  k.afar(() => k.box('shop', x, y, z, 0.22, 0.12, 0.22, 0xe0b878, 0, shade));
}

/** A tray of beaten copper on a wall, `r` across its half: rings, and a star in the middle. */
export function tray(k: Kit, r: number, tone = 1): void {
  k.fine(() => {
    const o = new Faces();
    const N = 24;
    const rings: readonly (readonly [number, number, number])[] = [[1, 0.006, 0.6], [0.985, 0.022, 1.35], [0.86, 0.012, 0.8], [0.84, 0.014, 1.1], [0.5, 0.01, 0.92], [0.48, 0.013, 1.2], [0, 0.011, 1]];
    for (let q = 1; q < rings.length; q++) for (let i = 0; i < N; i++) {
      const at = (e: number, j: number): [number[], THREE.Color] => {
        const [a, [s, z, t]] = [(j / N) * Math.PI * 2, rings[e]!];
        // (Bright where it faces the lamps.)
        return [[Math.cos(a) * s * r, Math.sin(a) * s * r, z], col(COPPER, tone * t * (0.85 + 0.35 * Math.sin(a * 2 + 0.6) ** 2))];
      };
      const [[a, ca], [b, cb], [d, cd], [e, ce]] = [at(q - 1, i), at(q - 1, i + 1), at(q, i + 1), at(q, i)];
      o.tri(a, b, d, ca, cb, cd);
      if (rings[q]![0] > 0) o.tri(a, d, e, ca, cd, ce);
    }
    for (let i = 0; i < 12; i++) {
      const p = (t: number, s: number): number[] => [Math.cos(((i + t) / 12) * Math.PI * 2) * s * r, Math.sin(((i + t) / 12) * Math.PI * 2) * s * r, 0.0155];
      o.tri(p(0, 0.53), p(1, 0.53), p(0.5, 0.8), col(0x8a4420, tone * 0.95));
      o.tri(p(0, 0.1), p(0.5, 0.44), p(-0.5, 0.44), col(i % 2 ? 0x8a4420 : 0xe8a868, tone));
    }
    o.put(k);
  });
}
