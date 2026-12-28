import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { pictureAt, print } from './prints';
import { type Room, spots } from './taproom';
import { till } from './till';

/**
 * GFX-MAP, step 691: a record shop. Its bins were brown boxes with slabs in them, its window sleeves hung on nothing, and its
 * back wall was one sheet of squares from end to end. The bins are of planks on legs, with cards between the letters; the
 * sleeves in the window stand on a ledge, a record half out of every other one; and at the back is a counter with two
 * turntables, a wall of spines, a pair of loudspeakers, and what has just come in, on ledges.
 */
export const VINYL = [0xc9322f, 0x2f5a8a, 0xe9c24a, 0x222222, 0xf2efe6, 0x4a8a5a, 0x8a4fa0] as const;
const [PLANK, DARK, BLACK, CARD] = [0x8a5c36, 0x2a201a, 0x16171a, 0xf2ecd8] as const;
/** How far apart bins and window sleeves stand, how many are in a bin from front to back, and how deep the wall of spines is. */
export const RECORDS = { bin: 0.72, sleeve: 0.42, held: 15, wall: 0.36, deep: 3.6 } as const;

type P = number[];
const quads = (o: Faces) => (a: P, b: P, c: P, d: P, lo: THREE.Color, hi = lo): void => {
  o.tri(a, b, c, lo, lo, hi);
  o.tri(a, c, d, lo, hi, hi);
};

/** A round thing flat to the street with a record's shine: two light wedges across it, its label in the middle. */
function disc(o: Faces, x: number, y: number, z: number, R: number, label: number, by: number, n = 24): void {
  const at = (t: number, r: number): P => [x + Math.cos(t) * r, y + Math.sin(t) * r, z];
  const shine = (t: number): THREE.Color => col(BLACK, by * (1 + 3.2 * Math.max(0, Math.cos(2 * t - 1.6)) ** 6));
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
    o.tri(at(a, R * 0.34), at(a, R), at(b, R), shine(a), shine(a), shine(b));
    o.tri(at(a, R * 0.34), at(b, R), at(b, R * 0.34), shine(a), shine(b), shine(b));
    o.tri([x, y, z], at(a, R * 0.34), at(b, R * 0.34), col(label, by));
  }
}

/** A bin of them, its middle at (x, z). `cols`: their colours, from the back. `n`: which pictures are in front. */
function bin(k: Kit, q: Room, x: number, z: number, cols: readonly number[], n: number): void {
  const by = q.shade(new THREE.Vector3(x, 0.8, z + 0.3), new THREE.Vector3(0, 0, 1));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.fine(() => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.box('shop', x + a * 0.29, 0, z + b * 0.26, 0.045, 0.36, 0.045, DARK, 0, q.shade);
    const o = new Faces();
    const quad = quads(o);
    const [l, r, f, back] = [x - 0.33, x + 0.33, z + 0.3, z - 0.3];
    const [y0, y1] = [0.34, 0.74];
    // Planks to the street, a gap between, and a hole to lift it by.
    for (let i = 0; i < 3; i++) {
      const [a, b] = [y0 + (i * (y1 - y0)) / 3, y0 + ((i + 1) * (y1 - y0)) / 3 - 0.008];
      const t = 0.86 + 0.22 * hash01(n * 3 + i, 691);
      quad([l, a, f], [r, a, f], [r, b, f], [l, b, f], c(PLANK, t * 0.84), c(PLANK, t * 1.12));
      quad([l, b, f], [r, b, f], [r, b + 0.008, f], [l, b + 0.008, f], c(DARK, 0.6));
      for (const [s, u] of [[l, -1], [r, 1]] as const) quad([s, a, f], [s, a, back], [s, b, back], [s, b, f], c(PLANK, t * (u < 0 ? 0.6 : 0.68)));
    }
    quad([x - 0.06, 0.6, f + 0.002], [x + 0.06, 0.6, f + 0.002], [x + 0.06, 0.632, f + 0.002], [x - 0.06, 0.632, f + 0.002], c(DARK, 0.45));
    quad([l, y1, f], [r, y1, f], [r, y1, f - 0.022], [l, y1, f - 0.022], c(PLANK, 1.35));
    for (const s of [l, r - 0.022]) quad([s, y1, f], [s + 0.022, y1, f], [s + 0.022, y1, back], [s, y1, back], c(PLANK, 1.2));
    quad([l, 0.7, f], [r, 0.7, f], [r, 0.7, back], [l, 0.7, back], c(DARK, 0.4));
    // Two rows of sleeves, leaning back; a card with a tab stands up here and there.
    const [H, lean] = [0.32, 0.22];
    for (const [side, u] of [-0.157, 0.157].entries()) for (let i = 0; i < cols.length; i++) {
      const zi = z - 0.262 + i * 0.037;
      const card = (i + side * 3 + n) % 6 === 2;
      const hex = card ? CARD : cols[(i + side * 5) % cols.length]!;
      const h = H + (hash01(n * 31 + i * 2 + side, 692) - 0.5) * 0.02 + (card ? 0.012 : 0);
      const at = (dx: number, v: number, out = 0): P => [x + u + dx, 0.66 + v * Math.cos(lean), zi - v * Math.sin(lean) + out];
      const shift = (hash01(n * 17 + i * 2 + side, 693) - 0.5) * 0.012;
      const [a, b] = [shift - 0.148, shift + 0.148];
      quad(at(a, 0), at(b, 0), at(b, h), at(a, h), c(hex, 0.45), c(hex, 0.92));
      quad(at(a, h), at(b, h), at(b, h, -0.007), at(a, h, -0.007), c(card ? CARD : 0xe8e2d2, 1.05));
      if (card) {
        const t = -0.11 + (i % 3) * 0.075;
        quad(at(t, h), at(t + 0.07, h), at(t + 0.065, h + 0.034), at(t + 0.005, h + 0.034), c([0xc9322f, 0x2f5a8a, 0xe9c24a][(i + side) % 3]!), c([0xc9322f, 0x2f5a8a, 0xe9c24a][(i + side) % 3]!, 1.15));
      }
    }
    o.put(k);
  });
  k.afar(() => {
    k.box('shop', x, 0.3, z, 0.66, 0.44, 0.6, PLANK, 0, q.shade);
    k.box('shop', x, 0.74, z, 0.6, 0.2, 0.5, cols[0]!, 0, q.shade);
  });
  for (const [side, u] of [-0.157, 0.157].entries()) k.move(x + u, 0.66, z - 0.262 + cols.length * 0.037 - 0.034, () => print(k, 'sleeve', n + side * 5, 0, 0.16, 0.004, 0.296, 0.32), 0, -0.22);
}

