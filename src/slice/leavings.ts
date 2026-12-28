import * as THREE from 'three';
import { Rng } from '../core/rng';
import { lookOf } from './dining';
import { Faces, col } from './faces';
import { onHanger, onWall } from './garment';
import type { Kit } from './kit';
import { mannequin } from './mannequin';
import { type Room, spots } from './taproom';
import { STEEL, tools } from './trades';

/**
 * GFX-MAP, step 725: what a shop between two shops looks like, by its name. One to let has been stripped back to the house it was:
 * its paper hanging off, the agents' boards in a corner. One that is still closing down is still open, as it has been for years. One
 * where there will be more sweets is half pink already, with a lamp on a stand and the stock on a pallet.
 */
export type Left = 'gone' | 'going' | 'coming';
const BY = new Map<number, Left>([['TO LET', 'gone'], ['STILL CLOSING DOWN', 'going'], ['MORE CANDY SOON', 'coming']].map(([n, l]) => [lookOf(`sg:${n}`), l as Left]));
export const leftOf = (look: number): Left | undefined => BY.get(look);

/** A strip along the wall between two ragged lines, `cols` a strip in turn, each `step` wide. */
function ragged(f: Faces, x0: number, x1: number, step: number, low: (i: number) => number, high: (i: number) => number, z: number, cols: readonly THREE.Color[]): void {
  const n = Math.max(1, Math.round((x1 - x0) / step));
  const s = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [x0 + i * s, x0 + (i + 1) * s, cols[i % cols.length]!];
    f.tri([a, low(i), z], [b, low(i + 1), z], [b, high(i + 1), z], c);
    f.tri([a, low(i), z], [b, high(i + 1), z], [a, high(i), z], c);
  }
}

/** The paper the parlour had, torn round its edges, plaster and brick where it and the wall came off; a length of it hanging. */
export function oldPaper(k: Kit, q: Room): void {
  const { w, back } = tools(k, q);
  const r = new Rng(q.look ^ 0x51a);
  const f = new Faces();
  const [GREEN, PALE, ROSE, PLASTER] = [col(0x6f7d68), col(0x8c9680), col(0x9a5f58), col(0xa39a88)];
  const [a, b] = [q.x0 + w * 0.06, q.x0 + w * 0.62];
  // Torn in long slants, not in teeth: a tear goes on the way it went.
  const tear = (from: number, to: number): number[] => {
    let [y, way] = [(from + to) / 2, 0.05];
    return Array.from({ length: 80 }, () => {
      if (r.next() < 0.35) way = (r.next() - 0.5) * 0.22;
      y += way + (r.next() - 0.5) * 0.03;
      if (y < from || y > to) [y, way] = [Math.max(from, Math.min(to, y)), -way * 0.6];
      return y;
    });
  };
  const [lows, highs] = [tear(0.3, 0.75), tear(2.2, 2.75)];
  const edge = (l: number[], i: number): number => l[i % 80]!;
  // Bare plaster round it, wider than it.
  ragged(f, a - Math.min(0.16, w * 0.05), b + 0.2, 0.17, (i) => edge(lows, i + 7) - 0.24, (i) => Math.min(3.05, edge(highs, i + 11) + 0.24), back + 0.006, [PLASTER, col(0x9b9280)]);
  ragged(f, a, b, 0.14, (i) => edge(lows, i), (i) => edge(highs, i), back + 0.009, [GREEN, PALE]);
  // A sprig on every other stripe.
  const n = Math.max(1, Math.round((b - a) / 0.14));
  const s = (b - a) / n;
  k.fine(() => {
    const g = new Faces();
    for (let i = 1; i < n; i += 2)
      for (let y = 0.8 + ((i >> 1) % 2) * 0.13; y < 2.25; y += 0.26) {
        const x = a + (i + 0.5) * s;
        g.quad(x - 0.022, y, x + 0.022, y + 0.04, back + 0.0105, ROSE, 0.012);
        g.quad(x - 0.004, y - 0.05, x + 0.004, y, back + 0.0105, GREEN);
      }
    g.put(k);
  });
  // Where the plaster came with it: brick, course by course.
  const [bx, by] = [a + (b - a) * 0.66, 1.15];
  for (let j = 0; j < 8; j++) {
    const half = Math.sin(((j + 0.7) / 8.4) * Math.PI) * Math.min(0.62, w * 0.12);
    f.quad(bx - half - 0.03, by + j * 0.085, bx + half + 0.03, by + (j + 1) * 0.085, back + 0.011, col(0x857b6c));
    for (let x = bx - half; x < bx + half - 0.03; x += 0.22) f.quad(x, by + j * 0.085 + 0.012, Math.min(bx + half, x + 0.205), by + (j + 1) * 0.085, back + 0.013, col([0x7a4332, 0x8a5038, 0x69392c][r.int(3)]!));
  }
  // A length that has let go at the top and hangs over, its white back to the street.
  const hx = a + s * Math.max(1, Math.floor(n * 0.3));
  const curl = Array.from({ length: 9 }, (_, i) => (i / 8) * Math.PI * 1.15).map((t) => [2.3 + Math.sin(t) * 0.16 - (t > 2 ? (t - 2) * 0.45 : 0), back + 0.02 + (1 - Math.cos(t)) * 0.11] as const);
  for (let i = 0; i + 1 < curl.length; i++) {
    const [[y0, z0], [y1, z1]] = [curl[i]!, curl[i + 1]!];
    const c = col(0xc8bfa8, 0.6 + 0.4 * (i / 8));
    f.tri([hx, y0, z0], [hx + s * 3, y0, z0], [hx + s * 3, y1, z1], c);
    f.tri([hx, y0, z0], [hx + s * 3, y1, z1], [hx, y1, z1], c);
  }
  f.put(k);
}

