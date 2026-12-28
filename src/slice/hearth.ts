import * as THREE from 'three';
import { steps, wash } from './afterDark';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 671: a restaurant's fire and its hatch (centrepiece.ts), which were a board with an arch cut from card on it, and
 * grey discs before white. Now the fire lights the plaster round it, the arch is of bricks that stand out from it, the wood has
 * bark and rings; the pans are metal, which is light along one line and dark across it.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const PLASTER = 0xdccdb2;
export interface At { x: number; z: number; w: number; wood: number; shade: Shade }

/** A flat round thing that looks at us: `rings` from the middle out as [radius, out from z, colour by angle]. */
function face(o: Faces, x: number, y: number, z: number, n: number, rings: readonly (readonly [number, number, (t: number) => THREE.Color])[], turn = 0): void {
  const at = (r: number, d: number, i: number): number[] => {
    const t = turn + (i / n) * Math.PI * 2;
    return [x + Math.cos(t) * r, y + Math.sin(t) * r, z + d];
  };
  const c = rings.map(([, , f]) => Array.from({ length: n + 1 }, (_, i) => f(turn + (i / n) * Math.PI * 2)));
  for (let i = 0; i < n; i++) {
    const [r0, d0] = rings[0]!;
    o.tri([x, y, z + d0], at(r0, d0, i), at(r0, d0, i + 1), c[0]![i]!, c[0]![i]!, c[0]![i + 1]!);
    for (let j = 1; j < rings.length; j++) {
      const [a, da] = rings[j - 1]!;
      const [b, db] = rings[j]!;
      o.tri(at(a, da, i), at(b, db, i), at(b, db, i + 1), c[j - 1]![i]!, c[j]![i]!, c[j]![i + 1]!);
      o.tri(at(a, da, i), at(b, db, i + 1), at(a, da, i + 1), c[j - 1]![i]!, c[j]![i + 1]!, c[j - 1]![i + 1]!);
    }
  }
}
/** What turned metal does with the light, by the angle. */
const spun = (hex: number, by: number) => (t: number): THREE.Color => col(hex, by * (0.62 + 0.75 * Math.abs(Math.cos(t - 0.9)) ** 3));

export function hearth(k: Kit, a: At): void {
  k.fine(() => near(k, a));
  k.afar(() => far(k, a));
}

/** From across the street: the breast, the arch and what glows in it. */
function far(k: Kit, a: At): void {
  const by = a.shade(new THREE.Vector3(a.x, 1.6, a.z), new THREE.Vector3(0, 0, 1));
  const W = Math.min(a.w, 1.5) / 2;
  k.move(a.x, 0, a.z, () => {
    const o = new Faces();
    const p = col(PLASTER, by);
    o.quad(-W, 1.05, W, 2.05, 0.06, p);
    o.quad(-W, 2.05, W, 2.8, 0.06, p, W * 0.38);
    for (const [r, z, c] of [[0.44, 0.07, col(0x9c4a2c, by)], [0.3, 0.08, new THREE.Color(0x4a1c0e)]] as const) {
      o.quad(-r, 1.4, r, 1.5, z, c);
      for (let i = 0; i < 7; i++) o.tri([0, 1.5, z], [Math.cos((i / 7) * Math.PI) * r, 1.5 + Math.sin((i / 7) * Math.PI) * r, z], [Math.cos(((i + 1) / 7) * Math.PI) * r, 1.5 + Math.sin(((i + 1) / 7) * Math.PI) * r, z], c);
    }
    o.quad(-0.47, 1.34, 0.47, 1.4, 0.2, col(0x8a847a, by * 0.8));
    if (W > 0.65) for (const e of [-1, 1]) o.quad(e * (W - 0.13) - 0.1, 1.38, e * (W - 0.13) + 0.1, 1.94, 0.066, col(0x8a6a44, by));
    o.put(k);
    const f = new Faces();
    for (const [x, h, w] of [[-0.12, 0.17, 0.06], [0, 0.29, 0.09], [0.13, 0.17, 0.06]] as const) f.tri([x - w, 1.41, 0.09], [x + w, 1.41, 0.09], [x, 1.42 + h, 0.09], col(0xffc060), col(0xffc060), col(0xff6a18));
    f.put(k, 'bulb');
  });
}

