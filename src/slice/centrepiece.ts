import * as THREE from 'three';
import { hatchWall, hearth } from './hearth';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 425: what a restaurant is known by: the middle of its back wall, over the bench, and what hangs over the
 * tables in its window. By its name, like its walls. All of it stands within a hand of the wall, from the panels up.
 */
export const CENTRES = ['glass', 'hatch', 'oven', 'telephone', 'bottles'] as const;
export const centreOf = (look: number): number => (look >>> 6) % CENTRES.length;
export const hungOf = (look: number): number => (look >>> 10) % 4;

/** Which of `n` places along the back wall it has: the one nearest the middle of the wider window, since a door hides what is behind it. */
export function placeOf(x0: number, x1: number, d0: number, d1: number, n: number): number {
  const mid = d0 - x0 > x1 - d1 ? (x0 + d0) / 2 : (d1 + x1) / 2;
  return Math.max(0, Math.min(n - 1, Math.floor(((mid - x0) / (x1 - x0)) * n)));
}

type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
interface At {
  x: number;
  /** The face of the wall. */
  z: number;
  /** How much wall there is for it (m). */
  w: number;
  wood: number;
  metal: number;
  shade: Shade;
}

/** One of them (not the looking-glass, which is the room's own). */
export function centrepiece(k: Kit, kind: number, a: At): void {
  const { x, z, shade } = a;
  const box = (px: number, y: number, pz: number, w: number, h: number, d: number, c: number, round = 0): void => k.box('shop', px, y, pz, w, h, d, c, round, shade);
  if (CENTRES[kind] === 'hatch') {
    // Through to the kitchen: tiles, a hood, pans on a rail, tickets, plates under the lamps.
    const w = Math.min(a.w, 1.9);
    const [y0, y1] = [1.32, 2.3];
    hatchWall(k, a, w, y0, y1);
    k.box('bulb', x, y1 - 0.05, z + 0.05, w - 0.1, 0.02, 0.03, 0xfff1d0);
    k.rod('shop', [x - w / 2, 2.12, z + 0.08], [x + w / 2, 2.12, z + 0.08], 0.01, 0xb8bcc0, 6);
    // The pass, and what is waiting on it.
    box(x, y0 - 0.03, z + 0.11, w + 0.1, 0.035, 0.2, 0xb8bcc0, 0.006);
    for (let i = 0; i < Math.floor(w / 0.42); i++) {
      const px = x - w / 2 + 0.24 + i * 0.42;
      k.tube('shop', px, y0 + 0.006, z + 0.12, 0.11, 0.08, 0.012, 0xfafaf6, 14);
      k.ball('shop', px, y0 + 0.03, z + 0.12, 0.055, [0xb5642a, 0x6a8a3a, 0xc9a24a, 0x8a3a2a][i % 4]!, 0.5, 8);
      k.rod('shop', [px, 1.86, z + 0.13], [px, 1.66, z + 0.13], 0.005, 0x1c1c1e, 4);
      k.tube('shop', px, 1.6, z + 0.13, 0.055, 0.02, 0.06, 0xc0502a, 10, true);
      k.ball('bulb', px, 1.605, z + 0.13, 0.024, 0xffb060, 1, 6);
      k.fine(() => box(px + 0.18, 1.74, z + 0.14, 0.055, 0.1, 0.002, 0xf6f0de));
    }
    box(x, 1.85, z + 0.13, w, 0.02, 0.03, 0xb8bcc0);
    for (const s of [-1, 1]) box(x + (s * (w + 0.06)) / 2, y0 - 0.04, z + 0.07, 0.06, y1 - y0 + 0.1, 0.14, a.wood);
    box(x, y1, z + 0.07, w + 0.12, 0.07, 0.15, a.wood);
  } else if (CENTRES[kind] === 'oven') {
    hearth(k, a);
  } else if (CENTRES[kind] === 'telephone') {
    // The dish of the house: a telephone, served, under a raised dome, in a lit niche with curtains.
    const W = 0.96;
    const y = 1.42;
    box(x, y - 0.1, z + 0.02, W, 1.05, 0.03, 0x4a1420);
    const oval = (py: number, r: number, foot: number, h: number, c: number): void => k.add('shop', new THREE.CylinderGeometry(r, foot, h, 18).scale(1, 1, 0.42).translate(x, py + h / 2, z + 0.135), c, shade);
    oval(y - 0.05, 0.3, 0.3, 0.05, a.wood);
    oval(y, 0.24, 0.17, 0.02, 0xd8dde0);
    k.move(x, y + 0.02, z + 0.13, () => {
      box(0, 0, 0, 0.1, 0.19, 0.014, 0x16181c, 0.005);
      k.box('bulb', 0, 0.014, 0.009, 0.084, 0.162, 0.002, 0x8fd0ff);
      for (const e of [-1, 1]) k.ball('shop', e * 0.1, 0.01, 0.02, 0.028, 0x5f8f3a, 0.5, 7);
      k.ball('shop', 0.05, 0.012, 0.04, 0.022, 0xd8c23a, 0.7, 7);
    });
    k.add('shop', new THREE.SphereGeometry(0.2, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.9, 0.42).translate(x, y + 0.36, z + 0.13), 0xc9ced2, (_, n) => 0.55 + 0.4 * Math.max(0, n.y) + 0.25 * Math.max(0, n.x * -0.7 + n.z * 0.5));
    oval(y + 0.352, 0.212, 0.212, 0.014, 0xe2e6e8);
    k.ball('shop', x, y + 0.565, z + 0.13, 0.026, 0xd6b060, 1, 8);
    k.rod('shop', [x, y + 0.58, z + 0.13], [x, y + 0.86, z + 0.1], 0.006, 0xd6b060, 5);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) k.tube('shop', x + s * (W / 2 - 0.03 - i * 0.05), y - 0.1, z + 0.07, 0.03, 0.022, 1.02, i % 2 ? 0x8f1f2c : 0xa8283a, 7);
      box(x + s * (W / 2 - 0.105), y + 0.28, z + 0.085, 0.24, 0.035, 0.05, 0xd6b060);
      box(x + (s * (W + 0.08)) / 2, y - 0.14, z + 0.06, 0.06, 1.16, 0.1, 0xc9a24a, 0.01);
    }
    box(x, y + 0.92, z + 0.07, W + 0.16, 0.12, 0.13, 0xa8283a);
    for (let i = 0; i < 9; i++) k.ball('shop', x - W / 2 + 0.06 + (i * (W - 0.12)) / 8, y + 0.915, z + 0.13, 0.034, 0xd6b060, 1, 6);
    k.box('bulb', x, y + 0.88, z + 0.13, 0.2, 0.02, 0.03, 0xffe6b0);
  } else {
    // Laid down in a rack, ends out, a label on every one that is owed for.
    const w = Math.min(a.w, 2.1);
    const [y0, y1, s] = [1.2, 2.42, 0.135];
    box(x, y0 - 0.05, z + 0.02, w, y1 - y0 + 0.1, 0.03, 0x3c281c);
    const [n, m] = [Math.floor((w - 0.1) / s), Math.floor((y1 - y0) / s)];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const [px, py] = [x + (i - (n - 1) / 2) * s, y0 + (j + 0.5) * s];
        const lot = (i * 7 + j * 13 + ((i * j) % 5)) % 9;
        if (lot === 4) continue;
        k.add('shop', new THREE.CircleGeometry(0.05, k.lean ? 7 : 12).translate(px, py, z + 0.05), lot < 5 ? 0x4a7048 : lot < 7 ? 0x7a3a30 : 0xa8a452, shade);
        k.add('shop', new THREE.CircleGeometry(0.021, 7).translate(px, py, z + 0.056), [0x8a1f2c, 0xc9a24a, 0x1c1c1e][lot % 3]!, shade);
      }
    for (let i = 0; i <= n; i++) box(x + (i - n / 2) * s, y0, z + 0.06, 0.012, m * s, 0.07, a.wood);
    for (let j = 0; j <= m; j++) box(x, y0 + j * s - 0.006, z + 0.06, n * s, 0.012, 0.07, a.wood);
    box(x, y0 + m * s + 0.02, z + 0.08, w + 0.08, 0.06, 0.15, a.wood, 0.01);
    k.box('bulb', x, y0 + m * s + 0.005, z + 0.13, w - 0.1, 0.012, 0.02, 0xffd9a0);
  }
}

