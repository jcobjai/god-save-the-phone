import * as THREE from 'three';
import { dumplingBar } from './dumplingBar';
import { hatch } from './hatch';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { type Room, spots } from './taproom';
import { STEEL, tools } from './trades';

/**
 * GFX-MAP, step 431: what is in the window of a Chinese restaurant, by its name: wun tons folded in rows beside the pans they
 * go in; teapots on steps, the greatest of them jade; or, over the roast ducks (`shops.ts`), lanterns of every size.
 */
export const CANTON = [
  { name: 'dumplings', wall: 0xdcc8a0 },
  { name: 'tea', wall: 0x9ab8a4 },
  { name: 'lanterns', wall: 0xa8622e },
] as const;
export const cantonOf = (look: number): number => (look >>> 14) % CANTON.length;

const GILT = 0xd8a83a;
const DARK = 0x3a1a12;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.68 + 0.26 * n.y + 0.24 * Math.max(0, n.z);

/** As much of a caddy as can be seen from the pavement: its back is to the wall. */
const ROUND = Math.PI * 1.3;
/** Step 568: tea in a caddy, a gilt lid on it, on its label a sprig of three leaves. */
function caddy(k: Kit, x: number, y: number, z: number, which: number): void {
  const [tin, leaf] = ([[0xa8281e, 0x7a1c16], [0x2f5a4a, 0x2f5a4a], [0xc8a24a, 0x8a3020], [0x22324e, 0x22324e]] as const)[which]!;
  k.add('shop', new THREE.CylinderGeometry(0.078, 0.078, 0.2, 5, 1, true, -ROUND / 2, ROUND).translate(x, y + 0.1, z), tin, lit);
  // (One's eye is never over it by much: a lid drawn up to a point.)
  k.add('shop', new THREE.CylinderGeometry(0.012, 0.084, 0.03, 5, 1, true, -ROUND / 2, ROUND).translate(x, y + 0.215, z), GILT, lit);
  k.fine(() => {
    const f = z + 0.081;
    k.add('shop', new THREE.CircleGeometry(0.052, 9).translate(x, y + 0.105, f), 0xf4ecd4);
    for (const [turn, long] of [[0, 0.07], [0.95, 0.052], [-0.95, 0.052]] as const) {
      const at = (up: number, out: number): readonly [number, number, number] => [x + Math.sin(turn) * up + Math.cos(turn) * out, y + 0.072 + Math.cos(turn) * up - Math.sin(turn) * out, f + 0.002];
      k.poly('shop', [at(0, 0), at(long * 0.45, 0.013), at(long, 0), at(long * 0.45, -0.013)], leaf);
    }
  });
}

/** A teapot, its belly `R` across from the middle, its foot at (x, y, z), its spout to the right. */
function teapot(k: Kit, x: number, y: number, z: number, R: number, c: number, seg: number): void {
  const lathe = (pts: readonly (readonly [number, number])[], color: number): void =>
    k.add('shop', new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a * R, b * R)), seg).translate(x, y, z), color, lit);
  lathe([[0.55, 0], [0.6, 0.08], [0.95, 0.42], [1, 0.72], [0.82, 1.08], [0.5, 1.26]], c);
  lathe([[0.54, 1.24], [0.42, 1.36], [0.1, 1.44], [0.14, 1.56], [0, 1.64]], c);
  const tube = (pts: readonly (readonly [number, number])[], r: number): void =>
    k.add('shop', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([a, b]) => new THREE.Vector3(x + a * R, y + b * R, z))), k.lean ? 5 : 7, r * R, k.lean ? 4 : 5), c, lit);
  tube([[0.88, 0.45], [1.25, 0.62], [1.4, 1.0], [1.62, 1.2]], 0.12);
  tube([[-0.8, 1.05], [-1.3, 1.12], [-1.42, 0.7], [-0.92, 0.42]], 0.08);
}