/** The window's: on a ledge on posts, a record half out of every other. */
function inWindow(k: Kit, q: Room, n: number): number {
  for (const [a, b] of [[q.x0, q.d0], [q.d1, q.x1]] as const) {
    const mine = spots({ ...q, d0: b, d1: q.x1, x0: a }, RECORDS.sleeve, 0.24);
    if (!mine.length) continue;
    const [l, r] = [mine[0]! - 0.2, mine[mine.length - 1]! + 0.2];
    k.box('shop', (l + r) / 2, 1.075, -0.21, r - l, 0.022, 0.09, PLANK, 0, q.shade);
    k.fine(() => {
      k.box('shop', (l + r) / 2, 1.097, -0.17, r - l, 0.012, 0.01, 0xb8895a, 0, q.shade);
      for (const x of [l + 0.03, r - 0.03]) k.box('shop', x, 0, -0.23, 0.03, 1.075, 0.03, DARK, 0, q.shade);
    });
    for (const [i, x] of mine.entries()) {
      n += 5;
      const by = q.shade(new THREE.Vector3(x, 1.2, -0.2), new THREE.Vector3(0, 0, 1));
      const out = i % 2 === 0;
      k.move(x - (out ? 0.03 : 0), 1.1, -0.19, () => {
        k.box('shop', 0, 0, 0, 0.32, 0.32, 0.006, 0xf2efe6, 0, q.shade);
        if (out) k.fine(() => {
          const o = new Faces();
          disc(o, 0.075, 0.16, -0.005, 0.15, VINYL[(n + i) % 3]!, by, 28);
          o.put(k);
        });
        print(k, 'sleeve', n, 0, 0.16, 0.004, 0.32, 0.32);
      }, 0, -0.12);
    }
  }
  return n;
}

