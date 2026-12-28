import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { type Room, spots } from './taproom';
import { STEEL } from './trades';

/**
 * GFX-MAP, step 687: the counter under the roast ducks. It was a red box with a white slab on it and eight cubes to a dish. It is
 * lacquer with a gilt key along it, a steel top with a rail to catch the drips, and what a cook puts there: a block with
 * the chopper in it, duck carved and laid out again, pork with its crackling, sauces in tins.
 */
export const BAR = { top: 0.96, front: -0.1, back: -0.74, place: 0.6 } as const;
const [LACQUER, GILT, CHINA] = [0x7a1c18, 0xd6a840, 0xf1efe6] as const;
type Tone = (hex: number, by?: number) => THREE.Color;
type Put = (u: number, up: number, v: number) => number[];

/** A frame on the counter: u across, v towards the street, turned by `yaw` about (x, z). */
const frame = (x: number, z: number, yaw = 0): Put => {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return (u, up, v) => [x + u * c + v * s, BAR.top + up, z - u * s + v * c];
};
const quad = (o: Faces, a: number[], b: number[], c: number[], d: number[], lo: THREE.Color, hi = lo): void => {
  o.tri(a, b, c, lo, lo, hi);
  o.tri(a, c, d, lo, hi, hi);
};
/** A slab: w across, h up, d deep, its foot at (u, up, v) of the frame; what it is on top, at the front and at its sides. */
function slab(o: Faces, at: Put, u: number, up: number, v: number, w: number, h: number, d: number, top: THREE.Color, lo: THREE.Color, hi: THREE.Color, side: THREE.Color, tip = 0, ends = 3): void {
  const [a, b, f, r] = [u - w / 2, u + w / 2, v + d / 2, v - d / 2];
  quad(o, at(a, up, f), at(b, up, f), at(b, up + h, f), at(a, up + h, f), lo, hi);
  quad(o, at(a, up + h, f), at(b, up + h, f), at(b, up + h + tip, r), at(a, up + h + tip, r), top);
  // (`ends`: its left, its right, both, or neither where the next slice hides them.)
  for (const [i, s] of [a, b].entries()) if (ends & (1 << i)) quad(o, at(s, up, r), at(s, up, f), at(s, up + h, f), at(s, up + h + tip, r), side);
}
/** An oval dish. */
const dish = (o: Faces, c: Tone, x: number, z: number, r: number, sx: number): void =>
  o.turned(x, z, [[r * 0.7, BAR.top, c(CHINA, 0.55)], [r, BAR.top + 0.02, c(CHINA, 0.9)], [r * 0.95, BAR.top + 0.021, c(0x35598f)], [r * 0.88, BAR.top + 0.016, c(CHINA)], [0, BAR.top + 0.01, c(CHINA, 0.9)]], 14, sx, 1);

