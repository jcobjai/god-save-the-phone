import * as THREE from 'three';
import { lookOf } from './dining';
import type { Kit } from './kit';
import { type Room, spots } from './taproom';

/**
 * GFX-MAP, step 433: what a pub is called after hangs inside over the window, where it is seen above the lower panes: a crown,
 * crooked; a duke, asleep; three pigeons; a whistle, dripping; a ship, dry; and, in the Former Pub, a model of the flats.
 */
export interface Tavern { wall: number; seat: number; /** Half its width (m). */ half: number; hang: (k: Kit) => void }
const GILT = 0xd8ae4c;
export const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.72 + 0.22 * n.y + 0.28 * Math.max(0, n.z);
export const blob = (k: Kit, x: number, y: number, z: number, rx: number, ry: number, rz: number, c: number, tilt = 0): void =>
  k.add('shop', new THREE.SphereGeometry(1, k.lean ? (Math.min(rx, rz) < 0.075 ? 6 : 8) : Math.min(rx, rz) < 0.075 ? 10 : 14, k.lean ? (Math.min(rx, rz) < 0.075 ? 5 : 6) : Math.min(rx, rz) < 0.075 ? 7 : 9).scale(rx, ry, rz).rotateZ(tilt).translate(x, y, z), c, lit);
export const line = (k: Kit, x: number, y: number, to = 0.62): void => k.rod('shop', [x, y, 0], [x, to, 0], 0.006, 0x2a1a10, 4);

function crown(k: Kit): void {
  line(k, 0, 0.3);
  k.move(0, 0, 0, () => {
    k.tube('shop', 0, -0.16, 0, 0.3, 0.27, 0.14, GILT, 20, true);
    k.tube('shop', 0, -0.17, 0, 0.29, 0.29, 0.04, 0xf2ece0, 20);
    blob(k, 0, 0.0, 0, 0.24, 0.19, 0.24, 0x8a1c2a);
    for (let i = 0; i < 8; i++) {
      const [c, s] = [Math.cos(i * 0.7854), Math.sin(i * 0.7854)];
      k.add('shop', new THREE.ConeGeometry(0.065, 0.16, 5).translate(c * 0.29, 0.05, s * 0.29), GILT, lit);
      k.ball('shop', c * 0.29, 0.145, s * 0.29, 0.026, 0xf2ece0, 1, 6);
      k.ball('shop', c * 0.292, -0.08, s * 0.292, 0.026, i % 2 ? 0x2f7a8a : 0xb8262a, 1, 6);
    }
    for (const a of [0, Math.PI / 2]) k.add('shop', new THREE.TorusGeometry(0.27, 0.022, 5, 14, Math.PI).rotateY(a).translate(0, 0.0, 0), GILT, lit);
    k.ball('shop', 0, 0.3, 0, 0.045, GILT, 1, 8);
  }, 0, 0, -0.32);
}

function duke(k: Kit): void {
  // In a gilt frame: a nightcap, a moustache, closed eyes.
  for (const s of [-0.24, 0.24]) line(k, s, 0.4);
  k.box('shop', 0, -0.42, 0, 0.72, 0.84, 0.05, GILT);
  k.box('shop', 0, -0.36, 0.022, 0.6, 0.72, 0.02, 0x26405a);
  const flat = (x: number, y: number, rx: number, ry: number, c: number, z: number, t = 0): void => k.add('shop', new THREE.CircleGeometry(1, 18).scale(rx, ry, 1).rotateZ(t).translate(x, y, 0.034 + z), c);
  k.poly('shop', [[-0.27, -0.355, 0.036], [0.27, -0.355, 0.036], [0.17, -0.13, 0.036], [-0.17, -0.13, 0.036]], 0x7a1c2a);
  for (const y of [-0.3, -0.24, -0.18]) flat(0, y, 0.014, 0.014, GILT, 0.004);
  flat(0.02, 0.0, 0.125, 0.155, 0xe0b090, 0.004, 0.18);
  k.poly('shop', [[-0.14, 0.09, 0.042], [0.13, 0.05, 0.042], [0.03, 0.27, 0.042]], 0xf0ece0);
  k.poly('shop', [[0.13, 0.05, 0.043], [0.24, -0.05, 0.043], [0.03, 0.27, 0.043]], 0xdcd6c8);
  flat(0.24, -0.06, 0.036, 0.036, 0xb8323a, 0.01);
  for (const s of [-1, 1]) {
    k.move(0.015 + s * 0.052, 0.005 + s * -0.008, 0.044, () => k.box('shop', 0, 0, 0, 0.058, 0.01, 0.002, 0x3a2418), 0, 0, s * 0.22 - 0.1);
    flat(0.035 + s * 0.05, -0.078, 0.058, 0.02, 0x6a5a4a, 0.008, s * 0.3);
  }
  flat(0.03, -0.035, 0.018, 0.026, 0xc89070, 0.009);
}