/** A deck on the counter: its plinth, its plate with one on it, its arm. */
function deck(k: Kit, q: Room, x: number, y: number, z: number, label: number): void {
  const by = q.shade(new THREE.Vector3(x, y + 0.1, z), new THREE.Vector3(0, 0.6, 0.8));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.box('shop', x, y, z, 0.44, 0.09, 0.35, 0x9aa0a6, 0, q.shade);
  k.fine(() => {
    const o = new Faces();
    const [cx, t] = [x - 0.045, y + 0.115];
    o.turned(cx, z, [[0.158, y + 0.09, c(0x6a7076)], [0.158, t, c(0xe0e4e8)], [0.15, t, c(0x8a9096)]], 26);
    const n = 28;
    for (let i = 0; i < n; i++) {
      const at = (j: number, r: number): P => [cx + Math.cos((j / n) * Math.PI * 2) * r, t + 0.003, z + Math.sin((j / n) * Math.PI * 2) * r];
      const s = (j: number): THREE.Color => c(BLACK, 1 + 3.4 * Math.max(0, Math.cos((j / n) * Math.PI * 4 - 1.2)) ** 6);
      o.tri(at(i, 0.05), at(i, 0.15), at(i + 1, 0.15), s(i), s(i), s(i + 1));
      o.tri(at(i, 0.05), at(i + 1, 0.15), at(i + 1, 0.05), s(i), s(i + 1), s(i + 1));
      o.tri([cx, t + 0.003, z], at(i, 0.05), at(i + 1, 0.05), c(label));
    }
    o.turned(x + 0.165, z - 0.11, [[0.03, y + 0.09, c(0x4a5056)], [0.03, y + 0.135, c(0xc8ccd0)], [0, y + 0.14, c(0xe8ecf0)]], 10);
    o.stick([x + 0.165, y + 0.137, z - 0.14], [x + 0.15, y + 0.13, z + 0.05], 0.01, c(0xd8dce0));
    o.stick([x + 0.15, y + 0.13, z + 0.05], [x + 0.09, y + 0.123, z + 0.085], 0.012, c(0xd8dce0));
    o.quad(x - 0.2, y + 0.03, x - 0.17, y + 0.055, z + 0.1765, c(0xe0483a));
    o.put(k);
  });
}

function speaker(k: Kit, q: Room, x: number, y: number, z: number): void {
  k.box('shop', x, y, z, 0.3, 0.5, 0.26, 0x4a2f20, 0, q.shade);
  k.fine(() => {
    const by = q.shade(new THREE.Vector3(x, y + 0.25, z + 0.13), new THREE.Vector3(0, 0, 1));
    const o = new Faces();
    const f = z + 0.1315;
    o.quad(x - 0.135, y + 0.015, x + 0.135, y + 0.485, f, col(BLACK, by * 1.2));
    for (const [v, R] of [[0.17, 0.115], [0.385, 0.055]] as const) {
      const ring = (r0: number, r1: number, a: number, b: number, out: number): void => {
        for (let i = 0; i < 18; i++) {
          const at = (j: number, r: number): P => [x + Math.cos((j / 18) * Math.PI * 2) * r, y + v + Math.sin((j / 18) * Math.PI * 2) * r, f + out];
          const lit = (j: number, t: number): THREE.Color => col(0x6a6e74, by * t * (1 - 0.45 * Math.sin((j / 18) * Math.PI * 2)));
          if (r0 > 0) o.tri(at(i, r0), at(i + 1, r0), at(i + 1, r1), lit(i, a), lit(i + 1, a), lit(i + 1, b));
          o.tri(at(i, r0), at(i + 1, r1), at(i, r1), lit(i, a), lit(i + 1, b), lit(i, b));
        }
      };
      ring(R * 0.92, R, 1.5, 1.7, 0.002);
      ring(R * 0.35, R * 0.92, 0.3, 0.75, 0.001);
      ring(0, R * 0.35, 1.1, 0.6, 0.002);
    }
    o.put(k);
  });
}