const DISHES: readonly ((o: Faces, c: Tone, k: Kit, x: number, z: number, n: number) => void)[] = [
  // Duck, carved across and put together again, on leaves.
  (o, c, _k, x, z, n) => {
    dish(o, c, x, z, 0.17, 1.4);
    const at = frame(x, z, 0.12);
    for (let i = 0; i < 6; i++) slab(o, at, -0.17 + i * 0.068, 0.012, 0.09 - (i % 2) * 0.03, 0.075, 0.012, 0.06, c(i % 2 ? 0x6f9a3a : 0x86ac48), c(0x4a6a28), c(0x6f9a3a), c(0x4a6a28), 0.012, 0);
    for (const row of [0, 1]) for (let i = 0; i < 8; i++) {
      const v = 0.035 - row * 0.085;
      const by = 0.9 + 0.3 * hash01(n * 11 + i + row * 9, 687);
      slab(o, at, -0.16 + i * 0.046, 0.022, v, 0.039, 0.036 + 0.01 * Math.sin((i / 7) * Math.PI), 0.078, c([0xa84a18, 0x8f3a12][(i + row) % 2]!, by), c(0xe8c8a4, 0.85), c(0xb8683a), c(0xd8ac84, 0.7), 0.008, i ? (i === 7 ? 2 : 0) : 1);
    }
  },
  // A side of pork on its board, its crackling scored, and what was cut from it.
  (o, c, _k, x, z, n) => {
    const at = frame(x, z, -0.08);
    slab(o, at, 0, 0, 0, 0.5, 0.022, 0.3, c(0xb88a54), c(0x8a6236), c(0xa87a48), c(0x7a5430));
    const [w, u] = [0.24, -0.11];
    for (const [j, hex] of ([0xc88a68, 0xf0dcc4, 0xb87454, 0xf2e2cc] as const).entries()) slab(o, at, u, 0.022 + j * 0.024, -0.01, w, 0.024, 0.2, c(hex), c(hex, 0.86), c(hex), c(hex, 0.72));
    for (let i = 0; i < 9; i++) slab(o, at, u - w / 2 + 0.0135 + i * 0.0267, 0.118, -0.01, 0.024, 0.012, 0.2, c([0xe0a040, 0xcc8428, 0xeab458][(i + n) % 3]!), c(0xa86420), c(0xe0a040), c(0xa86420), 0.003 * (i % 2), i ? (i === 8 ? 2 : 0) : 1);
    for (let i = 0; i < 4; i++) {
      const [pu, pv, a] = [0.07 + (i % 2) * 0.085, 0.06 - (i >> 1) * 0.11, 0.022];
      slab(o, at, pu, a, pv, 0.045, 0.03, 0.075, c(0xf0dcc4), c(0xc88a68), c(0xf0dcc4), c(0xc88a68, 0.8));
      slab(o, at, pu, a + 0.03, pv, 0.045, 0.026, 0.075, c(0xd8942e), c(0xb87454), c(0xe0a040), c(0xa86420), 0.004);
    }
  },
  // Red pork in slices on rice, twice.
  (o, c, _k, x, z, n) => {
    for (const s of [-1, 1]) {
      const [px, pz] = [x + s * 0.135, z + s * 0.03];
      o.turned(px, pz, [[0.05, BAR.top, c(CHINA, 0.6)], [0.115, BAR.top + 0.05, c(0x35598f)], [0.12, BAR.top + 0.062, c(CHINA)], [0.108, BAR.top + 0.056, c(0xf8f4e8, 0.85)], [0.05, BAR.top + 0.078, c(0xfbf8ee)], [0, BAR.top + 0.084, c(0xfffcf4)]], 11);
      const at = frame(px, pz, s * 0.3);
      for (let i = 0; i < 6; i++) slab(o, at, -0.062 + i * 0.024, 0.072 + 0.006 * Math.sin(i * 0.6), 0.012, 0.018, 0.022, 0.088, c(0xb02a1c, 0.9 + 0.3 * hash01(n + i, 688)), c(0xd87a5a), c(0x8a1c14), c(0xd06a4a, 0.8), 0.01);
      for (let i = 0; i < 3; i++) slab(o, at, -0.03 + i * 0.03, 0.068, -0.062, 0.022, 0.014, 0.05, c(0x4f8a34), c(0x3a6a24), c(0x5f9a40), c(0x3a6a24), 0, 0);
    }
  },
  // Sauces in their tins, a ladle in each; spoons in a mug.
  (o, c, k, x, z) => {
    for (const [i, hex] of ([0x5a1c10, 0xc8641c, 0x2a1410] as const).entries()) {
      const px = x - 0.18 + i * 0.16;
      o.turned(px, z - 0.02, [[0.064, BAR.top, c(STEEL, 0.5)], [0.068, BAR.top + 0.1, c(STEEL, 1.05)], [0.072, BAR.top + 0.104, c(0xf4f7fa)], [0.063, BAR.top + 0.1, c(STEEL, 0.6)], [0.062, BAR.top + 0.08, c(hex)], [0, BAR.top + 0.082, c(hex, 1.5)]], 10);
      o.stick([px + 0.02, BAR.top + 0.085, z - 0.03], [px + 0.075, BAR.top + 0.24, z - 0.075], 0.009, c(STEEL, 1.1));
    }
    k.tube('shop', x + 0.25, BAR.top, z - 0.14, 0.036, 0.04, 0.11, 0x35598f, 9, true);
    for (let i = 0; i < 7; i++) o.stick([x + 0.25 + Math.cos(i) * 0.015, BAR.top + 0.03, z - 0.14 + Math.sin(i) * 0.015], [x + 0.25 + Math.cos(i * 2.2) * 0.035, BAR.top + 0.23, z - 0.14 + Math.sin(i * 2.2) * 0.025], 0.006, c(0x9a2c1c));
  },
];

