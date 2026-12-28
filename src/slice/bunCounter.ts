import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import type { Room } from './taproom';
import { till } from './till';

/**
 * GFX-MAP, step 694: a bun shop's window and its counter. Its steamers stood on red blocks, its counter was a dark box with a
 * line along it. They stand on a lacquered bench laid with split cane; the counter has a gilt lattice along its front, and on it
 * are a glass case with its light on and buns on three shelves, and somewhere to pay.
 */
const [LACQUER, FRAME, GILT, STEEL, DARK] = [0x7a1f1c, 0x3a1410, 0xd8a83a, 0xb8bcc0, 0x3a1a12] as const;
/** The bench: how high, and its front and back; the case: how big. */
export const BENCH = { top: 0.62, front: -0.16, back: -0.84 } as const;
export const CASE = { w: 1.05, h: 0.58, d: 0.4 } as const;

/** A lattice of the kind that is all right angles: a square within a square, joined at its middles. */
function lattice(o: Faces, x0: number, x1: number, y0: number, y1: number, z: number, c: (t: number) => THREE.Color): void {
  const t = 0.011;
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const h = (a: number, b: number, y: number): void => o.quad(a, y - t / 2, b, y + t / 2, z, c(1.15));
  const v = (a: number, b: number, x: number): void => o.quad(x - t / 2, a, x + t / 2, b, z, c(0.95));
  for (const f of [0, 0.24]) {
    const [a, b, d, e] = [x0 + (x1 - x0) * f, x1 - (x1 - x0) * f, y0 + (y1 - y0) * f, y1 - (y1 - y0) * f];
    h(a, b, d); h(a, b, e); v(d, e, a); v(d, e, b);
  }
  const [ix, iy] = [(x1 - x0) * 0.24, (y1 - y0) * 0.24];
  h(x0, x0 + ix, my); h(x1 - ix, x1, my); v(y0, y0 + iy, mx); v(y1 - iy, y1, mx);
}

/** What the steamers stand on, either side of the door. */
export function bench(k: Kit, q: Room): void {
  const { top, front, back } = BENCH;
  const by = q.shade(new THREE.Vector3((q.x0 + q.x1) / 2, 0.4, front), new THREE.Vector3(0, 0, 1));
  for (const [a, b] of [[q.x0, q.d0], [q.d1, q.x1]] as const) {
    if (b - a < 0.3) continue;
    const [l, r] = [a + 0.01, b - 0.01];
    k.box('shop', (l + r) / 2, 0.02, (front + back) / 2 - 0.01, r - l, top - 0.06, back * -1 + front - 0.02, LACQUER, 0, q.shade);
    k.box('shop', (l + r) / 2, top - 0.04, (front + back) / 2, r - l, 0.04, back * -1 + front, FRAME, 0, q.shade);
    k.fine(() => {
      const o = new Faces();
      const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
      const f = front - 0.018;
      o.quad(l, 0.03, r, top - 0.05, f, c(LACQUER, 0.8));
      // Slats of split cane on it.
      const N = Math.round((r - l) / 0.11);
      for (let i = 0; i < N; i++) {
        const [u, v] = [l + ((r - l) * i) / N + 0.003, l + ((r - l) * (i + 1)) / N - 0.003];
        const t = c(0xc89a58, 0.85 + 0.3 * hash01(i, 694));
        o.tri([u, top + 0.002, front], [v, top + 0.002, front], [v, top + 0.002, back], t);
        o.tri([u, top + 0.002, front], [v, top + 0.002, back], [u, top + 0.002, back], t);
      }
      o.quad(l, top - 0.012, r, top - 0.004, front + 0.001, c(GILT));
      o.put(k);
    });
  }
}

/** One of them, the half of it that is to the street. */
function bun(o: Faces, x: number, y: number, z: number, r: number, c: (hex: number, t?: number) => THREE.Color, dot: number, behind: boolean): void {
  // (One behind others shows its top.)
  const N = behind ? 4 : 5;
  const at = (i: number, R: number, h: number): number[] => [x + Math.cos((i / N) * Math.PI) * R, y + h, z + Math.sin((i / N) * Math.PI) * R];
  const rings = [[r * 0.86, 0, 0.72], [r, r * 0.42, 0.98], [r * 0.72, r * 0.92, 1.1], [0, r * 1.12, 1.16]].slice(behind ? 1 : 0) as [number, number, number][];
  for (let j = 1; j < rings.length; j++) for (let i = 0; i < N; i++) {
    const [[r0, h0, t0], [r1, h1, t1]] = [rings[j - 1]!, rings[j]!];
    o.tri(at(i, r0, h0), at(i + 1, r0, h0), at(i + 1, r1, h1), c(0xfaf0e0, t0), c(0xfaf0e0, t0), c(0xfaf0e0, t1));
    if (r1) o.tri(at(i, r0, h0), at(i + 1, r1, h1), at(i, r1, h1), c(0xfaf0e0, t0), c(0xfaf0e0, t1), c(0xfaf0e0, t1));
  }
  o.quad(x - 0.007, y + r * 0.82, x + 0.007, y + r * 0.82 + 0.014, z + r * 0.8, c(dot));
}