/** The back wall: spines to the height of one's chest where there is room for them, ledges of sleeves over them. */
function wall(k: Kit, q: Room, n: number): void {
  const back = -q.depth;
  const w = q.x1 - q.x0;
  const m = (q.x0 + q.x1) / 2;
  const cased = q.depth > 2.2 && w > 2;
  const [cell, rows, D] = [0.37, 4, RECORDS.wall];
  const top = cased ? 0.06 + rows * cell : 0.78;
  const cols = Math.max(1, Math.floor((w - 0.1) / cell));
  const [l, r] = [m - (cols * cell) / 2, m + (cols * cell) / 2];
  const loud = cased && w > 3;
  if (cased) {
    const by = q.shade(new THREE.Vector3(m, 0.8, back + D), new THREE.Vector3(0, 0, 1));
    const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
    k.box('shop', m, top, back + D / 2, r - l + 0.03, 0.028, D, PLANK, 0, q.shade);
    const o = new Faces();
    const f = back + D;
    o.quad(l, 0, r, top, back + 0.05, c(DARK, 0.5));
    for (let i = 0; i <= cols; i++) o.quad(l + i * cell - 0.012, 0, l + i * cell + 0.012, top, f, c(PLANK, 0.92));
    for (let j = 0; j <= rows; j++) o.quad(l, 0.035 + j * cell, r, 0.06 + j * cell, f - 0.001, c(PLANK, 1.05));
    o.put(k);
    k.fine(() => {
      const o = new Faces();
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const [a, y] = [l + i * cell + 0.014, 0.062 + j * cell];
        const N = 13;
        const full = 7 + Math.floor(hash01(i * 7 + j, q.look % 97) * 7);
        for (let s = 0; s < full; s++) {
          const [u0, u1] = [a + ((cell - 0.028) * s) / N, a + ((cell - 0.028) * (s + 1)) / N];
          const hex = [...VINYL, 0xd87a3a, 0x3a7a80, 0xe8d8b8][Math.floor(hash01(i * 91 + j * 17 + s, 694) * 10)]!;
          const h = 0.312 + 0.008 * hash01(i * 13 + j * 5 + s, 695);
          const lean = s === full - 1 && full < N ? 0.05 : 0;
          o.tri([u0 + lean, y, f - 0.03], [u1 + lean, y, f - 0.03], [u1, y + h, f - 0.03], c(hex, 0.62), c(hex, 0.5), c(hex, 0.86));
          o.tri([u0 + lean, y, f - 0.03], [u1, y + h, f - 0.03], [u0, y + h, f - 0.03], c(hex, 0.62), c(hex, 0.86), c(hex, 1.02));
        }
      }
      o.put(k);
    });
    k.afar(() => {
      const o = new Faces();
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) o.quad(l + i * cell + 0.02, 0.07 + j * cell, l + (i + 0.8) * cell, 0.36 + j * cell, f - 0.03, c(VINYL[Math.floor(hash01(i * 91 + j * 17, 694) * 7)]!, 0.6));
      o.put(k);
    });
    if (loud) for (const x of [l + 0.2, r - 0.2]) speaker(k, q, x, top + 0.028, back + 0.16);
  }
  // Two or three ledges of what has just come in: a gap here and there, and one or two gone gold.
  const step = 0.39;
  const many = Math.floor((w - 0.3) / step);
  for (let j = 0; ; j++) {
    const y = top + 0.13 + j * 0.42;
    if (y > 2.42) break;
    const near = loud && y < top + 0.55;
    const at = Array.from({ length: many }, (_, i) => m + (i - (many - 1) / 2) * step).filter((x) => !near || (x > l + 0.55 && x < r - 0.55));
    if (!at.length) continue;
    const [a, b] = [at[0]! - 0.19, at[at.length - 1]! + 0.19];
    k.box('shop', (a + b) / 2, y - 0.024, back + 0.04, b - a, 0.022, 0.07, PLANK, 0, q.shade);
    const by = q.shade(new THREE.Vector3(m, y, back + 0.05), new THREE.Vector3(0, 0, 1));
    for (const [i, x] of at.entries()) {
      n += 7;
      const lot = hash01(i * 11 + j * 5 + (q.look % 89), 696);
      if (lot < 0.13) {
        // Framed: a gold one, on black.
        k.box('shop', x, y, back + 0.03, 0.35, 0.36, 0.03, 0xc09a48, 0, q.shade);
        k.fine(() => {
          const o = new Faces();
          o.quad(x - 0.155, y + 0.02, x + 0.155, y + 0.34, back + 0.046, col(BLACK, by * 1.3));
          const s = (t: number): THREE.Color => col(0xd8a838, by * (0.75 + 0.7 * Math.max(0, Math.cos(2 * t - 1.6)) ** 4));
          for (let g = 0; g < 22; g++) {
            const [p, u] = [(g / 22) * Math.PI * 2, ((g + 1) / 22) * Math.PI * 2];
            const pt = (t: number, R: number): P => [x + Math.cos(t) * R, y + 0.19 + Math.sin(t) * R, back + 0.048];
            o.tri(pt(p, 0.045), pt(p, 0.125), pt(u, 0.125), s(p), s(p), s(u));
            o.tri(pt(p, 0.045), pt(u, 0.125), pt(u, 0.045), s(p), s(u), s(u));
            o.tri([x, y + 0.19, back + 0.048], pt(p, 0.045), pt(u, 0.045), col(0x8a1c22, by));
          }
          o.put(k);
        });
      } else k.move(x, y, back + 0.055, () => {
        k.box('shop', 0, 0, 0, 0.33, 0.33, 0.006, 0x222222, 0, q.shade);
        print(k, 'sleeve', n, 0, 0.165, 0.004, 0.33, 0.33);
      }, 0, -0.09);
    }
  }
}

