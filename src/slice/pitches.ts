import * as THREE from 'three';
import { GFX } from '../config';
import { bunch, standKind } from './flowers';
import type { Kit } from './kit';
import { CLOTH, bookRow } from './bookcase';
import { FRUIT } from './stands';

/**
 * GFX-MAP, step 523: what the barrows in the market hall sell (`market.ts`): fruit, flowers, bread, books, telephone cases, hats.
 * Each lies on a table whose top is y = 0, its middle the origin, and faces its customers at +z. The same every time.
 */
const { w: W, d: D } = GFX.market.barrow;
const wave = (i: number): number => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
const pick = <T>(l: readonly T[], i: number): T => l[Math.floor(wave(i) * l.length)]!;

const DEAL = 0xc9a878;
const WOOD = 0x7a5a3a;
/** Three steps up from the customer: how high and how far back. */
const STEPS = [[0.02, 0.4], [0.17, 0.02], [0.32, -0.36]] as const;

/** The steps the goods stand on, under a dark cloth. */
function steps(k: Kit, cloth: number): void {
  for (const [y, z] of STEPS.slice(1)) k.box('canvas', 0, 0, z, W - 0.12, y - 0.005, 0.37, cloth);
}

/** A price on a card on a stick. */
function price(k: Kit, x: number, y: number, z: number): void {
  k.box('timber', x, y, z, 0.01, 0.13, 0.01, 0xb8945f);
  k.box('card', x, y + 0.08, z + 0.008, 0.14, 0.09, 0.004, 0x1c1c1c);
  k.box('card', x, y + 0.108, z + 0.011, 0.08, 0.032, 0.002, 0xb8b3a4);
}

/** A shallow deal box, tipped to who looks, with `fill` in it. */
function tray(k: Kit, x: number, y: number, z: number, w: number, d: number, fill: () => void): void {
  k.move(x, y + 0.03, z, () => {
    k.box('timber', 0, 0, 0, w, 0.012, d, DEAL);
    for (const s of [-1, 1]) {
      k.box('timber', 0, 0, s * (d / 2 - 0.007), w, 0.1, 0.014, DEAL);
      k.box('timber', s * (w / 2 - 0.007), 0, 0, 0.014, 0.1, d, 0xb8945f);
    }
    fill();
  }, 0, 0.16);
}

function fruit(k: Kit): void {
  steps(k, 0x2f6a3a);
  STEPS.forEach(([y, z], row) => {
    for (let c = 0; c < 5; c++) {
      const i = row * 5 + c;
      tray(k, -1 + c * 0.5, y, z, 0.47, 0.34, () => {
        // Melons and cabbages, or apples and oranges.
        const [nx, nz, r] = i % 4 === 2 ? [3, 2, 0.074] : [4, 3, 0.055];
        const color = FRUIT[(i * 3) % FRUIT.length]!;
        for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
          const q = i * 20 + a * 4 + b;
          const at = [(a - (nx - 1) / 2) * (0.43 / nx), 0.065 + 0.03 * wave(q), (b - (nz - 1) / 2) * (0.3 / nz)] as const;
          k.add('gloss', new THREE.SphereGeometry(r, nx === 3 ? 8 : 6, 3, 0, Math.PI * 2, 0, Math.PI * 0.62).scale(1, 0.92, 1).translate(...at), color, () => 0.52 + 0.24 * wave(q + 3));
        }
        if (c % 2 === row % 2) price(k, 0.13, 0.08, -0.1);
      });
    }
  });
}

function flowers(k: Kit): void {
  steps(k, 0x33413a);
  STEPS.forEach(([y, z], row) => {
    for (let c = 0; c < 9; c++) {
      const i = row * 9 + c;
      const x = -1.12 + c * 0.28;
      k.tube('chrome', x, y, z, 0.085, 0.11, 0.22, [0xa4a8ac, 0x8d9096, 0xb8bbb8][i % 3]!, 12, true);
      k.add('paint', new THREE.SphereGeometry(0.11, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.95, 0.6, 0.95).translate(x, y + 0.2, z), 0x26401f);
      bunch(k, standKind(i), x, y + 0.18, z, 0.5, 'bunchesOut');
    }
  });
}

