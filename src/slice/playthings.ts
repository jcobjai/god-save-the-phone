import * as THREE from 'three';
import { TOYS, beachBall, toyFace } from './toyBoxes';
import type { Kit } from './kit';
import { type Room, spots } from './taproom';
import { toyCounter } from './toyCounter';
import { tools } from './trades';

/**
 * GFX-MAP, step 419: the toy shop. Its window held white blocks with balls on them. Now each bay is a scene: a railway round a hill,
 * a fort and its guard, a rocking horse, bears at tea, a dolls' house with its front off; biplanes overhead, and boxes behind.
 */
const BRIGHTS = [0xc83028, 0x2f63b8, 0xe0b23a, 0x3a8a48, 0xd86a28, 0x7a48a8] as const;
type V3 = readonly [number, number, number];
type Scene = (k: Kit, lot: number) => void;

const box = (k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, c: number): void => k.box('shop', x, y, z, w, h, d, c);
/** A ball drawn out: `at` its middle, `r` its three half sizes. */
function lump(k: Kit, at: V3, r: V3, c: number, n = 14, roll = 0): void {
  const s = k.lean ? Math.max(6, Math.round(n * 0.6)) : n;
  const g = new THREE.SphereGeometry(1, s, Math.max(4, Math.round(s * 0.6))).scale(...r);
  if (roll) g.rotateZ(roll);
  // Lit from the street and from above, as nothing else in a shop is.
  k.add('shop', g.translate(...at), c, (_, m) => 0.74 + 0.16 * m.y + 0.14 * Math.max(0, m.z));
}
const drum = (k: Kit, x: number, y: number, z: number, r: number, h: number, c: number, n = 12): void => {
  k.tube('shop', x, y, z, r, r, h, c, n);
  for (const e of [0, h - 0.012]) k.tube('shop', x, y + e, z, r * 1.05, r * 1.05, 0.014, 0xe9d9a0, n);
};

function bear(k: Kit, x: number, y: number, z: number, c: number, s: number, yaw: number): void {
  k.move(x, y, z, () => {
    const pale = 0xe2c79a;
    lump(k, [0, 0.17 * s, 0], [0.13 * s, 0.17 * s, 0.12 * s], c, 18);
    lump(k, [0, 0.16 * s, 0.05 * s], [0.085 * s, 0.115 * s, 0.085 * s], pale, 12);
    lump(k, [0, 0.42 * s, 0], [0.12 * s, 0.11 * s, 0.11 * s], c, 18);
    lump(k, [0, 0.39 * s, 0.095 * s], [0.052 * s, 0.042 * s, 0.045 * s], pale, 10);
    for (const e of [-1, 1]) {
      lump(k, [e * 0.095 * s, 0.515 * s, 0], [0.042 * s, 0.042 * s, 0.02 * s], c, 10);
      lump(k, [e * 0.145 * s, 0.24 * s, 0.05 * s], [0.045 * s, 0.1 * s, 0.045 * s], c, 10, e * 0.7);
      lump(k, [e * 0.085 * s, 0.05 * s, 0.13 * s], [0.052 * s, 0.05 * s, 0.11 * s], c, 10);
      lump(k, [e * 0.085 * s, 0.055 * s, 0.232 * s], [0.036 * s, 0.038 * s, 0.012 * s], pale, 8);
      k.fine(() => lump(k, [e * 0.042 * s, 0.445 * s, 0.1 * s], [0.012 * s, 0.013 * s, 0.01 * s], 0x17130f, 6));
    }
    k.fine(() => {
      lump(k, [0, 0.405 * s, 0.14 * s], [0.017 * s, 0.012 * s, 0.01 * s], 0x17130f, 6);
      for (const e of [-1, 1]) lump(k, [e * 0.04 * s, 0.315 * s, 0.105 * s], [0.036 * s, 0.022 * s, 0.014 * s], 0xb8262a, 6);
    });
  }, yaw);
}