/** Where whoever serves stands, if there is room for a counter. */
export const serves = (q: Room): number | undefined => (q.depth >= RECORDS.deep && q.x1 - q.x0 >= 2.6 ? -q.depth + 0.72 : undefined);

function counter(k: Kit, q: Room): void {
  if (serves(q) === undefined) return;
  const m = (q.x0 + q.x1) / 2;
  const long = Math.min(2.9, q.x1 - q.x0 - 0.9);
  const [z, top] = [-q.depth + 1.28, 0.98];
  k.box('shop', m, 0, z, long, top - 0.04, 0.5, 0x5a3a26, 0, q.shade);
  k.box('shop', m, top - 0.04, z, long + 0.08, 0.04, 0.58, 0xa8744a, 0, q.shade);
  k.fine(() => {
    // Boards up its front.
    const by = q.shade(new THREE.Vector3(m, 0.6, z + 0.25), new THREE.Vector3(0, 0, 1));
    const o = new Faces();
    const N = Math.round(long / 0.14);
    for (let i = 0; i < N; i++) {
      const [a, b] = [m - long / 2 + (long * i) / N, m - long / 2 + (long * (i + 1)) / N - 0.008];
      const t = by * (0.85 + 0.35 * hash01(i, 697));
      const [lo, hi] = [col(0x6e4830, t * 0.75), col(0x6e4830, t * 1.15)];
      o.tri([a, 0.08, z + 0.252], [b, 0.08, z + 0.252], [b, top - 0.05, z + 0.252], lo, lo, hi);
      o.tri([a, 0.08, z + 0.252], [b, top - 0.05, z + 0.252], [a, top - 0.05, z + 0.252], lo, hi, hi);
    }
    o.put(k);
  });
  const l = m - long / 2;
  deck(k, q, l + 0.3, top, z, 0xc9322f);
  if (long > 1.9) deck(k, q, l + 1.1, top, z, 0xe9c24a);
  k.box('shop', l + (long > 1.9 ? 0.7 : 0.66), top, z, 0.26, 0.08, 0.32, BLACK, 0, q.shade);
  k.fine(() => {
    // What is between the two: sliders, and a row of lights that has gone up as far as it will.
    const o = new Faces();
    const [x, f] = [l + (long > 1.9 ? 0.7 : 0.66), z + 0.1625];
    for (let i = 0; i < 7; i++) o.quad(x - 0.1 + i * 0.03, top + 0.03, x - 0.08 + i * 0.03, top + 0.05, f, col([0x4ad878, 0x4ad878, 0x4ad878, 0x4ad878, 0xf0c040, 0xf0c040, 0xf04a3a][i]!));
    for (let i = 0; i < 4; i++) {
      o.stick([x - 0.09 + i * 0.06, top + 0.081, z - 0.12], [x - 0.089 + i * 0.06, top + 0.081, z + 0.06], 0.004, col(0x6a6e74));
      o.stick([x - 0.102 + i * 0.06, top + 0.083, z - 0.08 + 0.1 * hash01(i, 698)], [x - 0.078 + i * 0.06, top + 0.083, z - 0.0799 + 0.1 * hash01(i, 698)], 0.018, col(0xe8e8ea));
    }
    o.put(k);
  });
  till(k, q.shade, m + long / 2 - 0.42, top, z, 4);
}

/** All but who is in it. `cols`: what colours are in each bin, a row of bins after another as `spots` gives them. */
export function recordShop(k: Kit, q: Room, name: number, cols: readonly number[]): void {
  let n = pictureAt(name, 0);
  let i = 0;
  const N = RECORDS.held;
  const rows = [-0.72, -1.95].filter((z) => q.depth + z > (serves(q) === undefined ? 0.75 : 1.85));
  for (const z of rows) for (const x of spots(q, RECORDS.bin, 0.36)) {
    const mine = Array.from({ length: N }, (_, j) => cols[(i * N + j) % cols.length] ?? VINYL[j % VINYL.length]!);
    bin(k, q, x, z, mine, (n += 5));
    i++;
  }
  n = inWindow(k, q, n);
  wall(k, q, n);
  counter(k, q);
}