/** Over a table at (x, z), from the ceiling `top`: nothing, a paper globe, a basket, an enamel bowl. */
export function hung(k: Kit, kind: number, x: number, z: number, top: number, color: number, shade: Shade): void {
  if (kind === 0) return;
  const y = 2.02;
  k.rod('shop', [x, y + 0.2, z], [x, top, z], 0.006, 0x1c1c1e, 4);
  if (kind === 1) {
    k.ball('bulb', x, y + 0.14, z, 0.19, 0xf6dcaa, 0.86, k.lean ? 10 : 16);
    for (const e of [-0.09, -0.03, 0.03, 0.09]) k.add('shop', new THREE.TorusGeometry(Math.sqrt(1 - (e / 0.164) ** 2) * 0.191, 0.003, 3, 16).rotateX(Math.PI / 2).translate(x, y + 0.14 + e, z), 0xb89a68);
    return;
  }
  const c = kind === 2 ? 0xb98a4e : color;
  const g = new THREE.SphereGeometry(0.2, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, kind === 2 ? 1.1 : 0.75, 1);
  k.add('shop', g.translate(x, y + 0.02, z), c, shade);
  if (kind === 2) for (const e of [0.03, 0.08, 0.13]) k.add('shop', new THREE.TorusGeometry(0.203 * Math.sqrt(1 - (e / 0.22) ** 2), 0.007, 3, 16).rotateX(Math.PI / 2).translate(x, y + 0.02 + e, z), 0x8a6234);
  k.add('bulb', new THREE.CircleGeometry(0.17, 14).rotateX(Math.PI / 2).translate(x, y + 0.03, z), 0xffdfa8);
}
