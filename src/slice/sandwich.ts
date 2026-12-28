import * as THREE from 'three';
import { lookOf } from './dining';
import type { Kit } from './kit';
import { type Room, spots } from './taproom';

/**
 * GFX-MAP, step 436: lunch by name. Crustless hangs the sandwich and, round it, the crust; at Triangles Only the lamps are
 * triangles too; Desk Lunch has put the desk in the window, so that nothing need be missed.
 */
export interface Lunch { wall: number; hang?: (k: Kit) => void; half: number; desks?: boolean }
const BREAD = 0xf4e4c0;
const CRUST = 0xa8642c;
const FILL = [0x6a9a3a, 0xd8453a, 0xf0c04a, 0xe99a8a] as const;

function crustless(k: Kit): void {
  k.rod('shop', [0, 0.3, 0], [0, 0.72, 0], 0.006, 0x4a4a48, 4);
  k.move(0, 0, 0, () => {
    k.box('shop', 0, -0.27, 0.045, 0.54, 0.54, 0.06, BREAD, 0.012);
    k.box('shop', 0, -0.27, -0.105, 0.54, 0.54, 0.06, BREAD, 0.012);
    FILL.forEach((c, i) => k.box('shop', 0, -0.265, 0.0 - i * 0.02, 0.56 - (i % 2) * 0.03, 0.53, 0.02, c));
    // The crust, all the way round, not touching.
    for (const s of [-1, 1]) {
      k.box('shop', 0, s * 0.37 - 0.03, -0.02, 0.8, 0.06, 0.18, CRUST, 0.02);
      k.box('shop', s * 0.37, -0.37, -0.02, 0.06, 0.74, 0.18, CRUST, 0.02);
      k.rod('shop', [s * 0.3, 0.39, 0], [s * 0.3, 0.72, 0], 0.006, 0x4a4a48, 4);
    }
  }, 0.7);
}

function triangle(k: Kit): void {
  k.rod('shop', [0, 0.3, 0], [0, 0.72, 0], 0.006, 0x4a4a48, 4);
  k.move(0, 0, 0, () => {
    // Cut side to the street: two of them, and what is between.
    const slab = (z: number, d: number, s: number, c: number): void => k.add('shop', new THREE.CylinderGeometry(0.42 * s, 0.42 * s, d, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, -0.06, z), c, (_, n) => 0.78 + 0.2 * Math.max(0, n.z) + 0.1 * n.y);
    slab(0.1, 0.07, 1, BREAD);
    slab(-0.12, 0.07, 1, BREAD);
    FILL.forEach((c, i) => slab(0.05 - i * 0.035, 0.034, 1.05 - (i % 2) * 0.05, c));
  }, 0.95);
  for (const s of [-1, 1]) {
    // Its lamps.
    k.rod('shop', [s * 0.72, 0.16, 0], [s * 0.72, 0.72, 0], 0.005, 0x2a2a2c, 4);
    k.add('shop', new THREE.CylinderGeometry(0.02, 0.19, 0.24, 3, 1, true).translate(s * 0.72, 0.05, 0), 0x2a2a2c);
    k.ball('bulb', s * 0.72, -0.05, 0, 0.05, 0xffe6b0, 1, 7);
  }
}

const LUNCHES: Readonly<Record<string, Lunch>> = {
  CRUSTLESS: { wall: 0xf0dcb8, half: 0.5, hang: crustless },
  'TRIANGLES ONLY': { wall: 0xe8b83a, half: 0.92, hang: triangle },
  'DESK LUNCH': { wall: 0x7f96a8, half: 0.4, desks: true },
};
let byLook: Map<number, Lunch> | undefined;
export function lunchOf(look: number): Lunch | undefined {
  byLook ??= new Map(Object.entries(LUNCHES).map(([n, l]) => [lookOf(`sg:${n}`), l]));
  return byLook.get(look);
}

export function lunchHung(k: Kit, q: Room): void {
  const l = lunchOf(q.look);
  if (!l || q.depth < 1.4) return;
  if (l.hang) for (const x of spots(q, 3, l.half)) k.move(x, 2.3, -0.75, () => l.hang!(k));
  if (!l.desks) return;
  // On the bench: a screen, its back to the street, keys, papers in a tray, a lamp, and the lunch.
  spots(q, 1.4, 0.5).forEach((x, i) => {
    const y = 0.906;
    k.move(x - 0.18, y, -0.24, () => {
      k.box('shop', 0, 0, 0, 0.2, 0.012, 0.14, 0x2a2e34);
      k.box('shop', 0, 0.01, 0.01, 0.03, 0.14, 0.02, 0x2a2e34);
      k.box('shop', 0, 0.11, 0, 0.5, 0.3, 0.022, 0x3a4048);
      k.box('bulb', 0, 0.12, -0.0125, 0.47, 0.27, 0.002, [0x2f6a4a, 0xe8eef4][i % 2]!);
      k.box('shop', 0, 0.24, 0.0125, 0.06, 0.05, 0.002, 0x8a949c);
    }, 0.15);
    k.box('shop', x - 0.16, y, -0.43, 0.36, 0.014, 0.12, 0xe2e4e6);
    for (let n = 0; n < 3; n++) k.box('shop', x + 0.32, y + n * 0.06, -0.3, 0.26, 0.012, 0.32, 0x4a525a);
    for (let n = 0; n < 2; n++) k.box('shop', x + 0.32, y + 0.012 + n * 0.06, -0.3, 0.22, 0.03, 0.29, 0xf6f4ec);
    k.tube('shop', x + 0.12, y, -0.2, 0.06, 0.055, 0.015, 0xc8322a, 10);
    k.rod('shop', [x + 0.12, y, -0.2], [x + 0.2, y + 0.3, -0.24], 0.01, 0xc8322a, 5);
    k.rod('shop', [x + 0.2, y + 0.3, -0.24], [x + 0.06, y + 0.44, -0.3], 0.01, 0xc8322a, 5);
    k.add('shop', new THREE.CylinderGeometry(0.03, 0.075, 0.1, 10, 1, true).translate(x + 0.05, y + 0.41, -0.31), 0xc8322a);
    k.ball('bulb', x + 0.05, y + 0.38, -0.31, 0.03, 0xffeab8, 1, 6);
    // (Half of it; the other half is for the three o'clock.)
    k.add('shop', new THREE.CylinderGeometry(0.075, 0.075, 0.05, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(x + 0.32, y + 0.17, -0.28), 0xe8d0a0);
  });
  // The time, which is one.
  const x = (q.x0 + q.x1) / 2;
  if (q.depth < 2.6) return;
  k.move(x, 2.72, -q.depth + 0.03, () => {
    k.add('shop', new THREE.CylinderGeometry(0.21, 0.21, 0.04, 24).rotateX(Math.PI / 2), 0x22262a);
    k.add('shop', new THREE.CircleGeometry(0.185, 24).translate(0, 0, 0.0215), 0xfaf8f2);
    for (let i = 0; i < 12; i++) k.move(0, 0, 0.023, () => k.box('shop', 0, 0.145, 0, 0.01, 0.028, 0.002, 0x22262a), 0, 0, (i * Math.PI) / 6);
    k.box('shop', 0, 0, 0.026, 0.012, 0.145, 0.002, 0x22262a);
    k.move(0, 0, 0.028, () => k.box('shop', 0, 0, 0, 0.018, 0.1, 0.002, 0xc8322a), 0, 0, -Math.PI / 6);
  });
}