/** One of the Guard, `h` high, in a bearskin. */
function soldier(k: Kit, x: number, y: number, z: number, h: number): void {
  const u = h / 10;
  for (const e of [-1, 1]) k.tube('shop', x + e * u * 0.55, y, z, u * 0.42, u * 0.5, u * 3.8, 0x1a2238, 8);
  k.tube('shop', x, y + u * 3.7, z, u * 1.05, u * 1.2, u * 3, 0xb8241f, 10);
  box(k, x, y + u * 4.2, z + u * 1.02, u * 1.9, u * 0.35, u * 0.12, 0xeeeade);
  for (const e of [-1, 1]) k.tube('shop', x + e * u * 1.45, y + u * 3.6, z, u * 0.36, u * 0.42, u * 2.9, 0xb8241f, 8);
  lump(k, [x, y + u * 7.35, z], [u * 0.72, u * 0.75, u * 0.72], 0xd9a884, 10);
  lump(k, [x, y + u * 8.75, z - u * 0.05], [u * 0.95, u * 1.3, u * 0.95], 0x16161a, 12);
  k.rod('shop', [x + u * 1.6, y + u * 3.6, z + u * 0.5], [x + u * 1.5, y + u * 9.4, z + u * 0.2], u * 0.14, 0x5a3a22, 6);
}

const plinth = (k: Kit, w: number, h: number, d: number, c: number): void => {
  box(k, 0, 0, 0, w, h - 0.03, d - 0.04, c);
  box(k, 0, h - 0.03, 0, w + 0.02, 0.03, d, 0xe9dfc4);
};

const railway: Scene = (k, lot) => {
  plinth(k, 1.44, 0.42, 0.7, 0x7a2222);
  const y = 0.42;
  box(k, 0, y, 0, 1.42, 0.02, 0.68, 0x5f8a44);
  // An oval with straights: `t` once round.
  const [R, S] = [0.25, 0.4];
  const round = 2 * Math.PI * R + 4 * S;
  const on = (t: number, r = R): readonly [number, number, number] => {
    let d = (((t % 1) + 1) % 1) * round;
    if (d < 2 * S) return [-S + d, r, 0];
    d -= 2 * S;
    if (d < Math.PI * R) return [S + Math.sin(d / R) * r, Math.cos(d / R) * r, d / R];
    d -= Math.PI * R;
    if (d < 2 * S) return [S - d, -r, Math.PI];
    d -= 2 * S;
    return [-S - Math.sin(d / R) * r, -Math.cos(d / R) * r, Math.PI + d / R];
  };
  const n = 34;
  for (let i = 0; i < n; i++) {
    const [x, z, a] = on(i / n);
    k.move(x, y + 0.02, z, () => box(k, 0, 0, 0, 0.026, 0.008, 0.11, 0x5a3e28), a);
    for (const r of [R - 0.033, R + 0.033]) {
      const [p, q] = [on(i / n, r), on((i + 1) / n, r)];
      k.rod('shop', [p[0], y + 0.034, p[1]], [q[0], y + 0.034, q[1]], 0.005, 0xb8bcc0, 4);
    }
  }
  const cars = [0x1f6a3c, 0x8a1f24, 0x8a1f24, 0xe0b23a];
  const at = 0.12 + (lot % 5) * 0.03;
  cars.forEach((c, i) => {
    const [x, z, a] = on(at - i * 0.073);
    k.move(x, y + 0.04, z, () => {
      for (const u of [-0.045, 0.045]) for (const e of [-1, 1]) lump(k, [u, 0.018, e * 0.036], [0.02, 0.02, 0.006], 0x1a1a1c, 8);
      if (i > 0) {
        box(k, 0, 0.022, 0, 0.145, 0.075, 0.074, c);
        box(k, 0, 0.097, 0, 0.152, 0.012, 0.08, 0xe9dfc4);
        k.fine(() => { for (const e of [-1, 1]) for (let j = -1; j < 2; j++) box(k, j * 0.042, 0.056, e * 0.0375, 0.026, 0.028, 0.002, 0xf6e3a8); });
        return;
      }
      box(k, 0, 0.02, 0, 0.16, 0.018, 0.07, 0x17171a);
      k.move(0.025, 0.074, 0, () => k.tube('shop', 0, -0.05, 0, 0.032, 0.032, 0.1, c, 12), 0, 0, Math.PI / 2);
      box(k, -0.05, 0.036, 0, 0.05, 0.085, 0.076, c);
      box(k, -0.05, 0.121, 0, 0.066, 0.008, 0.088, 0x17171a);
      k.tube('shop', 0.055, 0.1, 0, 0.009, 0.014, 0.045, 0x17171a, 8);
      lump(k, [0.02, 0.108, 0], [0.013, 0.014, 0.013], 0xd6a83a, 8);
    }, a);
  });
  // The hill inside, with a windmill and trees; a station.
  lump(k, [-0.14, y + 0.02, 0], [0.24, 0.16, 0.14], 0x4f7a3a, 16);
  k.tube('shop', -0.16, y + 0.15, 0, 0.05, 0.034, 0.16, 0xe9e2d0, 10);
  k.tube('shop', -0.16, y + 0.31, 0, 0.042, 0.004, 0.045, 0x9a3a2a, 10);
  // Its sails go round (step 421).
  k.turning(-0.16, y + 0.29, () => {
    for (let i = 0; i < 4; i++) k.add('turn', new THREE.PlaneGeometry(0.032, 0.125).translate(0.008, 0.072, 0).rotateZ((i * Math.PI) / 2 + 0.3).translate(-0.16, y + 0.29, 0.05), 0xb8262a);
  });
  k.tube('shop', -0.16, y + 0.28, 0.045, 0.008, 0.008, 0.02, 0x3a3026, 6);
  box(k, 0.26, y + 0.02, 0.02, 0.24, 0.02, 0.09, 0xb8b0a0);
  box(k, 0.26, y + 0.04, -0.005, 0.15, 0.07, 0.05, 0xb5623c);
  box(k, 0.26, y + 0.11, 0.005, 0.19, 0.012, 0.085, 0x2f4f3a);
  for (const [x, z] of [[-0.62, 0.26], [0.63, -0.27], [-0.63, -0.28], [0.62, 0.27], [0.06, 0.09]] as const) {
    k.tube('shop', x, y + 0.02, z, 0.007, 0.007, 0.04, 0x5a3e28, 5);
    k.tube('shop', x, y + 0.05, z, 0.002, 0.042, 0.13, 0x2f5a30, 8);
  }
};