/** The agents' boards of all who have had it on their books, on their posts, leaning in a corner; a broom, and what it swept up. */
export function agentsBoards(k: Kit, q: Room): void {
  const { box } = tools(k, q);
  if (q.depth < 2 || q.x1 - q.x0 < 3) return;
  const right = q.d0 - q.x0 > q.x1 - q.d1 ? q.x0 : q.x1;
  const way = right === q.x1 ? -1 : 1;
  const back = -q.depth;
  const lean = 0.13;
  ([[0xa8322c, 0xd8d2c4], [0x2c4a78, 0xd8d2c4], [0xc8b060, 0x2a4a38]] as const).forEach(([c, stripe], i) =>
    k.move(right + way * (0.62 + i * 0.2), 0.03, back + 0.42 + i * 0.13, () => {
      box(0, 0, 0, 0.06, 2.1, 0.04, 0x8f7c5c);
      box(0, 1.3, 0.03, 0.72, 0.7, 0.018, c, 0.003);
      box(0, 1.42, 0.041, 0.72, 0.16, 0.002, stripe);
      box(0, 1.84, 0.041, 0.4, 0.05, 0.002, stripe);
    }, 0, -lean));
  const bx = q.x0 + q.x1 - right - way * 0.34;
  k.rod('shop', [bx, 0.12, back + 0.55], [bx, 1.5, back + 0.12], 0.014, 0xa08a5c, 6);
  box(bx, 0.03, back + 0.58, 0.42, 0.1, 0.08, 0x5a3a28, 0.01);
  for (const [dx, dz, R] of [[0.45, 0.75, 0.2], [0.58, 0.68, 0.13], [0.36, 0.64, 0.1]] as const) k.ball('shop', bx - way * dx, 0.02 + R * 0.36, back + dz, R, 0x6e675a, 0.36, 9);
}

