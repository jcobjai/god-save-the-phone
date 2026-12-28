import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { lookOf } from './dining';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 664: what hangs in a restaurant. All 866 had the same eight pictures off one sheet, in the same order by name.
 * These are drawn as they are hung, each from a number of its own: a fish, a branch in fruit, bottles, hills, a bridge, a bird,
 * knives and forks, shapes. Three of the eight subjects to a house, and no two rooms of it hung alike.
 */
export const SUBJECTS = ['fish', 'branch', 'bottles', 'hills', 'bridge', 'bird', 'cutlery', 'shapes'] as const;
type Subject = (typeof SUBJECTS)[number];
const BY_NAME: Readonly<Record<string, readonly [Subject, Subject, Subject]>> = {
  'THE GILDED FORK': ['bird', 'cutlery', 'fish'], 'LA SCALETTA': ['hills', 'bottles', 'branch'], 'THE LATE TABLE': ['bridge', 'bottles', 'shapes'],
  'SAFFRON STAIRS': ['branch', 'hills', 'shapes'], 'SMALL PLATES': ['fish', 'shapes', 'bottles'], 'OLIVE & EMBER': ['branch', 'bird', 'hills'],
};
let known: Map<number, readonly Subject[]> | null = null;
export function subjectsOf(look: number): readonly Subject[] {
  known ??= new Map(Object.entries(BY_NAME).map(([n, l]) => [lookOf(`sg:${n}`), l]));
  return known.get(look) ?? [0, 3, 5].map((i) => SUBJECTS[((look >>> 4) + i) % SUBJECTS.length]!);
}

type P = readonly [number, number];
/** Step 670: or whatever another module draws with it. */
export type Draw = (s: Sheet, of: (i: number) => number) => void;
/** What a subject draws with: a canvas `a` wide and 1 high about the origin; every shape lies over the last. */
export class Sheet {
  readonly o = new Faces();
  private z = 0;
  constructor(readonly a: number, private readonly h: number, private readonly tone: number) {}
  over(): void {
    this.z += 0.0025;
  }
  fan(l: readonly P[], hex: number, edge = hex): void {
    const at = ([u, v]: P): number[] => [Math.max(-this.a / 2, Math.min(this.a / 2, u)) * this.h, Math.max(-0.5, Math.min(0.5, v)) * this.h, this.z];
    const [m, e] = [col(hex, this.tone), col(edge, this.tone)];
    const c: P = [l.reduce((s, p) => s + p[0], 0) / l.length, l.reduce((s, p) => s + p[1], 0) / l.length];
    l.forEach((p, i) => this.o.tri(at(c), at(p), at(l[(i + 1) % l.length]!), m, e, e));
  }
  oval(u: number, v: number, ru: number, rv: number, hex: number, edge = hex, n = 12, turn = 0): void {
    this.fan(Array.from({ length: n }, (_, i): P => {
      const t = (i / n) * Math.PI * 2;
      const [x, y] = [Math.cos(t) * ru, Math.sin(t) * rv];
      return [u + x * Math.cos(turn) - y * Math.sin(turn), v + x * Math.sin(turn) + y * Math.cos(turn)];
    }), hex, edge);
  }
  bar(p: P, q: P, t: number, hex: number, end = t): void {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [x, y] = [-(q[1] - p[1]) / l / 2, (q[0] - p[0]) / l / 2];
    this.fan([[p[0] - x * t, p[1] - y * t], [q[0] - x * end, q[1] - y * end], [q[0] + x * end, q[1] + y * end], [p[0] + x * t, p[1] + y * t]], hex);
  }
  box(u0: number, v0: number, u1: number, v1: number, hex: number, top = hex): void {
    const at = (u: number, v: number): number[] => [u * this.h, v * this.h, this.z];
    const [b, t] = [col(hex, this.tone), col(top, this.tone)];
    this.o.tri(at(u0, v0), at(u1, v0), at(u1, v1), b, b, t);
    this.o.tri(at(u0, v0), at(u1, v1), at(u0, v1), b, t, t);
  }
}
const PAPERS = [0xefe8d6, 0xe6dcc2, 0xf3f0e8, 0xdfe4dc] as const;