const fort: Scene = (k) => {
  plinth(k, 1.4, 0.34, 0.7, 0x24406a);
  const y = 0.34;
  const S = 0xb7a98a;
  for (const [x, z, h] of [[-0.5, -0.2, 0.62], [0.5, -0.2, 0.62], [-0.5, 0.16, 0.44], [0.5, 0.16, 0.44]] as const) {
    k.tube('shop', x, y, z, 0.105, 0.12, h, S, 14);
    k.tube('shop', x, y + h, z, 0.125, 0.125, 0.03, 0xa89a7c, 14);
    for (let i = 0; i < 6; i++) k.move(x + Math.sin(i * 1.047) * 0.108, y + h + 0.03, z + Math.cos(i * 1.047) * 0.108, () => box(k, 0, 0, 0, 0.055, 0.045, 0.03, S), i * 1.047);
    box(k, x, y + h * 0.6, z + 0.108, 0.022, 0.1, 0.016, 0x2a2620);
  }
  const wall = (x: number, z: number, w: number, d: number, h: number): void => {
    box(k, x, y, z, w, h, d, S);
    const [m, L] = [Math.max(w, d), Math.max(w, d)];
    for (let u = -m / 2 + 0.05; u < L / 2; u += 0.1) box(k, x + (w > d ? u : 0), y + h, z + (w > d ? 0 : u), w > d ? 0.05 : d, 0.04, w > d ? d : 0.05, S);
  };
  wall(-0.29, 0.16, 0.26, 0.05, 0.28);
  wall(0.29, 0.16, 0.26, 0.05, 0.28);
  wall(0, -0.2, 0.84, 0.05, 0.36);
  for (const e of [-0.5, 0.5]) wall(e, -0.02, 0.05, 0.2, 0.28);
  // The gate, its door let down as a bridge.
  box(k, 0, y + 0.24, 0.16, 0.34, 0.1, 0.07, S);
  for (const e of [-1, 1]) box(k, e * 0.15, y, 0.16, 0.04, 0.26, 0.07, S);
  box(k, 0, y + 0.004, 0.265, 0.24, 0.012, 0.16, 0x6a4628);
  box(k, 0, y, -0.12, 0.26, 0.5, 0.12, 0xa89a7c);
  k.rod('shop', [0, y + 0.5, -0.12], [0, y + 0.86, -0.12], 0.006, 0xe9dfc4, 5);
  k.poly('shop', [[0.006, y + 0.85, -0.12], [0.006, y + 0.72, -0.12], [0.2, y + 0.74, -0.1], [0.2, y + 0.87, -0.1]], 0xb8241f);
  for (const x of [-0.36, -0.24, 0.24, 0.36]) soldier(k, x, y, 0.285, 0.2);
  for (const x of [-0.3, 0.3]) soldier(k, x, y + 0.28, 0.15, 0.17);
};

