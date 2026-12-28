import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import type { Room } from './taproom';

/**
 * GFX-MAP, step 695: the fruit in a corner shop's window. It was twelve balls of one colour in a tray, whatever it was. There
 * are oranges with a leaf left on, apples redder on one side, lemons that lie as they fell, plums with their bloom on,
 * tomatoes with their tops, and bananas in hands; in crates of slats, on paper, on a stand with false grass along it.
 */
export const FRUIT = ['orange', 'tomato', 'lime', 'banana', 'plum', 'apple', 'lemon'] as const;
export type Fruit = (typeof FRUIT)[number];
const [WOOD, STAND, GRASS, LEAF, STALK] = [0xc09a62, 0x2f5238, 0x4f9a3a, 0x3f7a2c, 0x5a4022] as const;
const LOOK: Record<Exclude<Fruit, 'banana'>, { r: number; long: number; high: number; skin: number; other: number; paper: number }> = {
  orange: { r: 0.06, long: 1, high: 0.96, skin: 0xf08a1c, other: 0xf6a032, paper: 0x2f5a9a },
  tomato: { r: 0.056, long: 1.06, high: 0.8, skin: 0xd8281c, other: 0xe85a28, paper: 0x3f7a3a },
  lime: { r: 0.05, long: 1.15, high: 0.92, skin: 0x5f9a26, other: 0x9ab83a, paper: 0xe8e0c8 },
  plum: { r: 0.048, long: 1.1, high: 0.98, skin: 0x4a1f48, other: 0x7a5a8a, paper: 0xe8e0c8 },
  apple: { r: 0.06, long: 1, high: 0.88, skin: 0xc02a22, other: 0xd8c04a, paper: 0x7a3a7a },
  lemon: { r: 0.048, long: 1.34, high: 0.96, skin: 0xf2cc2a, other: 0xe8dc5a, paper: 0x2f5a9a },
};
type Tone = (hex: number, t?: number) => THREE.Color;

/** One of them lying at (x, y, z), its top and the sides one sees. `turn`: which way it lies. */
function one(o: Faces, c: Tone, what: Exclude<Fruit, 'banana'>, x: number, y: number, z: number, n: number, behind = false, size = 1): void {
  const f = LOOK[what];
  const of = (j: number): number => hash01(n * 11 + j, 695);
  const [N, r] = [size < 1 ? 8 : 6, f.r * size * (0.92 + 0.14 * of(0))];
  const turn = of(1) * Math.PI;
  const [ct, st] = [Math.cos(turn), Math.sin(turn)];
  const blush = of(2) * Math.PI * 2;
  /** `u` from its top down, `a` round it. */
  const at = (u: number, a: number): { p: number[]; t: THREE.Color } => {
    const [sx, h, sz] = [Math.sin(u) * Math.cos(a), Math.cos(u), Math.sin(u) * Math.sin(a)];
    const pinch = what === 'lemon' ? 1 + 0.16 * Math.abs(sx) ** 6 : 1;
    const dip = what === 'apple' || what === 'tomato' ? 0.16 * Math.exp(-((u / 0.35) ** 2)) : 0;
    const [lx, lz] = [sx * f.long * pinch, sz];
    const [wx, wz] = [lx * ct - lz * st, lx * st + lz * ct];
    const lit = 0.5 + 0.34 * h + 0.24 * Math.max(0, wz) + 0.12 * Math.max(0, -wx * 0.6 + h * 0.4 + wz * 0.5) ** 3;
    const side = Math.max(0, Math.cos(a - blush)) * Math.sin(u);
    const skin = c(f.skin, lit).lerp(c(f.other, lit * 1.05), what === 'plum' ? 0.5 * Math.max(0, h) : 0.75 * side);
    return { p: [x + wx * r, y + r * f.high * (1 + h - dip), z + wz * r], t: skin };
  };
  // (Of one behind others there is only the top to see.)
  const rings = behind ? [0, 0.68, 1.5] : [0, 0.5, 1.1, 1.75];
  for (let j = 1; j < rings.length; j++) for (let i = 0; i < N; i++) {
    const [a, b] = [(i / N) * Math.PI * 2, ((i + 1) / N) * Math.PI * 2];
    const [p, q, s, t] = [at(rings[j]!, a), at(rings[j]!, b), at(rings[j - 1]!, b), at(rings[j - 1]!, a)];
    // (Its back, low down, is to nobody.)
    if (j === 3 && Math.sin((a + b) / 2 + turn) < -0.45) continue;
    o.tri(p.p, q.p, s.p, p.t, q.t, s.t);
    if (j > 1) o.tri(p.p, s.p, t.p, p.t, s.t, t.t);
  }
  const top = y + r * f.high * (what === 'apple' || what === 'tomato' ? 1.86 : 2);
  if (what === 'tomato') for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * Math.PI * 2;
    o.tri([x + Math.cos(a + 0.5) * 0.008, top + 0.001, z + Math.sin(a + 0.5) * 0.008], [x + Math.cos(a - 0.5) * 0.008, top + 0.001, z + Math.sin(a - 0.5) * 0.008], [x + Math.cos(a) * 0.034, top + 0.006, z + Math.sin(a) * 0.034], c(LEAF));
  }
  else if (what === 'apple') o.stick([x, top - 0.004, z], [x + 0.008 * ct, top + 0.02, z + 0.008 * st], 0.005, c(STALK));
  if ((what === 'orange' && of(3) < 0.3) || (what === 'apple' && of(3) < 0.2)) {
    const p = (u: number, v: number): number[] => [x + u * ct - v * st, top + 0.006 + 0.1 * u, z + u * st + v * ct];
    o.tri(p(0, 0), p(0.032, 0.016), p(0.066, 0), c(LEAF, 1.25));
    o.tri(p(0, 0), p(0.066, 0), p(0.032, -0.016), c(LEAF, 0.85));
  }
}

