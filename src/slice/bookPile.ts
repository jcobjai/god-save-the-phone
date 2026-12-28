import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { CLOTH } from './bookcase';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { print } from './prints';
import type { Room } from './taproom';

/**
 * GFX-MAP, step 686: books in piles on a bookshop's tables. They were plain blocks of one colour: they have boards with the
 * leaves between them, a round back with a label on it, the topmost its picture, and no pile is quite straight.
 */
const [LEAVES, GILT] = [0xece2c8, 0xc2a05a] as const;
/** A book lying down: its back is towards the street, or (turned) away to one side. How far it goes across and in (m). */
export const LYING = { long: 0.235, wide: 0.165 } as const;

/** `n` of them from height y, about (x, z). `turned`: their heads to the street, not their backs. `seed`: which. Gives back how high it goes. */
export function bookPile(k: Kit, shade: Room['shade'], x: number, y: number, z: number, n: number, turned: boolean, seed: number): number {
  const of = (i: number, j: number): number => hash01(seed * 7 + i * 13, 686 + j);
  let foot = y;
  const o = new Faces();
  for (let i = 0; i < n; i++) {
    const h = 0.026 + 0.026 * of(i, 0);
    const grow = i ? 0.9 + 0.12 * of(i, 1) : 1.02;
    const [hw, hd] = [(LYING.long * grow) / 2, (LYING.wide * grow) / 2];
    const yaw = (of(i, 2) - 0.5) * 0.22 + (turned ? Math.PI / 2 : 0);
    const [cx, cz] = [x + (of(i, 3) - 0.5) * 0.014, z + (of(i, 4) - 0.5) * 0.02];
    const [ct, st] = [Math.cos(yaw), Math.sin(yaw)];
    // u along its back, v out of its back.
    const at = (u: number, up: number, v: number): number[] => [cx + u * ct + v * st, foot + up, cz - u * st + v * ct];
    const by = shade(new THREE.Vector3(cx, foot, cz), new THREE.Vector3(0, 0, 1));
    /** Lighter as it faces up or the street. */
    const c = (hex: number, t: number): THREE.Color => col(hex, t * by);
    const quad = (p: number[], q: number[], r: number[], s: number[], lo: THREE.Color, hi = lo): void => {
      o.tri(p, q, r, lo, lo, hi);
      o.tri(p, r, s, lo, hi, hi);
    };
    const cloth = CLOTH[Math.floor(of(i, 5) * CLOTH.length)]!;
    const [street, side] = turned ? [0.72, 1] : [1, 0.72];
    const t = 0.0035;
    // The board under it and the one on top, a little wider than the leaves.
    for (const [lo, hi] of [[0, t], [h - t, h]] as const) {
      quad(at(-hw, lo, hd), at(hw, lo, hd), at(hw, hi, hd), at(-hw, hi, hd), c(cloth, 0.8 * street));
      for (const s of [-1, 1]) quad(at(s * hw, lo, hd), at(s * hw, lo, -hd), at(s * hw, hi, -hd), at(s * hw, hi, hd), c(cloth, 0.8 * side));
    }
    if (i === n - 1 || of(i + 1, 1) < 0.5 || i === 0) quad(at(-hw, h, hd), at(hw, h, hd), at(hw, h, -hd), at(-hw, h, -hd), c(cloth, 1.02));
    // Its leaves, set in at the head and the foot, a line or two where they part.
    for (const s of [-1, 1]) {
      const e = s * (hw - 0.005);
      quad(at(e, t, hd - 0.004), at(e, t, -hd + 0.004), at(e, h - t, -hd + 0.004), at(e, h - t, hd - 0.004), c(LEAVES, 0.62 * side), c(LEAVES, 0.92 * side));
      if (turned && s > 0) continue;
      if (turned) for (const p of [0.36, 0.64]) quad(at(e - 0.0006, h * p, hd - 0.004), at(e - 0.0006, h * p, -hd + 0.004), at(e - 0.0006, h * p + 0.0014, -hd + 0.004), at(e - 0.0006, h * p + 0.0014, hd - 0.004), c(0xa8987a, 0.7));
    }
    // Its back, rounded: three facets, the middle one the furthest out.
    const back = [[0, 0], [h * 0.26, 0.007], [h * 0.74, 0.007], [h, 0]] as const;
    for (let j = 1; j < 4; j++) quad(at(-hw, back[j - 1]![0], hd + back[j - 1]![1]), at(hw, back[j - 1]![0], hd + back[j - 1]![1]), at(hw, back[j]![0], hd + back[j]![1]), at(-hw, back[j]![0], hd + back[j]![1]), c(cloth, [0.62, 0.94, 1.12][j - 1]! * street));
    if (!turned) {
      const on = (u0: number, u1: number, hex: number, tone = 1): void => quad(at(u0 * hw, h * 0.27, hd + 0.0076), at(u1 * hw, h * 0.27, hd + 0.0076), at(u1 * hw, h * 0.73, hd + 0.0076), at(u0 * hw, h * 0.73, hd + 0.0076), c(hex, tone));
      const dark = ((cloth >> 16) & 255) + ((cloth >> 8) & 255) + (cloth & 255) < 330;
      const kind = Math.floor(of(i, 6) * 4);
      if (kind < 2) on(-0.62, -0.12, dark ? LEAVES : 0x5a2622);
      if (kind !== 1) for (const u of [-0.86, 0.8]) on(u, u + 0.035, dark ? GILT : 0x3a2c22);
      if (kind === 3) on(-0.5, 0.42, dark ? 0xd8ccb0 : 0x2a2a30, 0.92);
    }
    foot += h + 0.0006;
    if (i === n - 1) {
      const [w, d] = [LYING.wide * grow - 0.004, LYING.long * grow - 0.004];
      k.fine(() => k.move(cx, foot + 0.001, cz, () => print(k, 'cover', seed * 5 + n, 0, 0, 0, w, d, 0, 0.94), yaw + Math.PI / 2, -Math.PI / 2));
    }
  }
  o.put(k);
  return foot - y;
}