const DRAW: Readonly<Record<Subject, Draw>> = {
  fish(s, of) {
    const [back, belly] = ([[0x3f6a86, 0xc9d6d6], [0xb0563a, 0xf0c49a], [0x5a6a4a, 0xd8d2a8], [0x4a4a5a, 0xc4bcc4]] as const)[Math.floor(of(1) * 4)]!;
    const many = s.a > 1.1 ? 1 + Math.floor(of(2) * 3) : 3;
    s.box(-s.a / 2, -0.5, s.a / 2, 0.5, PAPERS[Math.floor(of(3) * 4)]!);
    s.over();
    for (let i = 0; i < many; i++) {
      const v = many === 1 ? 0 : 0.28 - (i * 0.56) / (many - 1);
      const L = s.a * 0.36;
      const R = many === 1 ? 0.17 : 0.085;
      const way = (i + Math.floor(of(4) * 2)) % 2 ? -1 : 1;
      s.fan([[way * L * 0.7, v], [way * L * 1.1, v + R * 0.95], [way * L * 0.98, v], [way * L * 1.1, v - R * 0.95]], back);
      s.fan([[-way * L * 0.2, v + R * 0.7], [way * L * 0.1, v + R * 1.5], [way * L * 0.35, v + R * 0.6]], back);
      s.fan([[way * L * 0.05, v - R * 0.7], [way * L * 0.2, v - R * 1.35], [way * L * 0.35, v - R * 0.5]], back);
      s.over();
      s.oval(0, v, L * 0.84, R, belly, back, 16);
      s.over();
      s.oval(-way * L * 0.66, v + R * 0.18, R * 0.16, R * 0.16, 0x14181c, 0x14181c, 7);
      s.bar([-way * L * 0.5, v + R * 0.66], [-way * L * 0.47, v - R * 0.62], 0.008, back);
      for (let j = 0; j < 3; j++) s.bar([-way * L * 0.3 + way * j * L * 0.28, v + R * 0.3], [-way * L * 0.1 + way * j * L * 0.28, v + R * 0.3], 0.012, back, 0.002);
    }
  },
  branch(s, of) {
    const [fruit, shine, rf] = ([[0xe2b422, 0xf6dc6a, 0.095], [0xa8242c, 0xd8544a, 0.06], [0x4a5a2a, 0x8a9a4e, 0.055], [0xd8742a, 0xf2a85a, 0.09]] as const)[Math.floor(of(1) * 4)]!;
    s.box(-s.a / 2, -0.5, s.a / 2, 0.5, PAPERS[Math.floor(of(3) * 4)]!);
    s.over();
    const way = of(4) < 0.5 ? -1 : 1;
    const at = (t: number): P => [way * (t - 0.5) * s.a * 0.8, -0.32 + t * 0.62 + Math.sin(t * 3) * 0.06];
    for (let i = 0; i < 4; i++) s.bar(at(i / 4), at((i + 1) / 4), 0.026 - i * 0.004, 0x5a4028, 0.022 - i * 0.004);
    s.over();
    for (let i = 0; i < 9; i++) {
      const p = at(0.12 + i * 0.105);
      const t = Math.atan2(0.62, way * s.a * 0.8) + (i % 2 ? 0.95 : -0.95) + (of(10 + i) - 0.5) * 0.5;
      const L = 0.1 + of(20 + i) * 0.04;
      s.oval(p[0] + Math.cos(t) * L, p[1] + Math.sin(t) * L, L, L * 0.34, i % 3 ? 0x4f7a3a : 0x6f9648, 0x2f5228, 9, t);
    }
    s.over();
    for (let i = 0; i < 4; i++) {
      const p = at(0.2 + i * 0.22);
      const [u, v] = [p[0] + (of(30 + i) - 0.5) * 0.12, p[1] - rf - 0.03];
      s.oval(u, v, rf, rf * 0.9, shine, fruit, 11);
    }
  },
  bottles(s, of) {
    const [wall, table] = ([[0x6a5a4a, 0x3a2a20], [0xc8b898, 0x8a5a3a], [0x2f4048, 0x1c2428], [0x8a4a3a, 0x4a241c]] as const)[Math.floor(of(1) * 4)]!;
    s.box(-s.a / 2, -0.5, s.a / 2, 0.5, wall, wall);
    s.over();
    s.box(-s.a / 2, -0.5, s.a / 2, -0.24, table);
    s.over();
    const n = s.a > 1.1 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * (s.a * 0.8 / n) + (of(10 + i) - 0.5) * 0.05;
      const v = -0.34 + of(20 + i) * 0.08;
      const c = [0x23402a, 0x5a1c22, 0xb08a3a, 0x3a4a5a, 0xc8c0a8][Math.floor(of(30 + i) * 5)]!;
      const h = 0.3 + of(40 + i) * 0.12;
      if (i === 1) {
        // A bowl with something round in it.
        s.fan([[u - 0.13, v + 0.1], [u - 0.07, v], [u + 0.07, v], [u + 0.13, v + 0.1]], 0xd8d0bc, 0x9a927e);
        for (const e of [-1, 0, 1]) s.oval(u + e * 0.065, v + 0.13 - Math.abs(e) * 0.01, 0.045, 0.045, 0xe0a030, 0xa85a1c, 9);
        continue;
      }
      s.fan([[u - 0.055, v], [u + 0.055, v], [u + 0.055, v + h * 0.62], [u + 0.018, v + h * 0.78], [u + 0.018, v + h], [u - 0.018, v + h], [u - 0.018, v + h * 0.78], [u - 0.055, v + h * 0.62]], c, new THREE.Color(c).multiplyScalar(0.55).getHex());
      s.over();
      s.box(u - 0.04, v + h * 0.2, u + 0.045, v + h * 0.45, 0xe4dcc4);
    }
  },
  hills(s, of) {
    const [sky, high, l] = ([[0xf0c890, 0x9ab4c8, [0x8a94a0, 0x7a8a5a, 0x5a6a34, 0x3a4a24]], [0xf4e0c0, 0x6a9ac0, [0x9ab0b8, 0xb8a860, 0x8a8a3a, 0x4a5a2a]], [0xe8905a, 0x5a4a7a, [0x7a5a7a, 0x5a3f5a, 0x3f2c44, 0x241c2c]]] as const)[Math.floor(of(1) * 3)]!;
    s.box(-s.a / 2, -0.5, s.a / 2, 0.5, sky, high);
    s.over();
    s.oval((of(2) - 0.5) * s.a * 0.6, 0.16 + of(3) * 0.12, 0.06, 0.06, 0xfff0c0, 0xffe09a, 12);
    for (let j = 0; j < 4; j++) {
      s.over();
      const line = (u: number): number => 0.1 - j * 0.14 + Math.sin(u * (3.5 - j * 0.4) + of(10 + j) * 6) * (0.09 - j * 0.012) + Math.sin(u * 9 + of(20 + j) * 6) * 0.018;
      const n = 9;
      for (let i = 0; i < n; i++) {
        const [a, b] = [-s.a / 2 + (s.a * i) / n, -s.a / 2 + (s.a * (i + 1)) / n];
        s.fan([[a, -0.5], [b, -0.5], [b, line(b)], [a, line(a)]], l[j]!);
      }
      if (j === 2) for (let i = 0; i < 5; i++) {
        const u = -s.a * 0.42 + of(30 + i) * s.a * 0.84;
        s.oval(u, line(u) + 0.06, 0.016, 0.085, 0x2f3f22, 0x24301a, 7);
      }
    }
  },
  bridge(s, of) {
    // The river and an iron bridge, in the greys of a photograph.
    s.box(-s.a / 2, -0.12, s.a / 2, 0.5, 0xd2d0c8, 0x8f9296);
    s.box(-s.a / 2, -0.5, s.a / 2, -0.12, 0x3a3c40, 0x9a9a96);
    s.over();
    for (let i = 0; i < 9; i++) {
      const u = -s.a / 2 + (i / 9) * s.a;
      s.box(u, -0.12, u + s.a / 9, -0.06 + of(10 + i) * 0.12, 0x9a9b9c, 0xa8a9aa);
    }
    s.over();
    const n = 2 + Math.floor(of(1) * 2);
    const span = s.a / n;
    const deck = 0.02 + of(2) * 0.05;
    s.box(-s.a / 2, deck, s.a / 2, deck + 0.035, 0x2a2b2e);
    for (let i = 0; i < n; i++) {
      const m = -s.a / 2 + (i + 0.5) * span;
      const arch = (t: number): P => [m + (t - 0.5) * span, -0.2 + Math.sin(t * Math.PI) * (deck + 0.17)];
      for (let j = 0; j < 8; j++) s.bar(arch(j / 8), arch((j + 1) / 8), 0.022, 0x26272a);
      for (let j = 1; j < 8; j++) s.bar(arch(j / 8), [arch(j / 8)[0], deck], 0.008, 0x3a3b3e);
      s.box(m - span / 2 - 0.03, -0.26, m - span / 2 + 0.03, deck + 0.07, 0x3c3d40, 0x55565a);
    }
    s.box(s.a / 2 - 0.03, -0.26, s.a / 2, deck + 0.07, 0x3c3d40, 0x55565a);
    for (let i = 0; i < 6; i++) s.box((of(20 + i) - 0.5) * s.a * 0.8 - 0.08, -0.45 + i * 0.04, (of(20 + i) - 0.5) * s.a * 0.8 + 0.08, -0.443 + i * 0.04, 0xc4c4be);
  },
  bird(s, of) {
    const [body, wing, breast] = ([[0x6a7078, 0x3f454e, 0x8a7a94], [0x8a5a34, 0x4a2f1c, 0xd8b07a], [0x2f5a5a, 0x1c3438, 0xc86a3a]] as const)[Math.floor(of(1) * 3)]!;
    s.box(-s.a / 2, -0.5, s.a / 2, 0.5, PAPERS[Math.floor(of(3) * 4)]!);
    s.over();
    const w = of(4) < 0.5 ? -1 : 1;
    const g = Math.min(1, s.a * 1.25);
    const at = (u: number, v: number): P => [w * u * g, v * g - 0.02];
    s.bar(at(-0.36, -0.27), at(0.36, -0.24), 0.028, 0x5a4028, 0.014);
    for (const u of [0.0, 0.06]) s.bar(at(u, -0.1), at(u + 0.01, -0.26), 0.012, 0xb8643a);
    s.fan([at(-0.12, -0.05), at(-0.36, -0.22), at(-0.3, -0.12), at(-0.38, -0.1), at(-0.12, 0.08)], wing);
    s.over();
    s.fan([at(-0.2, -0.04), at(-0.08, -0.13), at(0.08, -0.13), at(0.19, -0.03), at(0.2, 0.1), at(0.13, 0.2), at(0.0, 0.14), at(-0.14, 0.06)], breast, body);
    s.oval(...at(0.15, 0.22), 0.075 * g, 0.07 * g, body, body, 12);
    s.fan([at(0.21, 0.25), at(0.29, 0.21), at(0.21, 0.19)], 0xd89a3a);
    s.over();
    s.fan([at(-0.26, -0.08), at(-0.02, -0.07), at(0.1, 0.04), at(0.04, 0.11), at(-0.08, 0.08)], wing, new THREE.Color(wing).multiplyScalar(1.5).getHex());
    s.oval(...at(0.17, 0.235), 0.014 * g, 0.014 * g, 0x121214, 0x121214, 7);
  },
  cutlery(s, of) {
    const [paper, ink] = ([[0xefe8d6, 0x2a2622], [0x24382f, 0xc8a860], [0x4a1c22, 0xe0cfa8], [0x22304a, 0xd8d4c8]] as const)[Math.floor(of(1) * 4)]!;
    s.box(-s.a / 2, -0.5, s.a / 2, 0.5, paper);
    s.over();
    // A line round it, then a fork, a spoon and a knife, or two of them crossed.
    const [e, f] = [s.a / 2 - 0.05, 0.45];
    for (const [p, q] of [[[-e, -f], [e, -f]], [[e, -f], [e, f]], [[e, f], [-e, f]], [[-e, f], [-e, -f]]] as const) s.bar(p, q, 0.006, ink);
    const crossed = s.a < 0.95 && of(2) < 0.5;
    const l = s.a > 0.95 ? [0, 1, 2] : of(3) < 0.5 ? [0, 2] : [0, 1];
    l.forEach((what, i) => {
      const t = crossed ? (i ? 0.42 : -0.42) : 0;
      const m = crossed ? 0 : (i - (l.length - 1) / 2) * 0.24;
      const at = (u: number, v: number): P => [m + u * Math.cos(t) - v * Math.sin(t), u * Math.sin(t) + v * Math.cos(t)];
      if (i) s.over();
      s.bar(at(0, -0.34), at(0, 0.08), 0.042, ink, 0.016);
      if (what === 0) {
        s.fan([at(-0.05, 0.16), at(-0.02, 0.07), at(0.02, 0.07), at(0.05, 0.16)], ink);
        for (const u of [-0.042, -0.014, 0.014, 0.042]) s.bar(at(u, 0.15), at(u, 0.35), 0.016, ink, 0.008);
      } else if (what === 1) s.oval(...at(0, 0.2), 0.058, 0.13, ink, ink, 14, t);
      else s.fan([at(-0.014, 0.05), at(0.03, 0.07), at(0.034, 0.24), at(-0.014, 0.36)], ink);
    });
  },
  shapes(s, of) {
    const l = ([[0xe8dcc4, 0xc8562e, 0x2f4a58, 0xd8a03a, 0x8a9a84], [0x2a2c34, 0xe0b890, 0xa83a2c, 0x6a8a94, 0xe8e0d0], [0xf0ece0, 0x24364f, 0xd87a4a, 0x9ab0a0, 0xe4c05a]] as const)[Math.floor(of(1) * 3)]!;
    s.box(-s.a / 2, -0.5, s.a / 2, 0.5, l[0]);
    for (let i = 0; i < 5; i++) {
      s.over();
      const c = l[1 + ((i + Math.floor(of(2) * 4)) % 4)]!;
      const [u, v, r] = [(of(10 + i) - 0.5) * s.a * 0.62, (of(20 + i) - 0.5) * 0.6, 0.1 + of(30 + i) * 0.14];
      const lot = Math.floor(of(40 + i) * 4);
      if (lot === 0) s.oval(u, v, r, r, c, c, 16);
      else if (lot === 1) s.fan(Array.from({ length: 10 }, (_, j): P => [u + Math.cos((j / 9) * Math.PI) * r * 1.2, v + Math.sin((j / 9) * Math.PI) * r * 1.2 - r / 2]), c);
      else if (lot === 2) s.oval(u, v, r * 0.45, r * 1.3, c, c, 14, of(50 + i) * 3);
      else s.bar([u - r, v - r * 0.6], [u + r, v + r * 0.5], 0.03, c, 0.012);
    }
  },
};