const CRUST = [0xa9713a, 0x9a6230, 0xb98246, 0x8a5428] as const;

function bread(k: Kit): void {
  steps(k, 0xd8cdb4);
  const loaf = (x: number, y: number, z: number, l: number, h: number, t: number, q: number, yaw = 0): void =>
    k.move(x, y, z, () => {
      k.add('timber', new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(l / 2, h, t / 2), pick(CRUST, q));
      // Slashed before it went in.
      const cuts = Math.max(1, Math.round(l / 0.12));
      for (let c = 0; c < cuts; c++) {
        const u = (c - (cuts - 1) / 2) * (l / (cuts + 0.6));
        k.move(u, h * Math.sqrt(1 - (2 * u / l) ** 2) - 0.004, 0, () => k.box('card', 0, 0, 0, 0.018, 0.006, t * 0.5, 0xe2c48e), 0.5);
      }
    }, yaw);
  // Round loaves in front, tins behind them, long ones standing in baskets at the back.
  for (let c = 0; c < 8; c++) loaf(-1.1 + c * 0.315, STEPS[0][0], STEPS[0][1], 0.27, 0.13, 0.25, c, wave(c) * 0.8);
  for (let c = 0; c < 10; c++) loaf(-1.13 + c * 0.25, STEPS[1][0], STEPS[1][1], 0.31, 0.16, 0.18, c + 20, Math.PI / 2);
  for (let b = 0; b < 4; b++) {
    const x = -0.95 + b * 0.63;
    const [y, z] = STEPS[2];
    k.tube('timber', x, y, z, 0.13, 0.17, 0.26, 0xb48a52, 14, true);
    for (let c = 0; c < 7; c++) {
      const [a, lean] = [(c / 7) * Math.PI * 2, 0.1 + 0.08 * wave(b * 9 + c)];
      k.move(x + Math.cos(a) * 0.085, y + 0.03, z + Math.sin(a) * 0.085, () => k.add('timber', new THREE.CapsuleGeometry(0.035, 0.42 + 0.1 * wave(c + b), 3, 7).translate(0, 0.28, 0), pick(CRUST, c + b * 7)), 0, Math.sin(a) * lean, -Math.cos(a) * lean);
    }
  }
  for (const x of [-0.95, 0.3, 1]) price(k, x, STEPS[1][0] + 0.14, STEPS[1][1] + 0.12);
}

function books(k: Kit): void {
  steps(k, 0x3a2a24);
  // Two boxes deep of spines, and the ones worth opening lying in front.
  for (const [row, [y, z]] of STEPS.slice(1).entries()) {
    k.box('timber', 0, y, z - 0.12, W - 0.14, 0.2, 0.014, WOOD);
    for (const s of [-1, 1]) k.box('timber', s * (W / 2 - 0.08), y, z, 0.02, 0.2, 0.25, WOOD);
    k.move(-W / 2 + 0.1, y, z - 0.09, () => bookRow(k, 'card', 90 + row * 90, W - 0.2, 0.33, 0.2));
  }
  const [y, z] = STEPS[0];
  for (let c = 0; c < 9; c++)
    for (let j = 0; j < 1 + (c * 5) % 4; j++)
      k.move(-1.1 + c * 0.275, y - 0.02 + j * 0.036, z, () => {
        const color = pick(CLOTH, c * 7 + j * 3);
        k.box('card', 0, 0, 0, 0.2, 0.034, 0.27, color);
        k.box('card', 0, 0.034, 0, 0.13, 0.002, 0.05, 0xe0d2a8);
      }, (wave(c * 9 + j) - 0.5) * 0.3);
}

const CASES = [0xc8203a, 0x23408a, 0xf0c23c, 0x2f8a6a, 0xe88ab0, 0x222428, 0xe8e2d4, 0x7a4aa8, 0xe2703a] as const;