/** Paper stars on the glass, each with an arrow down, in the colours nothing else is. */
function stars(k: Kit, q: Room): void {
  const HUES = [0xff8a1c, 0xffe23a, 0xff4f86];
  spots(q, 1.15, 0.32).forEach((x, i) => {
    const f = new Faces();
    const [y, R, z] = [i % 2 ? 1.72 : 1.98, 0.27, -0.1];
    const c = col(HUES[i % 3]!);
    const p = (t: number, by: number, dz = 0): number[] => [x + Math.cos(t) * by, y + Math.sin(t) * by, z + dz];
    for (let n = 0; n < 16; n++) {
      const t = (n / 16) * Math.PI * 2 + 0.1 * i;
      const [l, m, o] = [t - Math.PI / 16, t, t + Math.PI / 16];
      f.tri([x, y, z], p(l, R * 0.78), p(m, R), c);
      f.tri([x, y, z], p(m, R), p(o, R * 0.78), c);
    }
    const d = col(0xb01c18);
    f.quad(x - 0.045, y - 0.02, x + 0.045, y + 0.15, z + 0.004, d);
    f.tri([x - 0.115, y - 0.02, z + 0.004], [x, y - 0.16, z + 0.004], [x + 0.115, y - 0.02, z + 0.004], d);
    f.put(k);
  });
}

/** Everything must go, and has been going for years: strip lights, a wall of empty pegs, rails with four things on them, bare dummies. */
export function lastDays(k: Kit, q: Room): void {
  const { back, r, box, pick, across } = tools(k, q);
  const RANGE = [0xb8485a, 0x4a6a8a, 0xc8a24a, 0x5a7a5a, 0x8a5a8a, 0x2f3a4a];
  if (q.depth > 1.6) for (const x of across(2.4, 0.2)) {
    box(x, 2.96, -q.depth * 0.5, 0.16, 0.05, 1.3, 0xd8d8d4);
    k.box('bulb', x, 2.935, -q.depth * 0.5, 0.05, 0.03, 1.22, 0xf4f8ff);
  }
  // The wall: boards with a groove between them, pegs in rows, something still on one in five.
  const f = new Faces();
  f.quad(q.x0 + 0.05, 0.35, q.x1 - 0.05, 2.65, back + 0.01, col(0xcfc8b8));
  for (let y = 0.5; y < 2.6; y += 0.15) f.quad(q.x0 + 0.05, y, q.x1 - 0.05, y + 0.022, back + 0.012, col(0x8f8878));
  f.put(k);
  for (const [j, y] of [2.36, 1.61, 1.01].entries())
    for (const [i, x] of across(0.62, 0.2).entries()) {
      k.rod('shop', [x, y, back + 0.01], [x, y + 0.015, back + 0.14], 0.007, STEEL, 4);
      if ((i * 3 + j * 2 + (q.look % 5)) % 5 === 0) onWall(k, q.shade, x, y - 0.06, back + 0.07, pick(RANGE), i + j);
    }
  stars(k, q);
  // In the window, dummies with nothing on; one has kept a hat.
  if (q.depth >= 1.4) spots(q, 2.1, 0.42).forEach((x, i) => {
    box(x, 0, -0.55, 0.56, 0.05, 0.5, 0x9a958a);
    k.move(x, 0.11, -0.55, () => mannequin(k, { top: i % 3 === 2 ? pick(RANGE) : 0xcabfae, legs: 0xcabfae, coat: 0, pose: i % 3, hat: i % 3 === 1 ? 2 : 0 }), (r.next() - 0.5) * 0.9);
  });
  if (q.depth < 2.9) return;
  // Rails with more hangers than clothes, and a wire bin of odd things.
  const z = back + 1.15;
  across(1.6, 0.25).forEach((x, i) => {
    if (i % 2) {
      const cage = (y: number): void => {
        for (const e of [-1, 1]) {
          k.rod('shop', [x - 0.42, y, z + e * 0.3], [x + 0.42, y, z + e * 0.3], 0.01, STEEL, 4);
          k.rod('shop', [x + e * 0.42, y, z - 0.3], [x + e * 0.42, y, z + 0.3], 0.01, STEEL, 4);
        }
      };
      for (const y of [0.3, 0.5, 0.78]) cage(y);
      for (const e of [-0.42, 0.42]) for (const d of [-0.3, 0, 0.3]) k.rod('shop', [x + e, 0.02, z + d], [x + e, 0.8, z + d], 0.01, STEEL, 4);
      for (let n = -0.28; n < 0.3; n += 0.14) for (const d of [-0.3, 0.3]) k.rod('shop', [x + n, 0.3, z + d], [x + n, 0.78, z + d], 0.005, STEEL, 3);
      for (let n = 0; n < 9; n++) k.ball('shop', x + (r.next() - 0.5) * 0.56, 0.42 + (n % 3) * 0.09, z + (r.next() - 0.5) * 0.34, 0.13, RANGE[n % 6]!, 0.6, 7);
      return;
    }
    for (const a of [-0.6, 0.6]) {
      k.rod('shop', [x + a, 0.02, z], [x + a, 1.5, z], 0.015, STEEL, 6);
      k.rod('shop', [x + a, 0.04, z - 0.24], [x + a, 0.04, z + 0.24], 0.015, STEEL, 5);
    }
    k.rod('shop', [x - 0.6, 1.5, z], [x + 0.6, 1.5, z], 0.015, STEEL, 6);
    for (let n = 0; n < 11; n++) {
      const at = x - 0.52 + n * 0.1;
      if ([1, 2, 6, 9].includes(n)) onHanger(k, q.shade, at, 1.48, z, RANGE[(n + i) % 6]!, 0.75, (r.next() - 0.5) * 0.3);
      else {
        for (const e of [-1, 1]) k.rod('shop', [at, 1.44, z], [at + 0.02 * e, 1.37, z + e * 0.19], 0.007, 0x2a2a2c, 4);
        k.rod('shop', [at, 1.52, z], [at, 1.44, z], 0.004, STEEL, 3);
      }
    }
  });
}