/** (`far`: behind others: fewer sides to it.) */
export function lantern(k: Kit, x: number, y: number, z: number, R: number, c: number, far = false): void {
  k.rod('shop', [x, 3.05, z], [x, y + R * 0.8, z], 0.005, DARK, 4);
  k.add('bulb', new THREE.SphereGeometry(R, k.lean ? (far ? 8 : 10) : 16, k.lean ? (far ? 5 : 6) : 7).scale(1, 0.8, 1).translate(x, y, z), c, (p) => 0.72 + 0.28 * Math.abs(Math.cos(Math.atan2(p.z - z, p.x - x) * 6)));
  for (const s of [-1, 1]) k.tube('shop', x, y + s * R * 0.78 - 0.012, z, R * 0.45, R * 0.45, 0.026, GILT, far ? 7 : 10);
  k.rod('shop', [x, y - R * 0.8, z], [x, y - R * 0.8 - 0.16, z], 0.014, GILT, 5);
}

/** Step 589: blue and white plates stood along a high rail, bowls in piles between them. */
function china(k: Kit, m: number, y: number, back: number, len: number): void {
  k.box('shop', m, y, back + 0.09, len, 0.03, 0.16, DARK, 0, lit);
  k.box('shop', m, y + 0.045, back + 0.165, len, 0.012, 0.012, DARK, 0, lit);
  const n = Math.floor(len / 0.3);
  for (let i = 0; i < n; i++) {
    const x = m + (i - (n - 1) / 2) * (len / n);
    if (i % 4 === 3) {
      for (let j = 0; j < 4; j++) k.add('shop', new THREE.CylinderGeometry(0.075, 0.042, 0.05, 8, 1, true).translate(x, y + 0.055 + j * 0.036, back + 0.09), j % 2 ? 0xe9ebe6 : 0x4468a0, lit);
      continue;
    }
    const R = 0.125;
    const lean = (g: THREE.BufferGeometry, out: number): THREE.BufferGeometry => g.translate(0, R, out).rotateX(-0.16).translate(x, y + 0.03, back + 0.085);
    k.add('shop', lean(new THREE.CircleGeometry(R, 14), 0), 0xe9ebe6, (p) => 0.84 + (p.y - y) * 0.6);
    k.fine(() => {
      k.add('shop', lean(new THREE.RingGeometry(R * 0.84, R * 0.95, 14, 1), 0.003), 0x35598f);
      // In the middle a fish, a flower or a wave.
      const mid = (g: THREE.BufferGeometry): void => k.add('shop', lean(g, 0.004), 0x35598f);
      const kind = i % 4;
      if (kind === 0) {
        mid(new THREE.CircleGeometry(0.05, 9).scale(1, 0.5, 1));
        mid(new THREE.CircleGeometry(0.032, 3).rotateZ(Math.PI).scale(1, 0.9, 1).rotateZ(Math.PI).translate(-0.055, 0, 0));
      } else if (kind === 1) for (let j = 0; j < 5; j++) mid(new THREE.CircleGeometry(0.02, 6).translate(Math.cos(j * 1.257 + 0.3) * 0.036, Math.sin(j * 1.257 + 0.3) * 0.036, 0));
      else for (const up of [-0.03, 0, 0.03]) mid(new THREE.RingGeometry(0.036, 0.046, 7, 1, 0.4, 2.35).translate(0, up - 0.022, 0));
    });
  }
}

/** Step 589: what the pans are worked with, on hooks under the shelf: a ladle, a net on a cane handle, a chopper. */
function ladles(k: Kit, m: number, y: number, z: number, len: number): void {
  k.rod('shop', [m - len / 2, y, z], [m + len / 2, y, z], 0.009, STEEL, 5);
  const n = Math.floor(len / 0.2);
  for (let i = 0; i < n; i++) {
    const x = m + (i - (n - 1) / 2) * (len / n);
    const kind = (i * 2 + (i >> 2)) % 3;
    const long = kind === 2 ? 0.12 : 0.27 + (i % 2) * 0.03;
    k.rod('shop', [x, y - 0.01, z + 0.012], [x, y - long, z + 0.012], kind ? 0.011 : 0.007, kind ? 0xb98a4c : STEEL, 4);
    if (kind === 0) k.ball('shop', x, y - long - 0.035, z + 0.03, 0.045, STEEL, 0.8, 8);
    else if (kind === 1) {
      k.add('shop', new THREE.CircleGeometry(0.066, 10).translate(x, y - long - 0.06, z + 0.012), 0xc9a24a, lit);
      k.fine(() => {
        for (const o of [-0.035, 0, 0.035]) {
          const h = Math.sqrt(0.064 ** 2 - o * o);
          k.poly('shop', [[x + o - 0.003, y - long - 0.06 - h, z + 0.015], [x + o + 0.003, y - long - 0.06 - h, z + 0.015], [x + o + 0.003, y - long - 0.06 + h, z + 0.015], [x + o - 0.003, y - long - 0.06 + h, z + 0.015]], 0x6a5020);
          k.poly('shop', [[x - h, y - long - 0.063 + o, z + 0.015], [x + h, y - long - 0.063 + o, z + 0.015], [x + h, y - long - 0.057 + o, z + 0.015], [x - h, y - long - 0.057 + o, z + 0.015]], 0x6a5020);
        }
      });
    } else k.box('shop', x + 0.02, y - long - 0.16, z + 0.012, 0.09, 0.17, 0.004, 0xaab0b4, 0, lit);
  }
}