function cases(k: Kit): void {
  // A board of them on hooks behind; and in the middle, on a cushion, the one that is not for sale.
  const back = -D / 2 + 0.12;
  k.box('timber', 0, 0, back, W - 0.14, 1.06, 0.02, 0xe6e0d0);
  const one = (x: number, y: number, z: number, i: number, pitch = 0): void =>
    k.move(x, y, z, () => {
      k.box('gloss', 0, 0, 0, 0.088, 0.17, 0.012, pick(CASES, i));
      k.box('gloss', -0.02, 0.118, 0.0065, 0.036, 0.04, 0.003, 0x141518);
      if (i % 3 === 0) k.box('card', 0, 0.04, 0.0065, 0.06, 0.05, 0.002, pick(CASES, i + 31));
    }, 0, pitch);
  for (let row = 0; row < 5; row++)
    for (let c = 0; c < 16; c++) {
      const x = -1.14 + c * 0.152;
      one(x, 0.06 + row * 0.2, back + 0.025, row * 16 + c);
      k.rod('chrome', [x, 0.235 + row * 0.2, back], [x, 0.235 + row * 0.2, back + 0.05], 0.003, 0xb4b8bc, 4);
    }
  for (const s of [-1, 1]) {
    k.box('timber', s * 0.75, 0, 0.28, 0.98, 0.03, 0.6, DEAL);
    for (let row = 0; row < 3; row++) for (let c = 0; c < 8; c++) one(s * 0.75 - 0.41 + c * 0.117, 0.036, 0.52 - row * 0.2, 90 + row * 8 + c + (s > 0 ? 40 : 0), -Math.PI / 2 + 0.05);
  }
  k.box('canvas', 0, 0, 0.2, 0.34, 0.1, 0.3, 0x5a1420);
  k.add('canvas', new THREE.SphereGeometry(1, 14, 6).scale(0.16, 0.05, 0.14).translate(0, 0.14, 0.2), 0xa01c30);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.ball('brass', x * 0.13, 0.13, 0.2 + z * 0.11, 0.018, 0xd9ae4c, 1, 6);
  k.move(0, 0.2, 0.28, () => k.box('brass', 0, 0, 0, 0.09, 0.17, 0.014, 0xe2b84e), 0, -1.1);
}

const WOOLS = [0x8a2a2a, 0x2a4a6a, 0xc48a2a, 0x3f5a3a, 0x8a8f90, 0xd8cdb4, 0x4a3a5a, 0xb8563a] as const;

function hats(k: Kit): void {
  steps(k, 0x4a4038);
  // Bobble hats on their stands, flat ones in front, scarves over a rail.
  for (const [row, [y, z]] of STEPS.slice(0, 2).entries())
    for (let c = 0; c < 8; c++) {
      const [i, x] = [row * 8 + c, -1.08 + c * 0.308];
      const color = pick(WOOLS, i + 2);
      k.move(x, y, z, () => {
        const up = row ? 0.09 : 0.01;
        if (row) k.tube('timber', 0, 0, 0, 0.05, 0.035, up, WOOD, 8);
        k.tube('canvas', 0, up, 0, 0.108, 0.108, 0.055, pick(WOOLS, i + 11), 14);
        k.add('canvas', new THREE.SphereGeometry(0.104, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.25, 1).translate(0, up + 0.05, 0), color, (_, n) => 0.72 + 0.28 * n.y);
        k.ball('canvas', 0, up + 0.2, 0, 0.038, pick(WOOLS, i + 11), 1, 8);
      });
    }
  const back = -D / 2 + 0.14;
  for (const s of [-1, 1]) k.box('timber', s * (W / 2 - 0.14), 0, back, 0.04, 1.02, 0.04, WOOD);
  k.rod('timber', [-W / 2 + 0.14, 0.99, back], [W / 2 - 0.14, 0.99, back], 0.016, 0x8a683f, 8);
  for (let c = 0; c < 12; c++) {
    const [x, l] = [-1.04 + c * 0.189, 0.5 + 0.16 * wave(c + 4)];
    const [a, b] = [pick(WOOLS, c + 40), pick(WOOLS, c + 61)];
    for (let j = 0; j < 6; j++) k.box('canvas', x, 0.99 - ((j + 1) * l) / 6, back + 0.022, 0.15, l / 6, 0.012, j % 2 ? b : a);
    k.box('canvas', x, 0.985, back, 0.15, 0.03, 0.056, a);
  }
}

export const PITCHES: readonly ((k: Kit) => void)[] = [fruit, flowers, bread, books, cases, hats];