/** A subject from number `seed`, `w` by `h` with its middle at the origin of the frame it is built in, facing +z; under 5 cm deep. */
export function framed(k: Kit, what: Subject | Draw, seed: number, w: number, h: number, wood: number, tone = 1): void {
  const of = (i: number): number => hash01((seed % 1013) + i * 41, 664 + i * 7 + Math.floor(seed / 1013) % 97);
  const T = Math.min(0.04, Math.min(w, h) * 0.09);
  // Some have a broad pale mount, some a narrow one, some none.
  const M = [0.075, 0.04, 0][Math.floor(of(90) * 3)]!;
  const [iw, ih] = [w - 2 * T, h - 2 * T];
  k.fine(() => {
    const o = new Faces();
    // The frame: four lengths, mitred, up to a ridge and down to the glass.
    const ring = (d: number, z: number): number[][] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a! * (w / 2 - d), b! * (h / 2 - d), z]);
    const l = [ring(0, 0), ring(0.002, 0.026), ring(T * 0.55, 0.036), ring(T, 0.018)];
    for (let j = 1; j < l.length; j++) for (let i = 0; i < 4; i++) {
      const by = tone * ([[0.55, 0.7, 1.05, 0.8], [0.75, 0.95, 1.35, 1.05], [1.2, 1, 0.6, 0.85]][j - 1]![i]!);
      const [a, b] = [l[j - 1]!, l[j]!];
      const n = (i + 1) % 4;
      const c = col(wood, by);
      o.tri(a[i]!, a[n]!, b[n]!, c);
      o.tri(a[i]!, b[n]!, b[i]!, c);
    }
    // (Its shadow on the wall is part of it: a dark edge under and beside.)
    if (M) {
      const [x, y, t] = [iw / 2, ih / 2, col(0xf0ece0, tone * 0.92)];
      for (const [a, b, c, d] of [[-x, -y, x, -y + M], [-x, y - M, x, y], [-x, -y + M, -x + M, y - M], [x - M, -y + M, x, y - M]] as const) o.quad(a, b, c, d, 0.019, t);
    }
    o.put(k);
    const [pw, ph] = [iw - 2 * M, ih - 2 * M];
    const s = new Sheet(pw / ph, ph, tone * 0.92);
    (typeof what === 'function' ? what : DRAW[what])(s, of);
    k.move(0, 0, 0.019, () => s.o.put(k));
  });
  k.afar(() => {
    k.box('shop', 0, -h / 2, 0.012, w, h, 0.024, wood);
    k.box('shop', 0, -ih / 2, 0.026, iw, ih, 0.004, what === 'hills' ? 0x9a9a70 : what === 'bottles' ? 0x6a5a4a : what === 'bridge' ? 0x8a8a88 : typeof what === 'function' ? 0xd89a3a : 0xd8d0bc);
  });
}

/** What hangs in one length of wall `wide` m long, its middle at x: [x, y, w, h]. Nothing under 1.42 m. */
export function hang(wide: number, x: number, lot: number): [number, number, number, number][] {
  const way = lot * 7 % 1 < 0.5 ? -1 : 1;
  if (wide < 0.5) return [];
  if (wide < 0.9) return [[x, 1.88, Math.min(0.52, wide - 0.06), 0.66]];
  if (lot < 0.3) return [[x, 1.88, Math.min(0.92, wide - 0.1), 0.66]];
  if (lot < 0.62) return [-1, 1].map((s) => [x + s * 0.255, 1.88, 0.42, 0.56]);
  return [[x - way * 0.2, 1.88, 0.5, 0.68], [x + way * 0.24, 2.06, 0.3, 0.32], [x + way * 0.24, 1.69, 0.3, 0.3]];
}

/** A number for one room out of all those of its name: by its size and where its door is. */
export const roomOf = (look: number, x0: number, x1: number, d0: number, depth: number): number => ((look % 9973) + Math.round((x1 - x0) * 100) * 7 + Math.round((d0 - x0) * 100) * 13 + Math.round(depth * 100) * 3) >>> 0;