const horse: Scene = (k, lot) => {
  const C = [0xc9c4b8, 0x8a5a38, 0xe4ddcc][lot % 3]!;
  const M = [0x4a4640, 0x2a1c14, 0x8a6a48][lot % 3]!;
  // Rockers, bent; the horse on them.
  for (const z of [-0.15, 0.15]) {
    const p = (t: number): V3 => [t * 0.7, 0.045 + t * t * 0.17, z];
    for (let i = -6; i < 6; i++) k.rod('shop', p(i / 6), p((i + 1) / 6), 0.02, 0x9a2222, 6);
    for (const [fx, tx] of [[0.42, 0.24], [-0.44, -0.24]] as const) k.rod('shop', [fx, 0.11, z], [tx, 0.52, z * 0.75], 0.03, C, 8);
  }
  for (const x of [-0.5, 0, 0.5]) k.rod('shop', [x, 0.05 + x * x * 0.32, -0.16], [x, 0.05 + x * x * 0.32, 0.16], 0.015, 0x9a2222, 6);
  lump(k, [0, 0.61, 0], [0.36, 0.145, 0.13], C, 20);
  lump(k, [0.25, 0.63, 0], [0.13, 0.16, 0.12], C, 14);
  lump(k, [-0.25, 0.62, 0], [0.14, 0.155, 0.13], C, 14);
  lump(k, [0.37, 0.83, 0], [0.085, 0.22, 0.065], C, 14, -0.5);
  lump(k, [0.53, 0.98, 0], [0.145, 0.062, 0.052], C, 14, -0.55);
  lump(k, [0.62, 0.92, 0], [0.05, 0.045, 0.042], M, 10);
  for (const e of [-1, 1]) {
    lump(k, [0.44, 1.09, e * 0.034], [0.018, 0.045, 0.014], C, 6);
    k.fine(() => lump(k, [0.52, 1.015, e * 0.05], [0.014, 0.014, 0.006], 0x14100c, 6));
  }
  for (let i = 0; i < 6; i++) lump(k, [0.4 - i * 0.034, 1.07 - i * 0.062, 0], [0.045, 0.05, 0.03], M, 8);
  k.rod('shop', [-0.37, 0.68, 0], [-0.52, 0.4, 0], 0.035, M, 8);
  lump(k, [-0.02, 0.735, 0], [0.15, 0.045, 0.125], 0x9a2222, 14);
  lump(k, [-0.15, 0.775, 0], [0.03, 0.05, 0.09], 0x7a1a1a, 10);
  k.rod('shop', [0.6, 0.93, 0.05], [0.12, 0.78, 0.09], 0.008, 0x3a2416, 5);
};

const teaParty: Scene = (k, lot) => {
  plinth(k, 1.42, 0.26, 0.72, 0x3a6a5a);
  const y = 0.26;
  k.tube('shop', 0, y, 0.08, 0.05, 0.03, 0.2, 0xe9dfc4, 8);
  k.tube('shop', 0, y + 0.2, 0.08, 0.24, 0.24, 0.02, 0xf2eee2, 20);
  const C = [0xa8703a, 0x7a4e2e, 0xd8bb88, 0x5a4a40];
  bear(k, -0.47, y, -0.02, C[lot % 4]!, 1.05, 0.75);
  bear(k, 0.47, y, -0.02, C[(lot + 1) % 4]!, 1, -0.75);
  box(k, 0, y, -0.24, 0.3, 0.14, 0.2, 0xc83028);
  bear(k, 0, y + 0.14, -0.24, C[(lot + 2) % 4]!, 1.15, 0);
  // The pot, cups, a cake with a cherry; a crown on the one at the head.
  lump(k, [0.03, y + 0.275, 0.07], [0.06, 0.052, 0.06], 0x2f63b8, 12);
  k.rod('shop', [0.075, y + 0.265, 0.09], [0.135, y + 0.31, 0.11], 0.011, 0x2f63b8, 6);
  for (const [x, z] of [[-0.14, 0.12], [0.16, -0.01], [0.02, 0.23]] as const) {
    k.tube('shop', x, y + 0.22, z, 0.04, 0.04, 0.005, 0xf6f2e6, 10);
    k.tube('shop', x, y + 0.225, z, 0.026, 0.016, 0.032, 0xe9b0b8, 10);
  }
  k.tube('shop', -0.08, y + 0.22, 0.02, 0.055, 0.055, 0.05, 0xf0cfd4, 12);
  lump(k, [-0.08, y + 0.28, 0.02], [0.013, 0.013, 0.013], 0xb8241f, 6);
  k.tube('shop', 0, y + 0.14 + 0.585, -0.24, 0.066, 0.056, 0.03, 0xd6a83a, 12);
  for (let i = 0; i < 6; i++) k.tube('shop', Math.sin(i * 1.047) * 0.06, y + 0.14 + 0.61, -0.24 + Math.cos(i * 1.047) * 0.06, 0.001, 0.016, 0.035, 0xd6a83a, 5);
};