/** Step 700: a small box of them out on the pavement, `w` by `d`, its foot at y and its middle at (x, z): two or three rows, and some on top. */
export function boxful(o: Faces, tone: Tone, what: Fruit, x: number, y: number, z: number, w: number, d: number, n: number): void {
  if (what === 'banana') return void [0, 1, 2].forEach((i) => hand(o, tone, x + (i - 1) * 0.06, y + (i % 2) * 0.034, z + 0.03 - (i % 2) * 0.05, n * 5 + i, 0.78));
  const size = 0.66;
  const step = LOOK[what].r * size * 2.02;
  const [across, rows] = [Math.floor(w / step), Math.floor(d / (step * 0.9))];
  for (let j = 0; j < rows; j++) for (let i = 0; i < across - (j % 2); i++)
    one(o, tone, what, x + (i - (across - (j % 2) - 1) / 2) * step, y, z + d / 2 - step / 2 - j * step * 0.9, n * 97 + j * 13 + i, j > 0, size);
  for (let i = 0; i < 3; i++) one(o, tone, what, x + (i - 1) * step * 1.1, y + step * 0.72, z - 0.01 + 0.03 * (i % 2), n * 97 + 80 + i, true, size);
}

/** A hand of bananas, its stalk away from the street. */
function hand(o: Faces, c: Tone, x: number, y: number, z: number, n: number, size = 1): void {
  const many = 5;
  const put = (p: number[]): number[] => [x + p[0]! * size, y + p[1]! * size, z + p[2]! * size];
  for (let i = 0; i < many; i++) {
    const t = (i - (many - 1) / 2) / many;
    const pts = Array.from({ length: 5 }, (_, j) => {
      const u = j / 4;
      return [t * (0.05 + 0.24 * u) + 0.012 * hash01(n + i, 3), 0.03 + 0.055 * Math.sin(u * 2.5) + 0.01 * (i % 2), -0.08 + 0.17 * u];
    });
    const fat = [0.35, 0.95, 1, 0.8, 0.28];
    for (let j = 1; j < 5; j++) {
      const ring = (g: number): { p: number[]; t: THREE.Color }[] => [-1, -0.35, 0.35, 1].map((s) => ({ p: put([pts[g]![0]! + s * 0.019 * fat[g]!, pts[g]![1]! + (1 - s * s) * 0.017 * fat[g]!, pts[g]![2]!]), t: g === 4 ? c(0x6a5a20, 0.9) : g === 0 ? c(0xb8b040, 0.85) : c(0xf2cc34, 0.72 + 0.42 * (1 - s * s) + 0.08 * -s) }));
      const [p, q] = [ring(j - 1), ring(j)];
      for (let s = 0; s < 3; s++) {
        o.tri(q[s]!.p, q[s + 1]!.p, p[s + 1]!.p, q[s]!.t, q[s + 1]!.t, p[s + 1]!.t);
        o.tri(q[s]!.p, p[s + 1]!.p, p[s]!.p, q[s]!.t, p[s + 1]!.t, p[s]!.t);
      }
    }
  }
  o.quad(x - 0.028 * size, y + 0.02 * size, x + 0.028 * size, y + 0.052 * size, z - 0.074 * size, c(0x8a7a34));
}

export const CRATE = { w: 0.54, d: 0.48, top: 0.5, tip: 0.22 } as const;