const OAK = 0x6a4426;
/** The table in the middle of the shop: turned legs, a row of piles along it each way, and a reading lamp nobody reads by. Nowhere the room has no floor for it. */
export function bookTable(k: Kit, q: Room): void {
  const w = q.x1 - q.x0;
  if (q.depth < 3.6 || w < 3.4) return;
  const long = Math.min(1.7, w - 2.4);
  const [x, z, top] = [(q.x0 + q.x1) / 2 - Math.min(0.5, (w - long) / 2 - 1), -1.95, 0.76];
  const box = (bx: number, y: number, bz: number, bw: number, h: number, d: number, c: number): void => k.box('shop', bx, y, bz, bw, h, d, c, 0, q.shade);
  box(x, top - 0.035, z, long, 0.035, 0.74, OAK);
  box(x, top - 0.13, z, long - 0.12, 0.095, 0.62, 0x573619);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.tube('shop', x + a * (long / 2 - 0.1), 0.02, z + b * 0.27, 0.024, 0.036, top - 0.15, 0x573619, 7, true);
  const n = Math.max(2, Math.floor((long - 0.06) / 0.25));
  const lamp = Math.floor(n / 2);
  for (let i = 0; i < n; i++) for (const row of [0, 1]) {
    const px = x + (i - (n - 1) / 2) * 0.25;
    if (row && i === lamp) {
      k.tube('shop', px, top, z - 0.17, 0.075, 0.06, 0.016, GILT, 12);
      k.rod('shop', [px, top + 0.01, z - 0.17], [px, top + 0.4, z - 0.17], 0.009, GILT, 6);
      k.tube('bulb', px, top + 0.35, z - 0.17, 0.13, 0.07, 0.11, 0x3f9a5c, 14, true);
      k.tube('bulb', px, top + 0.352, z - 0.17, 0.1, 0.1, 0.004, 0xffe6b0, 10);
      continue;
    }
    bookPile(k, q.shade, px, top, z + (row ? -0.17 : 0.18), 2 + Math.floor(hash01(q.look + i * 5 + row, 690) * (row ? 5 : 3)), (i + row) % 2 === 1, (q.look % 97) + i * 11 + row * 53);
  }
}