/** A glass case, its light on: three shelves of buns. */
export function bunCase(k: Kit, x: number, y: number, z: number, look: number): void {
  const { w, h, d } = CASE;
  k.fine(() => {
    // It is lit from inside, so nothing in it goes by the room's light.
    const c = (hex: number, t = 1): THREE.Color => col(hex, t);
    const o = new Faces();
    const [l, r, b, f] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
    o.tri([l, y + 0.05, b], [r, y + 0.05, b], [r, y + h, b], c(0xe8b878, 0.7), c(0xe8b878, 0.7), c(0xffe2a8));
    o.tri([l, y + 0.05, b], [r, y + h, b], [l, y + h, b], c(0xe8b878, 0.7), c(0xffe2a8), c(0xffe2a8));
    for (const [s, u] of [[l, 1], [r, -1]] as const) {
      o.tri([s, y + 0.05, b], [s, y + 0.05, f], [s, y + h, f], c(0xd8a868, 0.55), c(0xd8a868, 0.62), c(0xf0cc90));
      o.tri([s, y + 0.05, b], [s, y + h, f], [s, y + h, b], c(0xd8a868, 0.55), c(0xf0cc90), c(0xf0cc90));
      o.quad(Math.min(s, s + u * 0.022), y + 0.05, Math.max(s, s + u * 0.022), y + h, f + 0.001, c(STEEL, 0.95));
    }
    o.quad(l, y, r, y + 0.055, f + 0.002, c(STEEL, 0.8));
    o.quad(l, y + h - 0.03, r, y + h + 0.05, f + 0.002, c(LACQUER, 1.1));
    o.quad(l, y + h - 0.034, r, y + h - 0.026, f + 0.003, c(GILT));
    o.tri([l, y + h + 0.05, f], [r, y + h + 0.05, f], [r, y + h + 0.05, b], c(LACQUER, 1.3));
    o.tri([l, y + h + 0.05, f], [r, y + h + 0.05, b], [l, y + h + 0.05, b], c(LACQUER, 1.3));
    for (const [j, v] of [0.065, 0.235, 0.4].entries()) {
      const zf = f - 0.03;
      // A wire shelf: its edge, and what one sees of it from over it.
      o.quad(l + 0.022, y + v - 0.012, r - 0.022, y + v, zf, c(STEEL, 1.1));
      o.tri([l + 0.022, y + v, zf], [r - 0.022, y + v, zf], [r - 0.022, y + v, b], c(0xc89a60));
      o.tri([l + 0.022, y + v, zf], [r - 0.022, y + v, b], [l + 0.022, y + v, b], c(0xc89a60));
      const n = 8;
      const dot = [0xd8322a, 0x4a8a3a, 0x3a1a12][(j + look) % 3]!;
      for (const [row, dz] of [[1, -0.2], [0, -0.085]] as const) for (let i = 0; i < n; i++) {
        if (hash01(i * 5 + j * 3 + row + (look % 17), 695) < (row ? 0 : 0.22)) continue;
        bun(o, l + 0.07 + ((w - 0.14) * (i + (row ? 0.5 : 0.25))) / n - 0.02, y + v, f + dz, 0.05, c, dot, row === 1);
      }
    }
    o.put(k);
    k.box('bulb', x, y + h - 0.045, f - 0.05, w - 0.08, 0.014, 0.03, 0xffe8b8);
  });
  k.afar(() => {
    k.box('shop', x, y, z, w, h + 0.05, d, 0xe8c080);
  });
}

/** The counter from wall to wall, somebody behind it at `who`. */
export function bunCounter(k: Kit, q: Room, who: number): void {
  const w = q.x1 - q.x0;
  const m = (q.x0 + q.x1) / 2;
  const [z, long, top] = [-q.depth + 1.3, w - 1, 1.02];
  // (In a shallower room it would be in the way of the door.)
  if (long < 0.6 || q.depth < 2.55) return;
  k.box('shop', m, 0, z, long, top, 0.55, 0x5c1420, 0, q.shade);
  k.box('shop', m, top, z, long + 0.1, 0.045, 0.65, DARK, 0, q.shade);
  const by = q.shade(new THREE.Vector3(m, 0.7, z + 0.28), new THREE.Vector3(0, 0, 1));
  k.fine(() => {
    const o = new Faces();
    const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
    const f = z + 0.276;
    const n = Math.max(1, Math.round(long / 0.72));
    const each = long / n;
    for (let i = 0; i < n; i++) {
      const [a, b] = [m - long / 2 + each * i + 0.05, m - long / 2 + each * (i + 1) - 0.05];
      o.quad(a, 0.12, b, 0.9, f, c(0x7a1c28, 0.95));
      lattice(o, a + 0.03, b - 0.03, 0.16, 0.86, f + 0.004, (t) => c(GILT, 0.8 * t));
    }
    o.quad(m - long / 2, 0.955, m + long / 2, 0.985, f + 0.002, c(GILT, 1.1));
    o.put(k);
  });
  const y = top + 0.045;
  const at = who - CASE.w / 2 - 0.32;
  if (at - CASE.w / 2 > m - long / 2 - 0.02) bunCase(k, at, y, z + 0.05, q.look);
  const pay = who + 0.5;
  if (pay + 0.3 < m + long / 2) till(k, q.shade, pay, y, z, 5);
}
