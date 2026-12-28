import * as THREE from 'three';
import { lookOf } from './dining';
import type { Kit } from './kit';
import { TINS, packets, tin } from './packets';
import { type Room, spots } from './taproom';
import { STEEL, tools } from './trades';

/**
 * GFX-MAP, step 432: a corner shop's window, by its name. Milk, Four Pounds shows the milk: one bottle under glass on a
 * cushion, roped off, and the rest of the herd's work in piles. Late & Later has whatever is wanted at three in the morning:
 * iced drinks going round, crisps, kitchen roll, all of it outlined in light. Any other has its fruit (`trades.ts`).
 */
export type Grocer = 'milk' | 'late';
let byLook: Map<number, Grocer> | undefined;
export function grocerOf(look: number): Grocer | undefined {
  byLook ??= new Map([[lookOf('sg:MILK, FOUR POUNDS'), 'milk'], [lookOf('sg:LATE & LATER'), 'late']]);
  return byLook.get(look);
}
export const GROCER_WALL: Readonly<Record<Grocer, number>> = { milk: 0xb4cad6, late: 0x4a3f6a };

const GILT = 0xd6b060;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.74 + 0.2 * n.y + 0.2 * Math.max(0, n.z);

/** A pint, its foot at (x, y, z), `s` times life size. */
export function pint(k: Kit, x: number, y: number, z: number, s = 1, seg = 9): void {
  if (seg < 6) {
    // One of many at the back.
    k.add('shop', new THREE.LatheGeometry([[0.037, 0], [0.037, 0.12], [0.019, 0.19]].map(([a, b]) => new THREE.Vector2(a, b)), 5).translate(x, y, z), 0xf8f6ee, lit);
    k.box('shop', x, y + 0.19, z, 0.034, 0.02, 0.034, 0xc8323a);
    return;
  }
  k.add('shop', new THREE.LatheGeometry([[0.036, 0], [0.038, 0.11], [0.032, 0.15], [0.018, 0.185], [0.02, 0.205]].map(([a, b]) => new THREE.Vector2(a! * s, b! * s)), seg).translate(x, y, z), 0xf8f6ee, lit);
  k.tube('shop', x, y + 0.203 * s, z, 0.022 * s, 0.021 * s, 0.012 * s, 0xc8323a, seg);
}

