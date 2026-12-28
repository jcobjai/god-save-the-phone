import * as THREE from 'three';
import type { Kit } from './kit';
import { blob, lit } from './taverns';

/**
 * GFX-MAP, step 468: what a great firm puts in its hall to be looked at from the street: no words on any of them. Each stands
 * at the origin, within 0.7 m of it; `high`: the ceiling. It is of the shops' own paint, so it shows by day through the glass.
 */
export const STATUES = 4;
const BRASS = 0xd2a548;
const STONE = 0xe8e4da;
const TAU = Math.PI * 2;

function plinth(k: Kit, h: number, r = 0.36): void {
  k.box('shop', 0, 0, 0, r * 2 + 0.12, 0.08, r * 2 + 0.12, 0x5a564e, 0, lit);
  k.box('shop', 0, 0.08, 0, r * 2, h - 0.08, r * 2, STONE, 0, lit);
  k.box('shop', 0, h * 0.55, r + 0.006, 0.26, 0.12, 0.012, BRASS);
}
/** Four posts and a rope, so that nobody leans on it. */
function roped(k: Kit): void {
  const R = 0.62;
  const at = [[-R, -R], [R, -R], [R, R], [-R, R]] as const;
  k.fine(() => at.forEach(([x, z], i) => {
    k.tube('shop', x, 0, z, 0.075, 0.075, 0.025, BRASS, 10);
    k.tube('shop', x, 0.02, z, 0.014, 0.014, 0.8, BRASS, 6);
    k.ball('shop', x, 0.84, z, 0.03, BRASS, 1, 6);
    const [u, v] = at[(i + 1) % 4]!;
    const p = (t: number): [number, number, number] => [x + (u - x) * t, 0.78 - 0.16 * (1 - (2 * t - 1) ** 2), z + (v - z) * t];
    for (let q = 0; q < 5; q++) k.rod('shop', p(q / 5), p((q + 1) / 5), 0.013, 0x7a1c26, 5);
  }));
}