function near(k: Kit, a: At): void {
  const by = a.shade(new THREE.Vector3(a.x, 1.6, a.z), new THREE.Vector3(0, 0, 1));
  const c = (hex: number, t = 1): THREE.Color => col(hex, by * t);
  const W = Math.min(a.w, 1.5);
  const [R, Y, UP] = [0.3, 1.4, 1.5];
  const fire = new THREE.Color(0xff8a30);
  k.move(a.x, 0, a.z, () => {
    const o = new Faces();
    // The breast: straight to over the arch, then drawing in like a hood. Warm round the mouth, sooty over it.
    const wide = (y: number): number => (y < 2.05 ? W / 2 : (W / 2) * (1 - 0.42 * Math.sin((Math.min(1, (y - 2.05) / 0.75) * Math.PI) / 2)));
    const ys = [1.05, 1.25, 1.4, 1.6, 1.85, 2.05, 2.2, 2.4, 2.6, 2.8];
    const us = steps(-1, 1, 10);
    const tone = (x: number, y: number): THREE.Color => {
      const d = Math.max(0, Math.hypot(x, Math.max(0, y - UP)) - R);
      const soot = 0.55 * Math.exp(-((x / 0.17) ** 2)) * (y > UP + R ? Math.exp(-(y - UP - R - 0.1) / 0.3) : 0);
      return c(PLASTER, (0.9 + (y > 2.05 ? 0.14 * (1 - Math.abs(x) / W) : 0)) * (1 - Math.min(0.6, soot))).add(fire.clone().multiplyScalar(0.3 * Math.exp(-d / 0.16) * (y > 1.36 ? 1 : 0.4)));
    };
    for (let j = 1; j < ys.length; j++) {
      const [lo, hi] = [ys[j - 1]!, ys[j]!];
      for (let i = 1; i < us.length; i++) {
        const p = [us[i - 1]! * wide(lo), lo, 0.06];
        const q = [us[i]! * wide(lo), lo, 0.06];
        const r = [us[i]! * wide(hi), hi, 0.06];
        const s = [us[i - 1]! * wide(hi), hi, 0.06];
        const [cp, cq, cr, cs] = [p, q, r, s].map((v) => tone(v[0]!, v[1]!)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color];
        o.tri(p, q, r, cp, cq, cr);
        o.tri(p, r, s, cp, cr, cs);
      }
      for (const e of [-1, 1]) {
        const [m, n] = [e * wide(lo), e * wide(hi)];
        o.tri([m, lo, 0], [m, lo, 0.06], [n, hi, 0.06], c(PLASTER, 0.6));
        o.tri([m, lo, 0], [n, hi, 0.06], [n, hi, 0], c(PLASTER, 0.6));
      }
    }
    // The mouth, dark at the top of its vault, red at the bottom.
    const rim: number[][] = [[-R, Y], ...Array.from({ length: 13 }, (_, i) => [Math.cos(Math.PI * (1 - i / 12)) * R, UP + Math.sin(Math.PI * (1 - i / 12)) * R]), [R, Y]];
    const glow = (y: number, t: number): THREE.Color => new THREE.Color(0x24100a).lerp(new THREE.Color(0xe0501a), t * Math.exp(-(y - Y) / 0.16));
    for (let i = 1; i < rim.length; i++) {
      const [p, q] = [rim[i - 1]!, rim[i]!];
      o.tri([0, Y + 0.12, 0.064], [q[0]!, q[1]!, 0.064], [p[0]!, p[1]!, 0.064], glow(Y, 1), glow(q[1]!, 0.8), glow(p[1]!, 0.8));
    }
    // Bricks on end round it, each a wedge that stands out; what looks into the fire is lit by it.
    const N = 11;
    for (let i = 0; i < N; i++) {
      const [t0, t1] = [(Math.PI * (i + 0.06)) / N, (Math.PI * (i + 0.94)) / N];
      const key = i === (N - 1) / 2;
      const [r0, r1, d] = [R, R + (key ? 0.185 : 0.14), key ? 0.112 : 0.1];
      const at = (r: number, t: number, z: number): number[] => [Math.cos(t) * r, UP + Math.sin(t) * r, z];
      const hex = [0xa8512f, 0x8f4228, 0xb45c36, 0x9c4a2c][(i * 7) % 4]!;
      const [lit, dim] = [c(hex, 1.05).add(fire.clone().multiplyScalar(0.22)), c(hex, 0.98)];
      o.tri(at(r0, t0, d), at(r1, t0, d), at(r1, t1, d), lit, dim, dim);
      o.tri(at(r0, t0, d), at(r1, t1, d), at(r0, t1, d), lit, dim, lit);
      const hot = c(hex, 0.6).add(fire.clone().multiplyScalar(0.55));
      o.tri(at(r0, t0, 0.062), at(r0, t0, d), at(r0, t1, d), hot);
      o.tri(at(r0, t0, 0.062), at(r0, t1, d), at(r0, t1, 0.062), hot);
      const top = c(hex, t0 < Math.PI / 2 ? 0.75 : 1.25);
      o.tri(at(r1, t0, d), at(r1, t0, 0.06), at(r1, t1, 0.06), top);
      o.tri(at(r1, t0, d), at(r1, t1, 0.06), at(r1, t1, d), top);
    }
    // The wood to burn, in a hole at each side.
    if (W > 1.3) for (const side of [-1, 1]) {
      const lx = side * (W / 2 - 0.13);
      wash(o, [lx - 0.1, lx + 0.1], [Y - 0.02, Y + 0.3, Y + 0.54], 0.064, (_, y) => c(0x3a2818, y > Y + 0.4 ? 0.45 : 0.9));
      for (let i = 0; i < 12; i++) {
        const row = Math.floor(i / 3);
        const [px, py] = [lx + ((i % 3) - 1) * 0.063 + (row % 2 ? 0.006 : -0.006), Y + 0.014 + row * 0.125 + ((i % 3) === 1 ? 0.028 : 0)];
        const r = 0.029 + ((i * 5) % 4) * 0.0022;
        const wood = [0xd2a468, 0xb98a50, 0xdcb47c, 0xc4945a][(i * 3 + (side > 0 ? 1 : 0)) % 4]!;
        face(o, px, py, 0.068, 7, [[r * 0.45, 0.012, () => c(wood, 0.82)], [r * 0.86, 0.012, () => c(wood, 1.12)], [r, 0.004, () => c(0x4a3222, 0.8)]], i);
      }
    }
    // The fire itself: logs across, embers under them, flames that go from white to red as they rise.
    const f = new Faces();
    const TONES = [0xffe6a0, 0xffb84a, 0xff8426, 0xd8400f] as const;
    for (const [dx, h, w, z, lean] of [[-0.13, 0.17, 0.05, 0.072, 0.02], [-0.045, 0.25, 0.062, 0.076, -0.02], [0.05, 0.29, 0.066, 0.08, 0.025], [0.14, 0.16, 0.05, 0.074, -0.02]] as const) {
      const L = [[0, 0.7], [0.22, 1], [0.55, 0.62], [1, 0]] as const;
      for (let i = 1; i < L.length; i++) for (const e of [-1, 1]) {
        const [[t0, w0], [t1, w1]] = [L[i - 1]!, L[i]!];
        const mid = (t: number): number => dx + lean * Math.sin(t * 5);
        const [p, q, r, s] = [[mid(t0), Y + 0.03 + t0 * h, z], [mid(t0) + e * w0 * w, Y + 0.03 + t0 * h, z], [mid(t1) + e * w1 * w, Y + 0.03 + t1 * h, z], [mid(t1), Y + 0.03 + t1 * h, z]];
        const [i0, i1] = [col(TONES[i - 1]!), col(TONES[i]!)];
        const [e0, e1] = [col(TONES[Math.min(3, i + 1)]!), col(TONES[3])];
        f.tri(p, q, r, i0, e0, e1);
        if (w1) f.tri(p, r, s, i0, e1, i1);
      }
    }
    for (let i = 0; i < 9; i++) {
      const u = -0.24 + i * 0.06;
      const h = 0.03 + ((i * 7) % 5) * 0.007;
      f.tri([u - 0.042, Y + 0.002, 0.092], [u + 0.042, Y + 0.002, 0.092], [u + 0.006, Y + h, 0.088], col(0x8a1c06), col(0xc83a0c), col(i % 2 ? 0xffa040 : 0xff6a1c));
    }
    f.put(k, 'bulb');
    o.stick([-0.2, Y + 0.035, 0.1], [0.17, Y + 0.075, 0.085], 0.034, new THREE.Color(0x2a140c));
    o.stick([0.21, Y + 0.03, 0.105], [-0.12, Y + 0.09, 0.09], 0.028, new THREE.Color(0x3a1c10));
    // A stone to put the plates down on; the light of the fire lies on it.
    const s = R + 0.17;
    const stone = (x: number, t: number): THREE.Color => c(0x8a847a, t).add(fire.clone().multiplyScalar(0.4 * Math.exp(-((x / 0.22) ** 2))));
    for (const [x0, x1] of [[-s, -0.18], [-0.18, 0], [0, 0.18], [0.18, s]] as const) {
      o.tri([x0, Y, 0.06], [x0, Y, 0.21], [x1, Y, 0.21], stone(x0, 1.1), stone(x0, 1.1), stone(x1, 1.1));
      o.tri([x0, Y, 0.06], [x1, Y, 0.21], [x1, Y, 0.06], stone(x0, 1.1), stone(x1, 1.1), stone(x1, 1.1));
      o.quad(x0, Y - 0.06, x1, Y, 0.21, c(0x8a847a, 0.72));
    }
    for (const e of [-1, 1]) {
      o.tri([e * s, Y - 0.06, 0], [e * s, Y - 0.06, 0.21], [e * s, Y, 0.21], c(0x8a847a, 0.5));
      o.tri([e * s, Y - 0.06, 0], [e * s, Y, 0.21], [e * s, Y, 0], c(0x8a847a, 0.5));
    }
    // The peel and the brush, crossed on the hood.
    const [px, py] = [0.3, 2.56];
    o.stick([-0.32, 2.14, 0.075], [px, py - 0.02, 0.08], 0.018, c(0xb98a54, 1.1));
    face(o, px + 0.05, py + 0.05, 0.085, 12, [[0.09, 0.004, spun(0xc9cdd0, by)], [0.115, 0, () => c(0x8a8e92, 1)]]);
    o.stick([0.32, 2.14, 0.09], [-0.27, 2.52, 0.09], 0.018, c(0x8a5a34, 1.1));
    for (let i = 0; i < 6; i++) o.stick([-0.27, 2.52, 0.094], [-0.36 + i * 0.012, 2.53 + i * 0.022, 0.094], 0.016, c(i % 2 ? 0xc8a050 : 0xa88038));
    o.put(k);
  });
}