const house: Scene = (k, lot) => {
  plinth(k, 1.2, 0.3, 0.6, 0x6a4a7a);
  const y = 0.3;
  const wall = [0xe6c8c0, 0xc8d6dc, 0xe8dfb8][lot % 3]!;
  const [W, H, D] = [0.92, 0.3, 0.32];
  box(k, 0, y, -D / 2 - 0.02, W, H * 3, 0.02, wall);
  for (const x of [-W / 2, 0, W / 2]) box(k, x, y, 0, 0.022, H * 2 + (x === 0 ? 0 : 0.0), D, 0xf4efe2);
  for (let f = 0; f < 3; f++) box(k, 0, y + f * H, 0, W + 0.03, 0.02, D + 0.02, 0xb08a5a);
  const papers = [0x9ab8a0, 0xd8a0a0, 0xa8b4d8, 0xe0c878];
  for (let i = 0; i < 4; i++) {
    const [x, b] = [i % 2 ? W / 4 : -W / 4, y + Math.floor(i / 2) * H + 0.02];
    box(k, x, b, -D / 2 + 0.002, W / 2 - 0.03, H - 0.03, 0.006, papers[(i + lot) % 4]!);
    box(k, x + 0.09, b + 0.13, -D / 2 + 0.008, 0.08, 0.1, 0.006, 0xf6f6ee);
    // A bed, a table and chairs, a stove, a bath.
    if (i === 0) { box(k, x, b + 0.07, 0, 0.17, 0.01, 0.11, 0x6a4426); for (const e of [-0.07, 0.07]) box(k, x + e, b, 0, 0.012, 0.07, 0.09, 0x6a4426); for (const e of [-0.13, 0.13]) { box(k, x + e, b, 0, 0.05, 0.045, 0.05, 0xb8241f); box(k, x + e * 1.17, b, 0, 0.008, 0.11, 0.05, 0xb8241f); } }
    if (i === 1) { box(k, x - 0.1, b, -0.08, 0.11, 0.1, 0.09, 0x2a2a2e); box(k, x + 0.08, b, -0.09, 0.15, 0.19, 0.06, 0xe9dfc4); }
    if (i === 2) { box(k, x, b, -0.02, 0.2, 0.05, 0.14, 0xf2eee2); box(k, x - 0.1, b, -0.02, 0.012, 0.13, 0.15, 0x6a4426); box(k, x + 0.03, b + 0.05, -0.02, 0.14, 0.015, 0.15, 0x2f63b8); }
    if (i === 3) { lump(k, [x, b + 0.045, 0], [0.11, 0.045, 0.06], 0xf6f6f2, 12); box(k, x + 0.14, b, -0.09, 0.05, 0.09, 0.05, 0xf6f6f2); }
  }
  // The roof, and its front standing open at the side like a book.
  const [t, e] = [y + H * 2 + 0.01, y + H * 3 + 0.05];
  const z = D / 2 + 0.04;
  for (const s of [-1, 1]) {
    const q: V3[] = [[s * (W / 2 + 0.05), t, z], [s * 0.02, e, z], [s * 0.02, e, -z], [s * (W / 2 + 0.05), t, -z]];
    k.poly('shop', q, 0x5a4a4a);
    k.poly('shop', [...q].reverse(), 0x5a4a4a);
  }
  k.poly('shop', [[-W / 2, t, D / 2], [W / 2, t, D / 2], [0, e - 0.02, D / 2]], wall);
  k.tube('shop', 0, t + 0.1, D / 2 + 0.002, 0.045, 0.045, 0.004, 0xf6f6ee, 12);
  box(k, 0.24, t + 0.1, 0, 0.07, 0.26, 0.07, 0xa8553a);
};