/** The telephone, as a general would be: taller than whoever comes to see it. */
function telephone(k: Kit): void {
  plinth(k, 0.7, 0.4);
  k.move(0, 0.7, 0, () => {
    k.box('shop', 0, 0, 0, 0.84, 1.66, 0.11, 0x8a6a30, 0.04, lit);
    k.box('shop', 0, 0.07, 0.057, 0.74, 1.52, 0.006, 0x3a2c18);
    // Its lock screen: a crown, and nothing else.
    k.add('shop', new THREE.ExtrudeGeometry(new THREE.Shape(([[-0.2, 0], [0.2, 0], [0.26, 0.26], [0.1, 0.12], [0, 0.32], [-0.1, 0.12], [-0.26, 0.26]] as const).map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.03, bevelEnabled: false }).translate(0, 0.78, 0.06), BRASS, lit);
    for (const [x, y] of [[-0.27, 1.07], [0, 1.13], [0.27, 1.07]] as const) k.ball('shop', x, y, 0.075, 0.035, 0xf4e2a8, 1, 8);
    k.box('shop', 0.425, 1.0, 0, 0.02, 0.2, 0.05, 0x6a4e20);
  }, 0, -0.05);
  roped(k);
}
/** A crown on three wires, over a pool that is only polished stone. */
function overhead(k: Kit, high: number): void {
  k.tube('shop', 0, 0, 0, 0.62, 0.64, 0.05, 0x2a2e34, 28);
  k.tube('shop', 0, 0.05, 0, 0.56, 0.56, 0.004, 0x8fa4b0, 28);
  k.move(0, 1.55, 0, () => {
    k.tube('shop', 0, 0, 0, 0.5, 0.46, 0.2, BRASS, 24, true);
    k.tube('shop', 0, -0.02, 0, 0.51, 0.51, 0.05, 0xf4e2a8, 24);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [u, v] = [Math.cos(a + 0.24), Math.sin(a + 0.24)];
      const [m, n] = [Math.cos(a - 0.24), Math.sin(a - 0.24)];
      k.poly('shop', [[m * 0.47, 0.19, n * 0.47], [u * 0.47, 0.19, v * 0.47], [c * 0.53, i % 2 ? 0.42 : 0.56, s * 0.53]], i % 2 ? BRASS : 0xe4bc62);
      k.ball('shop', c * 0.53, i % 2 ? 0.44 : 0.59, s * 0.53, i % 2 ? 0.03 : 0.045, i % 2 ? 0xf4e2a8 : 0xb8202a, 1, 7);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.4;
      k.rod('shop', [Math.cos(a) * 0.47, 0.18, Math.sin(a) * 0.47], [0, high - 1.57, 0], 0.005, 0x3a3a3c, 4);
    }
  });
}
/** Whatever it was: the lamp is still on it, the rope still round it, and the dust shows where it stood. */
function taken(k: Kit, high: number): void {
  plinth(k, 1.02);
  k.tube('shop', 0, 1.02, 0, 0.2, 0.2, 0.004, 0xffffff, 20);
  k.tube('shop', 0, high - 0.2, 0, 0.07, 0.09, 0.19, 0x1c1c20, 10);
  k.tube('bulb', 0, high - 0.205, 0, 0.075, 0.075, 0.006, 0xfff0d0, 10);
  // A card, propped where it was.
  k.move(0.1, 1.02, 0.2, () => k.box('shop', 0, 0, 0, 0.16, 0.1, 0.006, 0xfdfcf6), 0.2, -0.25);
  roped(k);
}
/** A kettle in brass, for a firm that knows what it runs on. */
function kettle(k: Kit): void {
  plinth(k, 0.8, 0.42);
  k.move(0, 0.8, 0, () => {
    k.tube('shop', 0, 0, 0, 0.36, 0.38, 0.05, 0x7a5a24, 22);
    blob(k, 0, 0.34, 0, 0.42, 0.34, 0.42, BRASS);
    blob(k, 0, 0.64, 0, 0.21, 0.07, 0.21, 0xe4bc62);
    k.ball('shop', 0, 0.75, 0, 0.055, 0x2a1a12, 1, 10);
    // The spout, and the handle over it all.
    const spout = [[0.34, 0.3], [0.48, 0.42], [0.54, 0.6], [0.62, 0.68]] as const;
    spout.slice(1).forEach(([x, y], i) => k.rod('shop', [spout[i]![0], spout[i]![1], 0], [x, y, 0], 0.07 - i * 0.014, BRASS, 10));
    k.add('shop', new THREE.TorusGeometry(0.4, 0.032, 7, k.lean ? 14 : 22, Math.PI).translate(0, 0.6, 0), 0x2a1a12, lit);
  });
  roped(k);
}

export function statue(k: Kit, i: number, high: number): void {
  [telephone, overhead, taken, kettle][i % STATUES]!(k, high);
}

/** The firm's own crown, in metal on the dressed wall over whoever is at the desk; faces +z. */
export function crest(k: Kit, x: number, y: number, z: number, s: number): void {
  const shape = new THREE.Shape(([[-0.5, 0], [0.5, 0], [0.64, 0.6], [0.26, 0.3], [0, 0.76], [-0.26, 0.3], [-0.64, 0.6]] as const).map(([a, b]) => new THREE.Vector2(a * s, b * s)));
  k.add('shop', new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }).translate(x, y, z), BRASS, lit);
  k.box('shop', x, y - 0.17 * s, z + 0.015, s, 0.1 * s, 0.03, BRASS, 0, lit);
  for (const [a, b] of [[-0.64, 0.66], [0, 0.84], [0.64, 0.66]] as const) k.ball('shop', x + a * s, y + b * s, z + 0.015, 0.07 * s, 0xf4e2a8, 1, 8);
}