/** Step 619: behind a dumpling shop's counter: caddies by threes, pots by twos, bowls in piles; a rail of plates over them. */
export function teaWall(k: Kit, q: Room): void {
  const { m, w, back, box } = tools(k, q);
  const len = w - 0.7;
  if (len < 0.5) return;
  china(k, m, 2.05, back, len);
  for (const [row, y] of [1.15, 1.6].entries()) {
    box(m, y, back + 0.2, len, 0.03, 0.28, DARK);
    const n = Math.floor((len - 0.1) / 0.27);
    for (let i = 0; i < n; i++) {
      const x = m + (i - (n - 1) / 2) * 0.27;
      const at = (i + row * 3) % 7;
      const set = Math.floor((i + row * 3) / 7) + row;
      if (at < 3) caddy(k, x, y + 0.03, back + 0.2, (set + at) % 4);
      else if (at < 5) teapot(k, x - 0.01, y + 0.03, back + 0.2, 0.078, [0x6a3a24, 0xf0eee4, 0x35598a, 0x7a9a84, 0x8a3020][(set * 2 + at) % 5]!, k.lean ? 7 : 14);
      else for (let j = 0; j < 4; j++) k.add('shop', new THREE.CylinderGeometry(0.08, 0.045, 0.055, 8, 1, true).translate(x, y + 0.058 + j * 0.038, back + 0.2), (j + at) % 2 ? 0xe9ebe6 : 0x4468a0, lit);
    }
  }
}

/** Step 619: `n` bamboo steamers one on another, seen from the pavement (no backs), buns on the top one: pleated, or split and red inside. */
export function steamers(k: Kit, shade: (p: THREE.Vector3, n: THREE.Vector3) => number, x: number, y: number, z: number, n: number, seed: number): void {
  const by = shade(new THREE.Vector3(x, y + 0.2, z), new THREE.Vector3(0, 0, 1));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.fine(() => {
    const o = new Faces();
    const A = 12;
    const P = (i: number, r: number, h: number): number[] => [x + Math.cos((i / A) * Math.PI) * r, h, z + Math.sin((i / A) * Math.PI) * r];
    const band = (r: number, h0: number, h1: number, tone: (i: number) => THREE.Color): void => {
      for (let i = 0; i < A; i++) {
        o.tri(P(i, r, h0), P(i + 1, r, h0), P(i + 1, r, h1), tone(i));
        o.tri(P(i, r, h0), P(i + 1, r, h1), P(i, r, h1), tone(i));
      }
    };
    /** Rounder to the eye: darker towards its sides. */
    const turn = (i: number): number => 0.62 + 0.42 * Math.sin(((i + 0.5) / A) * Math.PI);
    for (let j = 0; j < n; j++) {
      const h = y + j * 0.125;
      const cane = [0xd8b070, 0xc89a58, 0xe0bc80][(j + seed) % 3]!;
      band(0.208, h, h + 0.122, (i) => c(cane, turn(i) * (i % 2 ? 0.9 : 1.04)));
      band(0.214, h + 0.012, h + 0.034, (i) => c(0x9a6a34, turn(i)));
      band(0.214, h + 0.094, h + 0.114, (i) => c(0x9a6a34, turn(i) * 1.1));
    }
    const top = y + n * 0.125 - 0.003;
    o.turned(x, z, [[0.208, top, c(0xe8c890)], [0.19, top, c(0xe8c890)], [0.186, top - 0.028, c(0x8a6030)], [0, top - 0.028, c(0xb88a50)]], 14);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 2.5 + seed;
      const r = i === 5 ? 0 : 0.122;
      const [bx, bz, b] = [x + Math.cos(a) * r, z + Math.sin(a) * r, top - 0.028];
      o.turned(bx, bz, [[0.05, b, c(0xd8cebc)], [0.06, b + 0.026, c(0xf4ece0)], [0.046, b + 0.056, c(0xfdf8ee)], [0.014, b + 0.074, c(0xf4eadc)]], 8);
      const split = seed % 3 === 1;
      // The pleats, drawn together at the top; or it has burst, as it should.
      for (let j = 0; j < 6; j++) {
        const t = (j / 6) * Math.PI * 2;
        const at = (q: number, w: number, h: number): number[] => [bx + Math.cos(t) * q - Math.sin(t) * w, h, bz + Math.sin(t) * q + Math.cos(t) * w];
        if (!split) o.tri(at(0.008, 0, b + 0.079), at(0.047, -0.004, b + 0.0585), at(0.047, 0.004, b + 0.0585), c(0xc8bca6));
        else if (j % 2) o.tri(at(0.044, 0, b + 0.062), at(-0.004, -0.014, b + 0.078), at(-0.004, 0.014, b + 0.078), c(0x9a2c1c));
      }
      if (!split) o.turned(bx, bz, [[0.012, b + 0.076, c(0xc9303a)], [0, b + 0.081, c(0xe04a4a)]], 5);
    }
    o.put(k);
  });
  k.afar(() => {
    k.tube('shop', x, y, z, 0.21, 0.21, n * 0.125, 0xc89a58, 20);
    k.tube('shop', x, y + n * 0.125, z, 0.17, 0.12, 0.05, 0xf8f2e6, 14);
  });
}