export function grocerWindow(k: Kit, q: Room, of: Grocer): void {
  const { box } = tools(k, q);
  if (q.depth < 1.2) return;
  const mid = (q.d0 + q.d1) / 2;
  const places = spots(q, 0.72, 0.36);
  // The best place is well clear of the door.
  const best = [...places].sort((a, b) => Math.abs(b - mid) - Math.abs(a - mid))[places.length > 3 ? 1 : 0];
  const seg = k.lean ? 7 : 12;
  for (const [i, x] of places.entries()) {
    const z = -0.52;
    if (of === 'milk') {
      if (x === best) {
        box(x, 0, z, 0.42, 0.72, 0.42, 0x23304a);
        box(x, 0.72, z, 0.5, 0.05, 0.5, GILT);
        k.box('shop', x, 0.77, z, 0.3, 0.06, 0.3, 0xa8232c, 0.025);
        pint(k, x, 0.83, z, 1.9, k.lean ? 12 : 20);
        k.add('glassware', new THREE.SphereGeometry(0.19, k.lean ? 13 : 20, k.lean ? 5 : 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, 1.14, z), 0xffffff);
        k.add('glassware', new THREE.CylinderGeometry(0.19, 0.19, 0.37, k.lean ? 13 : 20, 1, true).translate(x, 0.955, z), 0xffffff);
        k.ball('shop', x, 1.345, z, 0.02, GILT, 1, 8);
        k.box('bulb', x, 1.92, z + 0.02, 0.18, 0.02, 0.06, 0xfff4d8);
        // What it costs, on brass.
        box(x, 0.34, z + 0.212, 0.3, 0.2, 0.008, GILT);
        k.box('shop', x - 0.06, 0.385, z + 0.218, 0.014, 0.1, 0.004, 0x1c1c1e);
        box(x - 0.075, 0.415, z + 0.218, 0.04, 0.013, 0.004, 0x1c1c1e);
        k.rod('shop', [x - 0.062, 0.485, z + 0.22], [x - 0.1, 0.42, z + 0.22], 0.006, 0x1c1c1e, 4);
        for (const e of [0.03, 0.09]) k.add('shop', new THREE.TorusGeometry(0.022, 0.006, 4, 10).scale(1, 1.7, 1).translate(x + e, 0.435, z + 0.22), 0x1c1c1e);
        k.ball('shop', x - 0.018, 0.395, z + 0.22, 0.007, 0x1c1c1e, 1, 5);
        continue;
      }
      // In crates, and on them a pile.
      for (const y of [0, 0.3]) {
        box(x, y, z, 0.6, 0.27, 0.42, i % 2 ? 0x2f5a9a : 0xb8342e);
        for (const e of [-0.2, 0, 0.2]) box(x + e, y + 0.08, z + 0.212, 0.15, 0.12, 0.006, i % 2 ? 0x1f3f70 : 0x7e221e);
      }
      for (let t = 0; t < 3; t++) {
        for (let a = 0; a < 5 - t * 2; a++) for (let b = 0; b < (t ? 1 : 2); b++) pint(k, x + (a - (4 - t * 2) / 2) * 0.105, 0.57 + t * 0.222, z + (t ? 0 : (b - 0.5) * 0.17), 1, t || b ? (k.lean ? 6 : 9) : 5);
        if (t < 2) box(x, 0.785 + t * 0.222, z, 0.52 - t * 0.21, 0.006, 0.2, 0xdfe6ea);
      }
      continue;
    }
    box(x, 0, z, 0.7, 0.55, 0.5, 0x26232e);
    k.box('bulb', x, 0.535, z + 0.256, 0.7, 0.014, 0.008, i % 2 ? 0xff4ab0 : 0x4ad8ff);
    const what = x === best ? 0 : 1 + ((i + (q.look % 3)) % 3);
    if (what === 0) {
      // Two tanks of something iced, going round.
      box(x, 0.55, z, 0.62, 0.2, 0.42, STEEL);
      for (const [s, c] of [[-1, 0xff3a5a], [1, 0x3a8aff]] as const) {
        const cx = x + s * 0.155;
        k.add('bulb', new THREE.CylinderGeometry(0.125, 0.125, 0.32, seg + 5).rotateX(Math.PI / 2).translate(cx, 0.89, z), c, (_, n) => 0.55 + 0.35 * Math.max(0, n.y) + 0.1 * Math.max(0, n.z));
        k.turning(cx, 0.89, () => {
          for (let a = 0; a < 3; a++) k.add('turn', new THREE.PlaneGeometry(0.22, 0.022).rotateZ((a * Math.PI) / 3).translate(cx, 0.89, z + 0.164), 0xffffff);
        });
        k.tube('glassware', cx, 0.75, z, 0.135, 0.135, 0.29, 0xffffff, seg + 3, true);
        box(cx, 1.03, z, 0.29, 0.04, 0.4, 0x1c1c22);
        k.rod('shop', [cx, 0.72, z + 0.2], [cx, 0.64, z + 0.25], 0.014, 0x1c1c22, 5);
      }
    } else if (what === 1) {
      // Crisps, pinned up by the corner in rows.
      for (let row = 0; row < 3; row++) for (let a = 0; a < 4; a++) {
        const [px, py, pz] = [x - 0.24 + a * 0.16, 0.56 + row * 0.24, z + 0.12 - row * 0.12];
        // (Step 566: with what they are on them, by name, crimped above and below.)
        const sort = [11, 29, 1, 23, 31][(a + row * 2 + i) % 5]!;
        k.move(px, py, pz, () => {
          packets(k, lit, sort, -0.068, 0.012, 0, 0.136, 0.182, 0.045, 1, 0.136);
          for (const up of [0, 0.194]) k.poly('shop', [[-0.07, up, 0.012], [0.07, up, 0.012], [0.07, up + 0.014, 0.012], [-0.07, up + 0.014, 0.012]], 0xd8d4c8);
        }, 0, -0.12, ((a * 7 + row * 3 + i) % 5 - 2) * 0.025);
      }
    } else if (what === 2) {
      // Kitchen roll, a wall of it.
      for (let row = 0; row < 4; row++) for (let a = 0; a < 5 - (row > 2 ? 1 : 0); a++) {
        const [px, py] = [x - 0.26 + (row > 2 ? 0.065 : 0) + a * 0.13, 0.55 + row * 0.215];
        k.tube('shop', px, py, z, 0.062, 0.062, 0.21, row % 2 ? 0xe8eef2 : 0xf6f4ee, seg);
        // The film it comes in, and a crown on that.
        k.fine(() => {
          k.tube('shop', px, py + 0.055, z, 0.0632, 0.0632, 0.085, row % 2 ? 0x3a78b0 : 0xc8506a, seg, true);
          k.poly('shop', [[px - 0.022, py + 0.075, z + 0.0645], [px + 0.022, py + 0.075, z + 0.0645], [px + 0.026, py + 0.115, z + 0.0645], [px + 0.012, py + 0.093, z + 0.0645]], 0xf6f0dc);
          k.poly('shop', [[px - 0.022, py + 0.075, z + 0.0645], [px + 0.012, py + 0.093, z + 0.0645], [px, py + 0.122, z + 0.0645], [px - 0.012, py + 0.093, z + 0.0645]], 0xf6f0dc);
          k.poly('shop', [[px - 0.022, py + 0.075, z + 0.0645], [px - 0.012, py + 0.093, z + 0.0645], [px - 0.026, py + 0.115, z + 0.0645]], 0xf6f0dc);
          if (row === 3) k.tube('shop', px, py + 0.2102, z, 0.02, 0.02, 0.001, 0x8a7050, seg);
        });
      }
    } else {
      // Tins in a pyramid.
      const sort = [0, 2, 3, 5, 6, 10][Math.floor(Math.abs(x) * 7 + i) % 6]!;
      for (let t = 0; t < 5; t++) for (let a = 0; a < 5 - t; a++) {
        const px = x + (a - (4 - t) / 2) * 0.115;
        k.fine(() => tin(k, sort, px, 0.55 + t * 0.15, z, 0.052, 0.145));
      }
      k.afar(() => { for (let t = 0; t < 3; t++) box(x, 0.55 + t * 0.25, z, 0.52 - t * 0.17, 0.24, 0.08, TINS[sort]!.bg); });
    }
  }
}