/** A crate of `what`, its middle at x, tipped to the street on a stand; `n`: which. */
export function fruitCrate(k: Kit, shade: Room['shade'], x: number, what: Fruit, n: number): void {
  const z = -0.5;
  const by = shade(new THREE.Vector3(x, 0.6, z), new THREE.Vector3(0, 0.5, 0.85));
  const c: Tone = (hex, t = 1) => col(hex, t * by);
  const { w, d, top, tip } = CRATE;
  k.box('shop', x, 0, z, 0.56, top, 0.5, STAND, 0, shade);
  k.fine(() => {
    // Along its edge the grass no goat would have.
    const g = new Faces();
    for (let i = 0; i < 26; i++) {
      const u = x - 0.275 + (i / 26) * 0.55;
      const [h, lean] = [0.035 + 0.04 * hash01(n * 7 + i, 696), (hash01(n * 7 + i, 697) - 0.5) * 0.03];
      const t = 0.8 + 0.5 * hash01(i, 698);
      g.tri([u, top - 0.004, z + 0.252], [u + 0.026, top - 0.004, z + 0.252], [u + 0.013 + lean, top - 0.004 - h, z + 0.268], c(GRASS, t), c(GRASS, t), c(GRASS, t * 0.6));
    }
    g.put(k);
    k.move(x, top + 0.02, z, () => {
      const o = new Faces();
      const [hw, hd] = [w / 2, d / 2];
      const paper = what === 'banana' ? 0x2f5a9a : LOOK[what].paper;
      const flat = (x0: number, z0: number, x1: number, z1: number, y: number, t: THREE.Color): void => {
        o.tri([x0, y, z1], [x1, y, z1], [x1, y, z0], t);
        o.tri([x0, y, z1], [x1, y, z0], [x0, y, z0], t);
      };
      flat(-hw, -hd, hw, hd, 0.045, c(paper, 0.6));
      // Two slats a side with a gap, posts at the corners; a frill of the paper over the front.
      for (const [y0, y1] of [[0, 0.058], [0.07, 0.125]] as const) {
        const t = 0.9 + 0.25 * hash01(n + y1 * 50, 699);
        o.quad(-hw, y0, hw, y1, hd, c(WOOD, t));
        o.quad(-hw, y0, hw, y1, -hd, c(WOOD, t * 0.8));
        for (const s of [-1, 1]) {
          o.tri([s * hw, y0, hd], [s * hw, y0, -hd], [s * hw, y1, -hd], c(WOOD, t * 0.7));
          o.tri([s * hw, y0, hd], [s * hw, y1, -hd], [s * hw, y1, hd], c(WOOD, t * 0.7));
        }
      }
      o.quad(-hw, 0.056, hw, 0.072, hd - 0.002, c(paper, 0.8));
      for (const s of [-1, 1]) o.quad(s * hw - 0.02, 0, s * hw + 0.02, 0.132, hd + 0.002, c(WOOD, 1.15));
      for (let i = 0; i < 14; i++) o.tri([-hw + 0.03 + i * 0.035, 0.122, hd - 0.004], [-hw + 0.065 + i * 0.035, 0.122, hd - 0.004], [-hw + 0.047 + i * 0.035, 0.15, hd - 0.012], c(paper, 0.95 + 0.3 * (i % 2)));
      if (what === 'banana') for (let i = 0; i < 4; i++) hand(o, c, -0.135 + (i % 2) * 0.27, 0.05 + (i > 1 ? 0.035 : 0), 0.1 - (i >> 1) * 0.19, n * 5 + i);
      else {
        const r = LOOK[what].r;
        const step = r * 2.02;
        // Row on row, each in the gaps of the last, and a few more on top.
        const rows = Math.floor((d - 0.03) / (step * 0.9));
        for (let j = 0; j < rows; j++) {
          const many = Math.floor((w - 0.03) / step) - (j % 2);
          for (let i = 0; i < many; i++) one(o, c, what, (i - (many - 1) / 2) * step, 0.045 + 0.008 * hash01(n * 3 + i + j * 7, 1), hd - 0.02 - r - j * step * 0.9, n * 97 + j * 13 + i, j > 0);
        }
        for (let i = 0; i < 3; i++) one(o, c, what, (i - 1) * step * 1.15 + 0.03 * (hash01(n + i, 2) - 0.5), 0.045 + r * 1.5, -0.03 + 0.04 * (i % 2), n * 97 + 80 + i);
      }
      // Its price, on a stick; it goes on for longer than one would like.
      o.stick([0.12, 0.1, 0.19], [0.12, 0.2, 0.18], 0.006, c(STALK, 1.6));
      o.quad(0.045, 0.16, 0.195, 0.27, 0.186, c(0xfbf6dc, 1.1));
      o.quad(0.06, 0.235, 0.18, 0.247, 0.188, c(0x2a2a2e));
      for (let i = 0; i < 4; i++) o.quad(0.062 + i * 0.031, 0.178, 0.083 + i * 0.031, 0.218, 0.188, c(0xc8281e));
      o.put(k);
    }, 0, tip);
  });
  k.afar(() => k.move(x, top + 0.02, z, () => {
    k.box('shop', 0, 0, 0, w, 0.12, d, WOOD, 0, shade);
    k.box('shop', 0, 0.12, 0, w - 0.06, 0.05, d - 0.06, what === 'banana' ? 0xf2cc34 : LOOK[what].skin, 0, shade);
  }, 0, tip));
}