/** The pans on their rail and the tiles behind them, for a hatch `w` wide from y0 to y1. */
export function hatchWall(k: Kit, a: At, w: number, y0: number, y1: number): void {
  const by = a.shade(new THREE.Vector3(a.x, 1.8, a.z), new THREE.Vector3(0, 0, 1));
  const c = (hex: number, t = 1): THREE.Color => col(hex, by * t);
  // (From afar one sees the tiles' light, and discs for pans.)
  k.afar(() => k.move(a.x, 0, a.z, () => {
    const o = new Faces();
    o.quad(-w / 2, y0, w / 2, y1, 0.022, c(0xe6ebe6, 0.85));
    for (let i = 0; i < Math.floor(w / 0.24); i++) face(o, -w / 2 + 0.16 + i * 0.24, 1.88, 0.06, 7, [[0.07, 0, () => c(i % 3 === 1 ? 0x8a9096 : 0xd8804a)]]);
    o.put(k);
  }));
  k.fine(() => k.move(a.x, 0, a.z, () => {
    const o = new Faces();
    const warm = new THREE.Color(0xffc070);
    const lit = (x: number, y: number): number => (0.62 + 0.5 * Math.exp(-(y1 - y) / 0.3)) * (1 - 0.35 * Math.exp(-(w / 2 - Math.abs(x)) / 0.09));
    // Tiles, those by the lamps the warmer.
    wash(o, steps(-w / 2, w / 2, 8), [y0, 1.45, 1.62, 1.85, 2.1, y1], 0.022, (x, y) => c(0xe6ebe6, lit(x, y)).add(warm.clone().multiplyScalar(0.12 * Math.exp(-(((y - 1.55) / 0.16) ** 2)))));
    {
      const g = new Faces();
      for (let y = y0 + 0.1, j = 0; y < y1 + 0.001; y += 0.1, j++) {
        g.quad(-w / 2, y - 0.003, w / 2, y + 0.003, 0.0245, c(0x9aa8a6, lit(0, y)));
        for (let u = -w / 2 + (j % 2 ? 0.1 : 0.2); u < w / 2; u += 0.2) g.quad(u - 0.003, y - 0.1, u + 0.003, y, 0.0245, c(0x9aa8a6, lit(u, y)));
      }
      g.put(k);
    }
    const n = Math.floor(w / 0.24);
    for (let i = 0; i < n; i++) {
      const px = -w / 2 + 0.16 + i * 0.24;
      const r = 0.058 + ((i * 2) % 3) * 0.018;
      const hex = i % 3 === 1 ? 0x8a9096 : 0xd8804a;
      o.stick([px, 2.13, 0.09], [px, 1.95, 0.075], 0.016, c(0x3a3a3e, 1.2));
      // Its shadow on the tiles, then its bottom, towards us, with the hob's ring on it.
      face(o, px + 0.02, 1.925 - r, 0.026, 10, [[r * 1.04, 0, () => c(0x7c8886, 0.75)]]);
      face(o, px, 1.95 - r, 0.05, k.lean ? 10 : 16, [[r * 0.5, 0.036, spun(hex, by * 0.95)], [r * 0.56, 0.033, spun(hex, by * 0.6)], [r * 0.93, 0.036, spun(hex, by * 1.12)], [r, 0, () => c(hex, 0.5)]]);
    }
    o.put(k);
  }));
}