function pigeons(k: Kit): void {
  for (const s of [-0.52, 0.52]) line(k, s, -0.2);
  k.rod('shop', [-0.62, -0.2, 0], [0.62, -0.2, 0], 0.022, 0x3a1c0e, 7);
  for (const [i, x] of [-0.38, 0, 0.38].entries()) {
    const f = i === 1 ? -1 : 1;
    blob(k, x, 0, 0, 0.17, 0.115, 0.1, GILT, f * 0.45);
    blob(k, x + f * 0.135, 0.14, 0, 0.062, 0.062, 0.058, GILT);
    blob(k, x + f * 0.115, 0.075, 0, 0.07, 0.085, 0.066, GILT);
    k.add('shop', new THREE.ConeGeometry(0.02, 0.06, 5).rotateZ((-f * Math.PI) / 2).translate(x + f * 0.215, 0.135, 0), 0x8a5a2a, lit);
    k.move(x - f * 0.2, -0.085, 0, () => k.box('shop', 0, -0.03, 0, 0.17, 0.035, 0.09, 0xb8903c), 0, 0, f * 0.45);
    for (const s of [-1, 1]) {
      blob(k, x - f * 0.03, 0.0, s * 0.082, 0.13, 0.066, 0.03, 0xc49a40, f * 0.45);
      k.ball('shop', x + f * 0.155, 0.155, s * 0.052, 0.011, 0x17110c, 1, 5);
      k.rod('shop', [x + 0.0, -0.09, s * 0.03], [x + 0.0, -0.19, s * 0.03], 0.009, 0x8a5a2a, 4);
    }
  }
}

function whistle(k: Kit): void {
  line(k, -0.12, 0.2);
  line(k, 0.38, 0.1);
  const [B, seg] = [0xe0b850, k.lean ? 14 : 24];
  k.add('shop', new THREE.CylinderGeometry(0.21, 0.21, 0.22, seg).rotateX(Math.PI / 2).translate(-0.14, 0, 0), B, lit);
  for (const s of [-1, 1]) k.add('shop', new THREE.TorusGeometry(0.2, 0.016, 4, seg).translate(-0.14, 0, s * 0.11), 0xb08a34, lit);
  k.add('shop', new THREE.CircleGeometry(0.08, 14).translate(-0.14, 0, 0.113), 0x7a5a20);
  k.box('shop', 0.17, 0.05, 0, 0.58, 0.15, 0.2, B, 0.02, lit);
  k.box('shop', 0.05, 0.2, 0, 0.14, 0.006, 0.16, 0x2a1c0c);
  k.box('shop', 0.45, 0.065, 0, 0.05, 0.12, 0.21, 0xb08a34);
  k.add('shop', new THREE.TorusGeometry(0.05, 0.012, 5, 12).translate(-0.38, 0.03, 0), 0xb08a34, lit);
  // Wet.
  for (const [x, y, s] of [[-0.14, -0.29, 1], [-0.06, -0.38, 0.7], [0.3, -0.05, 0.8]] as const) {
    blob(k, x, y, 0, 0.028 * s, 0.03 * s, 0.028 * s, 0x9ad0e8);
    k.add('shop', new THREE.ConeGeometry(0.024 * s, 0.06 * s, 8).translate(x, y + 0.042 * s, 0), 0x9ad0e8, lit);
  }
}