export function roastBar(k: Kit, q: Room): void {
  const places = spots(q, BAR.place, BAR.place / 2);
  const by = q.shade(new THREE.Vector3((q.x0 + q.x1) / 2, BAR.top, -0.4), new THREE.Vector3(0, 0.2, 0.9));
  const c: Tone = (hex, t = 1) => col(hex, t * by);
  const { top, front, back, place } = BAR;
  for (const side of [places.filter((x) => x < q.d0), places.filter((x) => x > q.d1)]) {
    if (!side.length) continue;
    const [a, b] = [side[0]! - place / 2, side[side.length - 1]! + place / 2];
    const o = new Faces();
    const f = front - 0.03;
    quad(o, [a, 0.02, f], [b, 0.02, f], [b, top - 0.04, f], [a, top - 0.04, f], c(LACQUER, 0.5), c(LACQUER, 1.25));
    for (const x of [a, b]) quad(o, [x, 0.02, f], [x, 0.02, back], [x, top, back], [x, top, f], c(LACQUER, 0.5), c(LACQUER, 0.9));
    // The steel: its lip, its top in strips with a soft light on it, a rail at the front of it.
    quad(o, [a, top - 0.04, front], [b, top - 0.04, front], [b, top, front], [a, top, front], c(STEEL, 0.55), c(0xf4f7fa, 1.05));
    const n = Math.max(2, Math.round((b - a) / 0.3));
    const sheen = (i: number, j: number): THREE.Color => c(0xc2c6ca, 0.8 + 0.22 * Math.sin(i * 1.7 + j) ** 2);
    for (let i = 0; i < n; i++) {
      const [u, v] = [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n];
      o.tri([u, top, front], [v, top, front], [v, top, back], sheen(i, 0), sheen(i + 1, 0), sheen(i + 1, 1));
      o.tri([u, top, front], [v, top, back], [u, top, back], sheen(i, 0), sheen(i + 1, 1), sheen(i, 1));
    }
    o.put(k);
    // A key pattern in gilt between two lines.
    k.fine(() => {
      const g = new Faces();
      const z = f + 0.003;
      const y = top - 0.2;
      for (const v of [y - 0.03, y + 0.12]) g.quad(a, v, b, v + 0.008, z, c(GILT));
      const m = Math.max(1, Math.floor((b - a - 0.04) / 0.13));
      const t = 0.011;
      for (let i = 0; i < m; i++) {
        const u = a + ((b - a) * (i + 0.5)) / m - 0.05;
        for (const [u0, v0, u1, v1] of [[0, 0, t, 0.1], [0, 0.1 - t, 0.1, 0.1], [0.1 - t, 0.024, 0.1, 0.1], [0.032, 0.024, 0.1, 0.024 + t], [0.032, 0.024, 0.032 + t, 0.068]] as const) g.quad(u + u0, y + v0, u + u1, y + v1, z, c(GILT, 0.95));
      }
      g.put(k);
    });
  }
  for (const [i, x] of places.entries()) {
    const z = -0.42;
    if (i === 0) {
      // The block, ringed where it was a tree, darker where it is wet; the chopper struck into it.
      k.fine(() => {
        const o = new Faces();
        o.turned(x, z, [[0.205, top, c(0x7a5430)], [0.212, top + 0.05, c(0xa87a48)], [0.205, top + 0.1, c(0xb88a54)], [0.16, top + 0.102, c(0xd0a468)], [0.155, top + 0.1022, c(0xa87a48)], [0.11, top + 0.1024, c(0xc89a60)], [0.105, top + 0.1026, c(0x9a6c40)], [0, top + 0.103, c(0xb88a54)]], 15);
        const at = frame(x + 0.03, z, 0.5);
        const blade = [at(-0.1, 0.095, 0), at(0.09, 0.112, 0), at(0.09, 0.2, 0), at(-0.1, 0.215, 0)] as const;
        quad(o, blade[0], blade[1], blade[2], blade[3], c(0xe8ecee), c(0x8a9096));
        o.stick(at(0.09, 0.17, 0), at(0.21, 0.2, 0), 0.026, c(0x3a2416));
        for (let j = 0; j < 4; j++) slab(o, frame(x - 0.09, z + 0.07, 0.7), -0.05 + j * 0.034, 0.103, 0, 0.028, 0.028, 0.06, c(0xa84a18), c(0xe8c8a4), c(0xb8683a), c(0xd8ac84, 0.8), 0.006);
        o.put(k);
      });
      k.afar(() => k.tube('shop', x, top, z, 0.2, 0.2, 0.1, 0xb88a54, 12));
      continue;
    }
    k.fine(() => {
      const o = new Faces();
      DISHES[(i - 1 + (q.look % 4)) % DISHES.length]!(o, c, k, x, z, i + (q.look % 13));
      o.put(k);
    });
    k.afar(() => k.box('shop', x, top, z, 0.4, 0.06, 0.24, [0xb5642a, 0xd8a878, 0x9a3c14][i % 3]!, 0, q.shade));
  }
  // Two lamps to keep it hot, their light the colour of the ducks.
  for (const side of [[q.x0, q.d0], [q.d1, q.x1]] as const) {
    if (side[1] - side[0] < 1.2) continue;
    const x = (side[0] + side[1]) / 2;
    k.box('shop', x, 2.4, -0.34, side[1] - side[0] - 0.3, 0.05, 0.12, 0x9a9ea0, 0, q.shade);
    k.box('bulb', x, 2.392, -0.34, side[1] - side[0] - 0.4, 0.008, 0.05, 0xff9a4a);
  }
}