/** Pink as far as they have got, roller by roller; a lamp on a stand that shows it; cartons on a pallet; a sweet as big as a wheel. */
export function halfPink(k: Kit, q: Room): void {
  const { w, back, box } = tools(k, q);
  const r = new Rng(q.look ^ 0x77);
  const f = new Faces();
  const [WALL, DONE] = [col(0xd884a6), q.x0 + w * 0.68];
  // Brightest where the lamp is.
  const lx = q.x0 + w * 0.36;
  const n = Math.max(3, Math.round((DONE - q.x0 - 0.04) / 0.24));
  const s = (DONE - q.x0 - 0.04) / n;
  const lit = (x: number, y: number): THREE.Color => WALL.clone().multiplyScalar(0.42 + 0.85 / (1 + ((x - lx) ** 2 * 1.4 + (y - 1.5) ** 2 * 1.6)));
  for (let i = 0; i < n; i++) {
    const [a, b] = [q.x0 + 0.04 + i * s, q.x0 + 0.04 + (i + 1) * s];
    const [lo, hi] = [0.12 + (i > n - 3 ? 0.5 + r.next() * 0.6 : 0), 2.62 + r.next() * 0.3 - (i > n - 3 ? 0.4 : 0)];
    for (let j = 0; j < 6; j++) {
      const [y0, y1] = [lo + ((hi - lo) * j) / 6, lo + ((hi - lo) * (j + 1)) / 6];
      f.tri([a, y0, back + 0.02], [b, y0, back + 0.02], [b, y1, back + 0.02], lit(a, y0), lit(b, y0), lit(b, y1));
      f.tri([a, y0, back + 0.02], [b, y1, back + 0.02], [a, y1, back + 0.02], lit(a, y0), lit(b, y1), lit(a, y1));
    }
  }
  f.put(k);
  const clear = (x: number, half: number, z: number): boolean => z < -0.95 || x + half < q.d0 || x - half > q.d1;
  if (q.depth >= 2.2) {
    // The lamp: three legs, a yellow case, its light to the wall.
    const z = back + 1.0;
    for (const t of [0.4, 2.5, 4.6]) k.rod('shop', [lx + Math.cos(t) * 0.34, 0.03, z + Math.sin(t) * 0.34], [lx, 0.75, z], 0.012, 0x2a2a2c, 5);
    k.rod('shop', [lx, 0.72, z], [lx, 1.35, z], 0.013, 0x2a2a2c, 6);
    box(lx, 1.32, z, 0.3, 0.22, 0.08, 0xe0a820, 0.01);
    k.box('bulb', lx, 1.345, z - 0.045, 0.24, 0.17, 0.008, 0xfff4d8);
    // (Its back is dark; a little of it comes round the edge.)
    k.box('bulb', lx, 1.545, z - 0.03, 0.24, 0.006, 0.05, 0xfff0c8);
  }
  // The stock, before there is anywhere to put it.
  const px = q.x1 - Math.max(0.6, Math.min(0.95, w * 0.2));
  const pz = Math.max(back + 0.6, -1.7);
  if (q.depth >= 2.2 && clear(px, 0.6, pz + 0.45)) {
    for (const d of [-0.36, 0, 0.36]) box(px, 0.02, pz + d, 1.1, 0.1, 0.1, 0x8a6c42);
    for (let i = 0; i < 6; i++) box(px - 0.46 + i * 0.184, 0.12, pz, 0.14, 0.025, 0.84, 0xa58454);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++) {
        if (j === 2 && i === 1) continue;
        const [x, y] = [px - 0.36 + i * 0.36 + (j - 1) * 0.012, 0.146 + j * 0.34];
        box(x, y, pz, 0.345, 0.335, 0.78, [0xf09abc, 0xf6c6d6, 0x9ad4d0][(i + j) % 3]!, 0.006);
        box(x, y + 0.336, pz, 0.06, 0.003, 0.78, 0xd8c8a0);
        box(x, y + 0.24, pz + 0.391, 0.06, 0.095, 0.002, 0xd8c8a0);
      }
  }
  // In the window, a lollipop as high as a man, still in its film.
  spots(q, 2.6, 0.5).slice(0, 2).forEach((x, i) => {
    const [z, R] = [-0.5, 0.36];
    k.move(x, 0.02, z, () => {
      k.tube('shop', 0, 0, 0, 0.24, 0.2, 0.09, 0xf2ece4, 14);
      k.rod('shop', [0, 0.05, 0], [0, 1.35, 0], 0.026, 0xf6f0e8, 8);
      const g = new Faces();
      const [arms, rings, seg] = [6, 5, k.lean ? 36 : 60];
      const C = i ? [col(0x58b8c8), col(0xf4f0e8)] : [col(0xe8487a), col(0xf8f0ea)];
      for (const side of [1, -1])
        for (let ring = 0; ring < rings; ring++)
          for (let q0 = 0; q0 < seg; q0++) {
            const at = (ri: number, qi: number): number[] => {
              const [t, d] = [(qi / seg) * Math.PI * 2 + (ri / rings) * 1.5, (ri / rings) * R];
              return [Math.cos(t) * d, 1.62 + Math.sin(t) * d, side * 0.06 * Math.sqrt(Math.max(0, 1 - (ri / rings) ** 3))];
            };
            const c = C[Math.floor((q0 / seg) * arms * 2) % 2]!.clone().multiplyScalar(side > 0 ? 1 - ring * 0.05 : 0.7);
            g.tri(at(ring, q0), at(ring + 1, q0), at(ring + 1, q0 + 1), c);
            if (ring) g.tri(at(ring, q0), at(ring + 1, q0 + 1), at(ring, q0 + 1), c);
          }
      g.put(k);
    }, 0, 0, i ? 0.05 : -0.04);
  });
}