/** Scenes for one bay, 1.45 m wide at most and 0.72 deep, about their middle. */
export const SCENES: readonly Scene[] = [railway, teaParty, fort, horse, house];

function biplane(k: Kit, x: number, y: number, z: number, c: number, yaw: number): void {
  k.rod('shop', [x, y + 0.1, z], [x, 2.98, z], 0.003, 0x3a3a3c, 4);
  k.move(x, y, z, () => {
    k.move(0, 0, 0, () => k.tube('shop', 0, -0.24, 0, 0.022, 0.05, 0.46, c, 10), 0, 0, Math.PI / 2);
    for (const e of [-0.03, 0.1]) box(k, -0.1, e, 0, 0.12, 0.01, 0.62, 0xf0e6cc);
    for (const s of [-1, 1]) for (const u of [-0.14, -0.06]) k.rod('shop', [u, -0.03, s * 0.24], [u, 0.1, s * 0.24], 0.005, 0x6a4426, 4);
    box(k, 0.2, 0.0, 0, 0.07, 0.01, 0.22, 0xf0e6cc);
    box(k, 0.21, 0, 0, 0.06, 0.1, 0.008, c);
    k.move(-0.245, 0, 0, () => box(k, 0, -0.13, 0, 0.008, 0.26, 0.026, 0x6a4426), 0, 0.5);
  }, yaw);
}

export function toyShop(k: Kit, q: Room): void {
  const { m, w, back, r, box: shaded, pick } = tools(k, q);
  if (q.depth > 1.35) spots(q, 1.62, 0.76).forEach((x, i) => k.move(x, 0, -0.52, () => SCENES[(i + q.look) % SCENES.length]!(k, q.look + i)));
  if (q.depth < 1.35) return;
  // Shelves behind: boxes with a window or a picture on them; bears, drums, balls and towers of bricks among them.
  const side = q.depth > 3 ? 0.42 : 0.12;
  const [a, b] = [q.x0 + side, q.x1 - side];
  for (let j = 0; j < 5; j++) {
    const y = 0.42 + j * 0.47;
    shaded((a + b) / 2, y - 0.03, back + 0.18, b - a, 0.03, 0.32, 0xe9dfc4);
    for (let x = a + 0.12; x < b - 0.2; ) {
      const lot = r.next();
      const u = 0.17 + r.next() * 0.2;
      if (x + u > b - 0.06) break;
      const c = pick(BRIGHTS);
      const mx = x + u / 2;
      if (lot < 0.72) {
        const h = 0.17 + r.next() * 0.2;
        shaded(mx, y, back + 0.18, u, h, 0.2, c);
        // Step 612: a picture of what is in it.
        toyFace(k, q.shade, r.int(TOYS), mx, y, back + 0.28, u, h, c);
      } else if (lot < 0.82) beachBall(k, q.shade, mx, y, back + 0.18, 0.1, Math.floor(lot * 1000));
      else if (lot < 0.9) drum(k, mx, y, back + 0.18, 0.09, 0.13, c);
      else k.fine(() => { for (let i = 0; i < 4; i++) shaded(mx + (r.next() - 0.5) * 0.02, y + i * 0.075, back + 0.18, 0.075, 0.073, 0.075, pick(BRIGHTS)); });
      x += u + 0.03 + r.next() * 0.05;
    }
  }
  spots(q, 2.4, 0.9).forEach((x, i) => { if (q.depth > 1.9) biplane(k, x, 2.25 - (i % 2) * 0.12, -Math.min(1.35, q.depth / 2), pick(BRIGHTS), 0.5 + i * 1.7); });
  if (q.depth < 2.8) return;
  // The counter and whoever keeps it, clear of the way in.
  const cx = w > 3.6 ? (m > (q.d0 + q.d1) / 2 ? q.x1 - 1.35 : q.x0 + 1.35) : m;
  toyCounter(k, q.shade, shaded, cx, back + 1.15, q.look);
  k.somebody(cx, 0, back + 0.66, 0, 0x2f4f6a, 0xc83028);
}