export function canton(k: Kit, q: Room, kind: number): void {
  const { m, w, back, box, pick } = tools(k, q);
  const { name } = CANTON[kind]!;
  if (name === 'lanterns') {
    // As many as the ceiling will take, no two rows at one height.
    if (q.depth < 1.8) return;
    for (const [i, z] of [-0.95, -1.65].entries()) {
      if (z < back + 0.5) continue;
      const n = Math.max(1, Math.floor((w - 0.5) / 0.72));
      for (let j = 0; j < n; j++) {
        const x = q.x0 + 0.25 + ((w - 0.5) * (j + 0.5)) / n;
        lantern(k, x, 2.62 - ((j * 2 + i) % 3) * 0.13 + (i ? 0.05 : 0), z, [0.17, 0.12, 0.21][(j + i) % 3]!, (j + i) % 4 === 3 ? 0xf0a83a : 0xe0402a, i > 0);
      }
    }
    return;
  }
  const places = spots(q, 0.62, 0.31);
  if (name === 'tea') {
    const grand = [...places].sort((a, b) => Math.abs(b - (q.d0 + q.d1) / 2) - Math.abs(a - (q.d0 + q.d1) / 2))[places.length > 3 ? 1 : 0];
    for (const [i, x] of places.entries()) {
      for (const [s, h] of [0.5, 0.74, 0.98].entries()) box(x, 0, -0.26 - s * 0.21, 0.61, h, 0.21, s % 2 ? 0x4a2418 : 0x3a1a12);
      if (x === grand) {
        // The jade one, on a cushion, before a gilt sun.
        box(x, 0.98, -0.68, 0.46, 0.05, 0.2, 0xa8281e);
        teapot(k, x - 0.02, 0.76, -0.45, 0.2, 0x4fae84, k.lean ? 14 : 24);
        continue;
      }
      for (const [s, h] of [0.5, 0.74, 0.98].entries()) {
        const n = s + 1 === 3 ? 2 : 1;
        for (let j = 0; j < n; j++) {
          const px = x + (n === 2 ? (j - 0.5) * 0.3 : (i + s) % 2 ? 0.08 : -0.08);
          if ((i + s + j) % 3 === 2) caddy(k, px, h, -0.26 - s * 0.21, pick([0, 1, 2]));
          else teapot(k, px, h, -0.26 - s * 0.21, 0.068, pick([0x6a3a24, 0xf0eee4, 0x35598a, 0x7a9a84, 0x8a3020]), k.lean ? 8 : 14);
        }
        if (n === 1) for (const e of [0.22, 0.29]) k.tube('shop', x + ((i + s) % 2 ? -e : e), h, -0.24 - s * 0.21, 0.028, 0.017, 0.035, 0xf4f2ea, 9);
      }
    }
    if (q.depth < 2) return;
    // A moon in the back wall, latticed, and shelves of tins either side of it.
    const R = Math.min(0.72, w * 0.16);
    k.box('bulb', m, 1.9 - R * 0.72, back + 0.03, R * 1.44, R * 1.44, 0.01, 0xf2dca8);
    k.add('bulb', new THREE.CircleGeometry(R, 30).translate(m, 1.9, back + 0.042), 0xf2dca8);
    k.add('shop', new THREE.TorusGeometry(R, 0.05, 6, 34).translate(m, 1.9, back + 0.06), DARK, lit);
    for (const a of [-0.5, 0, 0.5]) {
      const half = Math.sqrt(1 - a * a) * R;
      k.rod('shop', [m - half, 1.9 + a * R, back + 0.06], [m + half, 1.9 + a * R, back + 0.06], 0.014, DARK, 4);
      k.rod('shop', [m + a * R, 1.9 - half, back + 0.06], [m + a * R, 1.9 + half, back + 0.06], 0.014, DARK, 4);
    }
    for (const s of [-1, 1]) {
      const [a, b] = s < 0 ? [q.x0 + 0.25, m - R - 0.2] : [m + R + 0.2, q.x1 - 0.25];
      if (b - a < 0.5) continue;
      for (const y of [1.3, 1.72, 2.14]) {
        box((a + b) / 2, y, back + 0.15, b - a, 0.03, 0.24, DARK);
        for (let x = a + 0.12, i = 0; x < b - 0.08; x += 0.25, i++) caddy(k, x, y + 0.03, back + 0.15, (i + Math.round(y * 5)) % 4);
      }
    }
    return;
  }
  // Wun tons, in rows as they were folded, on floured boards; pans on the boil (step 684: `dumplingBar.ts`); bowls; somebody folding the next.
  const pots = dumplingBar(k, q);
  let hands = q.depth > 2.2 ? 1 : 0;
  for (const [i, x] of places.entries()) {
    if (pots.includes(x)) continue;
    if (hands > 0 && Math.abs(x - (q.d0 + q.d1) / 2) > 0.95) { hands--; k.somebody(x, 0.02, -1.12, 0, 0xf4f0e6, 0xa8281e); }
    else if (i % 3 === 2) for (const e of [-0.15, 0.05]) for (let j = 0; j < 6; j++) k.tube('shop', x + e, 0.83 + j * 0.032, -0.7, 0.075, 0.04, 0.05, j % 2 ? 0xf4f2ea : 0x3a6098, 11, j < 5);
  }
  if (w < 1.4) return;
  ladles(k, m, 1.24, back + 0.05, w - 0.7);
  china(k, m, 2.16, back, w - 0.5);
  if (q.depth < 1.45 || w < 2.4) {
    // (Step 690: too shallow for the piles: a hatch through to the kitchen.)
    hatch(k, q);
    return;
  }
  // Steamers up the back wall in piles, on a shelf; a gilt dish over them.
  const n = Math.floor((w - 0.7) / 0.5);
  box(m, 1.3, back + 0.24, w - 0.5, 0.04, 0.42, DARK);
  for (let i = 0; i < n; i++) {
    const x = m + (i - (n - 1) / 2) * 0.5;
    for (let j = 0, top = 2 + ((i * 3 + q.look) % 4); j < top; j++) {
      k.tube('shop', x, 1.34 + j * 0.125, back + 0.25, 0.19, 0.19, 0.105, [0xd8b070, 0xc89a58, 0xe0bc80][j % 3]!, 14, j < top - 1);
      k.tube('shop', x, 1.37 + j * 0.125, back + 0.25, 0.195, 0.195, 0.022, 0x9a6a34, 14, true);
    }
  }
  for (let i = 0; i < 3 && w > 3 && q.depth > 2; i++) lantern(k, m + (i - 1) * w * 0.28, 2.62, Math.max(back + 0.6, -1.5), 0.17, 0xf0b04a);
}