function ship(k: Kit): void {
  for (const s of [-0.34, 0.36]) line(k, s, -0.02);
  const hull = (y0: number, y1: number, c: number, wide: number, long: number): void => {
    const side = [-1, -0.7, 0, 0.6, 1].map((t) => [t * long, wide * [0.6, 0.95, 1, 0.75, 0.04][Math.round((t + 1) * 2)]!, 0] as const);
    for (let i = 0; i + 1 < side.length; i++) for (const s of [-1, 1]) {
      const [a, b] = [side[i]!, side[i + 1]!];
      const low = 0.62;
      // (Drawn once: this material shows both its sides.)
      k.poly('shop', [[a[0] * 0.86, y0, s * a[1] * low], [b[0] * 0.86, y0, s * b[1] * low], [b[0], y1 + b[0] * b[0] * 0.12, s * b[1]], [a[0], y1 + a[0] * a[0] * 0.12, s * a[1]]], c);
    }
  };
  hull(-0.3, -0.17, 0xa8322a, 0.09, 0.5);
  hull(-0.17, -0.02, 0x1f2f4a, 0.13, 0.56);
  k.box('shop', 0, -0.04, 0, 0.86, 0.012, 0.18, 0xb98a54);
  k.rod('shop', [0.5, 0.03, 0], [0.74, 0.12, 0], 0.01, 0x8a5a30, 5);
  for (const [x, h] of [[-0.3, 0.42], [0.02, 0.54], [0.32, 0.44]] as const) {
    k.rod('shop', [x, -0.04, 0], [x, h, 0], 0.012, 0x8a5a30, 5);
    for (const [y, half, tall] of [[h * 0.12, 0.135, h * 0.4], [h * 0.58, 0.1, h * 0.3]] as const) {
      k.rod('shop', [x, y + tall, -half], [x, y + tall, half], 0.007, 0x8a5a30, 4);
      // (Full sails, seen from the street: across the page, not end on.)
      k.poly('shop', [[x - half, y, 0.02], [x + half, y, 0.02], [x + half * 0.86, y + tall, 0], [x - half * 0.86, y + tall, 0]], 0xf0e8d4);
    }
  }
}

function flats(k: Kit): void {
  for (const s of [-0.4, 0.4]) line(k, s, -0.3);
  k.box('shop', 0, -0.36, 0, 0.98, 0.05, 0.42, 0xe8e4da);
  k.box('shop', 0, -0.31, 0, 0.92, 0.008, 0.38, 0x7aa05a);
  for (const [x, z, w, h] of [[-0.24, -0.04, 0.24, 0.5], [0.06, -0.08, 0.2, 0.7], [0.31, -0.02, 0.2, 0.38]] as const) {
    k.box('shop', x, -0.302, z, w, h, 0.18, 0xf4f2ec);
    for (let y = -0.26; y < -0.302 + h - 0.06; y += 0.085) {
      k.box('shop', x, y, z + 0.0915, w - 0.03, 0.045, 0.004, 0x5a7a8c);
      k.box('shop', x, y - 0.006, z + 0.1, w, 0.008, 0.025, 0xd8d4ca);
      if (Math.round(y * 100) % 3 === 0) k.box('bulb', x - w * 0.22, y + 0.004, z + 0.095, w * 0.24, 0.036, 0.002, 0xffe0a0);
    }
  }
  for (const [x, z] of [[-0.42, 0.12], [-0.08, 0.13], [0.16, 0.14], [0.44, 0.12]] as const) { k.rod('shop', [x, -0.3, z], [x, -0.24, z], 0.006, 0x5a3a20, 4); k.ball('shop', x, -0.2, z, 0.045, 0x4a7a3a, 1, 6); }
}

const TAVERNS: Readonly<Record<string, Tavern>> = {
  'THE CROOKED CROWN': { wall: 0x7a4a2a, seat: 0x7a1c1c, half: 0.42, hang: crown },
  'THE SLEEPY DUKE': { wall: 0x3a4f6a, seat: 0x2a3a5a, half: 0.4, hang: duke },
  'THE THREE PIGEONS': { wall: 0x5a6a48, seat: 0x3f5a34, half: 0.68, hang: pigeons },
  'THE WET WHISTLE': { wall: 0x7a2a2a, seat: 0x3a1c14, half: 0.52, hang: whistle },
  'THE FORMER PUB': { wall: 0xb8b4ac, seat: 0x55585c, half: 0.54, hang: flats },
  'THE DRY DOCK': { wall: 0x2f5a66, seat: 0xb08a3a, half: 0.8, hang: ship },
};
let byLook: Map<number, Tavern> | undefined;
export function tavernOf(look: number): Tavern | undefined {
  byLook ??= new Map(Object.entries(TAVERNS).map(([n, t]) => [lookOf(`sg:${n}`), t]));
  return byLook.get(look);
}

export function tavern(k: Kit, q: Room): void {
  const t = tavernOf(q.look);
  if (!t || q.depth < 1.6) return;
  // One either side of the door, in the middle of its window; in a very wide one more than one.
  for (const x of spots(q, 3.6, t.half)) k.move(x, 2.32, -0.85, () => t.hang(k));
}
