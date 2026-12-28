import * as THREE from 'three';
import { carboy, rowOfJars } from './apothecary';
import { television } from './greatScreen';
import { dispensaryOf, dispensaryWindow, pump, SHAMPOO } from './dispensary';
import { DISPLAYS, display } from './display';
import { bargainCounter, beachBall, pail } from './cheap';
import { jewelBust, ringTray } from './jewelBust';
import { Faces } from './faces';
import type { Kit } from './kit';
import { phoneCase } from './phoneCases';
import { label, packets } from './packets';
import { type Room, bottle, spots } from './taproom';
import { SHIRTS, STEEL, tools } from './trades';
import { till } from './till';
import { phoneSteps } from './vapeBar';

/**
 * GFX-MAP, step 315: a jeweller's, a chemist's and a gadget shop, each furnished to fit whatever width and depth its front
 * has. The frame is the front's: x along it, the glass at z 0, the back wall at -depth.
 */

/** A cut stone, very small: eight faces. */
function stud(k: Kit, x: number, y: number, z: number, r: number, c: number): void {
  k.add('shop', new THREE.OctahedronGeometry(r).translate(x, y, z), c, (_, n) => 0.85 + 0.4 * Math.abs(n.x));
}
const STONES = [0xe8e8f0, 0xd8322a, 0x2f9a5a, 0x2f6fd0, 0xf2f2f6] as const;

export function jeweller(k: Kit, q: Room): void {
  const { m, w, back, r, box, pick, across } = tools(k, q);
  const WOOD = pick([0x3a2018, 0x5a3a22, 0x24282c]);
  const VELVET = pick([0x5a1420, 0x1c2c4a, 0x1f3f34, 0x4a2a52]);
  const GOLD = 0xd9a93e;
  const deep = q.depth >= 2.4;
  // Along the back: cupboards, and lit cases over them with gilt frames.
  const bays = across(1.2, 0.08);
  const bw = (w - 0.16) / bays.length;
  bays.forEach((x, i) => {
    box(x, 0, back + 0.16, bw - 0.03, 0.8, 0.3, WOOD, 0.01);
    for (const e of [-1, 1]) {
      box(x + e * bw * 0.235, 0.1, back + 0.316, bw * 0.4, 0.58, 0.012, new THREE.Color(WOOD).multiplyScalar(1.5).getHex());
      k.ball('shop', x + e * 0.05, 0.42, back + 0.335, 0.014, GOLD, 1, 6);
    }
    box(x, 0.8, back + 0.17, bw - 0.01, 0.035, 0.33, WOOD);
    box(x, 0.9, back + 0.03, bw - 0.1, 1.5, 0.05, VELVET);
    for (const e of [-1, 1]) box(x + e * (bw / 2 - 0.05), 0.84, back + 0.12, 0.05, 1.6, 0.22, GOLD);
    box(x, 2.4, back + 0.13, bw - 0.02, 0.08, 0.24, GOLD);
    k.box('bulb', x, 2.385, back + 0.15, bw - 0.16, 0.012, 0.05, 0xffe2ae);
    for (const [row, y] of [0.92, 1.42, 1.92].entries()) {
      if (row) box(x, y - 0.014, back + 0.14, bw - 0.12, 0.012, 0.18, 0xc8d8dc);
      const n = Math.max(2, Math.floor((bw - 0.24) / 0.22));
      for (let j = 0; j < n; j++) {
        const px = x + ((j - (n - 1) / 2) * (bw - 0.24)) / n;
        const kind = (i + row + j) % 3;
        if (kind === 0) jewelBust(k, px, y, back + 0.13, 0.24, 0x6e6484, GOLD, STONES[(i + j) % 5]!);
        // A watch round its cushion; a clock on its feet.
        else if (kind === 1) {
          box(px, y, back + 0.13, 0.09, 0.09, 0.07, 0xe9e0cc, 0.02);
          k.move(px, y + 0.055, back + 0.17, () => k.tube('shop', 0, 0, 0, 0.032, 0.032, 0.01, (i + j) % 2 ? GOLD : STEEL, 12), 0, Math.PI / 2);
          k.move(px, y + 0.055, back + 0.181, () => k.tube('shop', 0, 0, 0, 0.025, 0.025, 0.003, 0xf6f4ec, 10), 0, Math.PI / 2);
        } else {
          box(px, y, back + 0.12, 0.13, 0.19, 0.08, WOOD, 0.02);
          k.move(px, y + 0.11, back + 0.162, () => k.tube('shop', 0, 0, 0, 0.048, 0.048, 0.006, 0xf6f4ec, 12), 0, Math.PI / 2);
          k.fine(() => k.rod('shop', [px, y + 0.11, back + 0.171], [px + 0.02, y + 0.135, back + 0.171], 0.003, 0x1a1a1a, 4));
        }
      }
    }
  });
  // (Their windows are high ones.)
  const SILL = 0.98;
  // In the window: velvet steps, a bust to each, rings on their cones, all under a line of light.
  if (q.depth >= 1)
    spots(q, 0.95, 0.42).forEach((x, i) => {
      box(x, 0, -0.38, 0.8, SILL, 0.42, WOOD, 0.01);
      box(x, SILL, -0.38, 0.82, 0.03, 0.44, VELVET);
      box(x, SILL + 0.03, -0.46, 0.5, 0.12, 0.2, VELVET, 0.02);
      jewelBust(k, x, SILL + 0.15, -0.46, 0.36, i % 2 ? 0xefe6d6 : 0x6e6484, i % 2 ? GOLD : 0xf4efe6, STONES[1 + (i % 3)]!);
      for (const e of [-1, 1]) {
        jewelBust(k, x + e * 0.27, SILL + 0.03, -0.36, 0.2, i % 2 ? 0x6e6484 : 0xefe6d6, e > 0 ? GOLD : STEEL, STONES[(i + 2 + e) % 5]!);
      }
      // Over them a shelf of glass on four gilt legs, for what is dearer still.
      const high = SILL + 0.72;
      box(x, high - 0.012, -0.5, 0.76, 0.012, 0.18, 0xc8d8dc);
      for (const e of [-1, 1]) {
        k.rod('shop', [x + e * 0.36, SILL + 0.03, -0.44], [x + e * 0.36, high + 0.03, -0.44], 0.008, GOLD, 4);
        jewelBust(k, x + e * 0.22, high, -0.5, 0.19, i % 2 ? 0xefe6d6 : 0x6e6484, e > 0 ? STEEL : GOLD, STONES[(i + 3 + e) % 5]!);
      }
      box(x, high, -0.5, 0.1, 0.11, 0.07, 0xe9e0cc);
      k.fine(() => k.add('shop', new THREE.CircleGeometry(0.036, 10).translate(x, high + 0.06, -0.464), GOLD));
      k.fine(() => k.add('shop', new THREE.CircleGeometry(0.028, 10).translate(x, high + 0.06, -0.462), 0xf6f4ec));
      ringTray(k, x, SILL + 0.032, -0.27, 0.38, 0xefe6d6, GOLD, STONES, i);
      k.fine(() => box(x, SILL + 0.012, -0.155, 0.82, 0.012, 0.006, GOLD));
      k.box('bulb', x, SILL + 0.035, -0.19, 0.7, 0.008, 0.01, 0xfff0cc);
    });
  if (!deep) return;
  // The counter: a glass case on wood, trays of rings lit from within, a stool before it.
  const z = back + 1.25;
  const cw = Math.min(5, w - 1.1);
  box(m, 0, z, cw, 0.62, 0.52, WOOD, 0.01);
  k.box('bulb', m, 0.625, z - 0.2, cw - 0.1, 0.01, 0.03, 0xffeccc);
  box(m, 0.62, z, cw - 0.04, 0.03, 0.46, VELVET);
  for (const e of [-1, 1]) for (const f of [-1, 1]) box(m + e * (cw / 2 - 0.015), 0.62, z + f * 0.245, 0.03, 0.36, 0.03, GOLD);
  for (const f of [-1, 1]) box(m, 0.97, z + f * 0.245, cw, 0.03, 0.03, GOLD);
  box(m, 0.985, z, cw, 0.012, 0.5, 0xc8d8dc);
  for (let x = m - cw / 2 + 0.24, i = 0; x < m + cw / 2 - 0.15; x += 0.36, i++) {
    box(x, 0.65, z + 0.04, 0.28, 0.03, 0.24, i % 2 ? 0xe9e0cc : 0x17171a, 0.008);
    for (let a = 0; a < 6; a++) stud(k, x - 0.09 + (a % 3) * 0.09, 0.69, z - 0.02 + (a > 2 ? 0.12 : 0), 0.018, a % 2 ? STONES[(i + a) % 5]! : GOLD);
  }
  const sx = m + (q.d0 + q.d1 < q.x0 + q.x1 ? 1 : -1) * cw * 0.22;
  k.somebody(sx, 0.02, z - 0.6, 0, 0x1c1c22, 0x1c1c22);
  if (z + 0.65 < -0.95) {
    k.somebody(sx + (sx > m ? -0.55 : 0.55), 0.02, z + 0.62, Math.PI, pick(SHIRTS));
    k.tube('shop', sx, 0, z + 0.55, 0.16, 0.16, 0.03, GOLD, 14);
    k.tube('shop', sx, 0.03, z + 0.55, 0.02, 0.02, 0.52, GOLD, 8);
    k.tube('shop', sx, 0.55, z + 0.55, 0.17, 0.18, 0.08, VELVET, 14);
  }
  // Over it a ring of small lamps.
  const R = Math.min(0.42, w * 0.12);
  k.add('shop', new THREE.TorusGeometry(R, 0.012, 5, 24).rotateX(Math.PI / 2).translate(m, 2.45, z + 0.1), GOLD);
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9 + r.next() * 0.01;
    k.ball('bulb', m + Math.cos(a) * R, 2.49, z + 0.1 + Math.sin(a) * R, 0.026, 0xffe0a8, 1.4, 6);
  }
  for (const a of [0.5, 2.6, 4.7]) k.rod('shop', [m + Math.cos(a) * R, 2.45, z + 0.1 + Math.sin(a) * R], [m, 3.06, z + 0.1], 0.005, GOLD, 4);
}

export function chemist(k: Kit, q: Room): void {
  const { w, back, r, box, pick, across } = tools(k, q);
  const sort = dispensaryOf(q.look);
  const WOOD = sort === 'shampoo' ? 0xe8dcd8 : sort === 'pill' ? 0x24262c : pick([0x4a2c1a, 0x6a4a2a, 0x2c4a3e]);
  const PALE = new THREE.Color(WOOD).multiplyScalar(1.35).getHex();
  // Along the back: a bank of small drawers, over it shelves of jars, of packets, of bottles, by turns.
  const bays = across(1.15, 0.06);
  const bw = (w - 0.12) / bays.length;
  bays.forEach((x, i) => {
    box(x, 0, back + 0.17, bw, 0.86, 0.32, WOOD);
    const n = Math.max(3, Math.round(bw / 0.24));
    if (sort === 'shampoo') for (const e of [-1, 1]) box(x + e * bw * 0.24, 0.08, back + 0.334, bw * 0.44, 0.72, 0.014, 0xf6efec);
    else for (let row = 0; row < 4; row++)
      for (let j = 0; j < n; j++) {
        const px = x + ((j - (n - 1) / 2) * (bw - 0.06)) / n;
        box(px, 0.08 + row * 0.19, back + 0.334, (bw - 0.06) / n - 0.025, 0.165, 0.014, PALE);
        k.fine(() => k.ball('shop', px, 0.165 + row * 0.19, back + 0.35, 0.013, 0xd6b060, 1, 5));
      }
    box(x, 0.86, back + 0.18, bw, 0.035, 0.36, 0xe9e4d6);
    box(x, 0.9, back + 0.02, bw - 0.04, 1.6, 0.03, PALE);
    for (const e of [-1, 1]) box(x + e * (bw / 2 - 0.02), 0.89, back + 0.12, 0.04, 1.66, 0.22, WOOD);
    box(x, 2.52, back + 0.14, bw + 0.02, 0.1, 0.28, WOOD, 0.02);
    k.box('bulb', x, 2.505, back + 0.2, bw - 0.12, 0.012, 0.04, 0xfff2d8);
    for (const [row, y] of [0.9, 1.3, 1.7, 2.1].entries()) {
      if (row) box(x, y - 0.025, back + 0.13, bw - 0.06, 0.025, 0.2, WOOD);
      if (sort === 'shampoo') {
        for (let px = x - bw / 2 + 0.12; px < x + bw / 2 - 0.1; px += 0.13) pump(k, px, y, back + 0.13, 0.27, SHAMPOO[(row + i) % 6]!, true);
        continue;
      }
      const kind = (i + row) % 3;
      if (kind !== 1) {
        rowOfJars(k, q.shade, x - bw / 2 + 0.05, x + bw / 2 - 0.05, y, back + 0.14, (q.look % 97) * 13 + i * 5 + row);
        continue;
      }
      for (let px = x - bw / 2 + 0.1; px < x + bw / 2 - 0.08; px += 0.17) {
        const h = 0.13 + (Math.round(px * 40) % 3) * 0.04;
        packets(k, q.shade, Math.abs(Math.round(px * 23) + row * 5 + i), px - 0.065, y, back + 0.13, 0.13, h, 0.1, 1, 0.13, 'remedy');
      }
    }
  });
  // The window: great jars of coloured water, lit, and what is on offer piled between them.
  const WATER = [0x3fae6a, 0xd84a3a, 0x3a78d8, 0xe0a030] as const;
  if (q.depth >= 1 && sort) dispensaryWindow(k, q, sort);
  else if (q.depth >= 1)
    spots(q, 1.05, 0.44).forEach((x, i) => {
      box(x, 0, -0.42, 0.86, 0.6, 0.44, 0xf2efe6, 0.01);
      box(x, 0.6, -0.42, 0.88, 0.03, 0.46, WOOD);
      carboy(k, q.shade, x, 0.63, -0.44, 1.15, WATER[(i + q.look) % 4]!);
      for (const e of [-1, 1])
        if ((i + (e > 0 ? 1 : 0)) % 2)
          for (let row = 0; row < 3; row++) packets(k, q.shade, i * 2 + 1 + (q.look % 5), x + e * 0.3 - ((3 - row) * 0.085) / 2, 0.63 + row * 0.11, -0.4, 0.078, 0.105, 0.1, 3 - row, 0.085, 'remedy');
        else rowOfJars(k, q.shade, x + e * 0.3 - 0.12, x + e * 0.3 + 0.12, 0.63, -0.36, i * 7 + e + 2);
    });
  if (q.depth < 2.4) return;
  // Where prescriptions are handed over: a counter at the end away from the door, scales on it, a till.
  const right = q.d0 + q.d1 < q.x0 + q.x1;
  const cw = Math.min(2.6, w * 0.55);
  const x = right ? q.x1 - cw / 2 - 0.12 : q.x0 + cw / 2 + 0.12;
  const z = back + 1.3;
  box(x, 0, z, cw, 0.92, 0.5, WOOD, 0.01);
  for (let i = 0; i < 4; i++) box(x + ((i - 1.5) * cw) / 4, 0.14, z + 0.254, cw / 4 - 0.1, 0.62, 0.012, PALE);
  box(x, 0.92, z, cw + 0.06, 0.04, 0.56, 0xe9e4d6, 0.01);
  till(k, q.shade, x - cw * 0.32, 0.96, z, 2);
  k.move(x - cw * 0.32, 1.1, z - 0.02, () => box(0, 0, 0, 0.26, 0.18, 0.025, 0x22262a), Math.PI, -0.3);
  const s = x + cw * 0.3;
  k.tube('shop', s, 0.96, z, 0.07, 0.05, 0.03, 0xd6b060, 12);
  k.tube('shop', s, 0.99, z, 0.01, 0.01, 0.3, 0xd6b060, 6);
  k.rod('shop', [s - 0.16, 1.27, z], [s + 0.16, 1.27, z], 0.008, 0xd6b060, 5);
  for (const e of [-1, 1]) {
    k.rod('shop', [s + e * 0.16, 1.27, z], [s + e * 0.16, 1.1, z], 0.003, 0xd6b060, 4);
    k.tube('shop', s + e * 0.16, 1.08, z, 0.03, 0.065, 0.02, 0xd6b060, 12);
  }
  k.somebody(x, 0.02, z - 0.62, 0, 0xf4f4f2, 0xf4f4f2);
  if (z + 0.65 < -0.95) k.somebody(x + 0.2, 0.02, z + 0.62, Math.PI + 0.2, pick(SHIRTS));
  // Two chairs to wait on, and somebody waiting, where the room goes on.
  if (w > 6) {
    const c = right ? q.x0 + 0.95 : q.x1 - 0.95;
    for (const e of [-0.3, 0.3]) {
      box(c + e, 0.42, back + 0.8, 0.44, 0.05, 0.42, 0x3a6a5a, 0.02);
      box(c + e, 0.5, back + 0.6, 0.44, 0.4, 0.04, 0x3a6a5a, 0.02);
      for (const a of [-0.17, 0.17]) k.rod('shop', [c + e + a, 0, back + 0.96], [c + e + a, 0.42, back + 0.96], 0.013, STEEL, 5);
    }
    k.somebody(c + (r.next() < 0.5 ? 0.3 : -0.3), 0.02, back + 0.8, 0, pick(SHIRTS), 0, true);
  }
}

/** A lit screen facing the street with a picture on it, `w` by `h`, its foot at y. */
function screen(k: Kit, x: number, y: number, z: number, w: number, h: number, kind: number): void {
  // Step 415: two in four have what the great screens have.
  if (kind % 2) return television(k, x, y, z, w, h);
  k.box('shop', x, y - 0.02, z, w + 0.04, h + 0.04, 0.03, 0x111214);
  const at = z + 0.017;
  const quad = (x0: number, y0: number, x1: number, y1: number, c: number, up: number): void =>
    k.poly('bulb', [[x + (x0 - 0.5) * w, y + y0 * h, at + up * 0.002], [x + (x1 - 0.5) * w, y + y0 * h, at + up * 0.002], [x + (x1 - 0.5) * w, y + y1 * h, at + up * 0.002], [x + (x0 - 0.5) * w, y + y1 * h, at + up * 0.002]], c);
  const disc = (px: number, py: number, R: number, c: number, up: number): void => k.add('bulb', new THREE.CircleGeometry(R * h, 18).translate(x + (px - 0.5) * w, y + py * h, at + up * 0.002), c);
  const ridge = (tops: readonly number[], c: number, up: number): void => {
    tops.slice(1).forEach((t, i) => {
      const [a, b] = [i / (tops.length - 1), (i + 1) / (tops.length - 1)];
      k.poly('bulb', [[x + (a - 0.5) * w, y, at + up * 0.002], [x + (b - 0.5) * w, y, at + up * 0.002], [x + (b - 0.5) * w, y + t * h, at + up * 0.002], [x + (a - 0.5) * w, y + tops[i]! * h, at + up * 0.002]], c);
    });
  };
  if (kind === 0) {
    // Hills at sundown.
    quad(0, 0, 1, 1, 0xd8784a, 0);
    quad(0, 0.62, 1, 1, 0x7a4a7a, 1);
    disc(0.68, 0.52, 0.13, 0xffe2a0, 2);
    ridge([0.42, 0.56, 0.4, 0.5, 0.36, 0.46], 0x6a3a5a, 3);
    ridge([0.2, 0.3, 0.26, 0.36, 0.22, 0.3], 0x2c2440, 4);
  } else {
    // How something is selling.
    quad(0, 0, 1, 1, 0x141c2c, 0);
    for (let i = 0; i < 7; i++) quad(0.1 + i * 0.12, 0.14, 0.18 + i * 0.12, 0.24 + ((i * 5) % 7) * 0.08, i % 2 ? 0x4ac0a0 : 0xe8a03a, 1);
    quad(0.08, 0.1, 0.94, 0.115, 0x8a98a8, 1);
  }
}

export function gadgetShop(k: Kit, q: Room): void {
  const { m, w, back, r, box, pick, across } = tools(k, q);
  const WOOD = pick([0xd9c4a0, 0xb08a5c, 0xe6e0d4]);
  const CASE = [0x1c1c1e, 0xdfe2e4, 0x8a3a3a, 0x3a5a7a, 0xc8b08a] as const;
  // The wall: great screens, and between them shelves of what is worn on the head, spoken to or sat in a box.
  const bays = across(1.35, 0.1);
  const bw = (w - 0.2) / bays.length;
  bays.forEach((x, i) => {
    box(x, 0, back + 0.17, bw - 0.02, 0.6, 0.32, WOOD, 0.01);
    box(x, 0.29, back + 0.334, bw - 0.06, 0.012, 0.006, 0x5a4a38);
    if ((i + q.look) % 2 === 0) {
      screen(k, x, 1.02, back + 0.06, bw - 0.16, Math.min(0.95, (bw - 0.16) * 0.6), (i >> 1) + (q.look % 4) - (((i >> 1) + (q.look % 4)) >> 2) * 4);
      // A bar to hear it by, and its boxes.
      box(x, 0.64, back + 0.2, bw - 0.4, 0.07, 0.09, 0x1c1c1e, 0.02);
      return;
    }
    box(x, 0.7, back + 0.02, bw - 0.08, 1.7, 0.03, 0xf2f0ea);
    for (const [row, y] of [0.62, 1.04, 1.46, 1.88].entries()) {
      if (row) {
        box(x, y - 0.03, back + 0.14, bw - 0.1, 0.03, 0.22, WOOD);
        k.box('bulb', x, y - 0.036, back + 0.2, bw - 0.16, 0.006, 0.02, 0xfff6e4);
      }
      const n = Math.max(2, Math.floor((bw - 0.2) / 0.27));
      for (let j = 0; j < n; j++) {
        const px = x + ((j - (n - 1) / 2) * (bw - 0.16)) / n;
        const c = CASE[(i + j + row) % 5]!;
        if (row === 1) {
          // Headphones on a stand.
          k.tube('shop', px, y, back + 0.14, 0.05, 0.05, 0.012, STEEL, 10);
          k.tube('shop', px, y + 0.012, back + 0.14, 0.008, 0.008, 0.22, STEEL, 6);
          k.add('shop', new THREE.TorusGeometry(0.075, 0.011, 5, 12, Math.PI).translate(px, y + 0.165, back + 0.14), c);
          for (const e of [-1, 1]) k.move(px + e * 0.075, y + 0.14, back + 0.14, () => k.tube('shop', 0, -0.015, 0, 0.036, 0.036, 0.03, c, 10), 0, 0, Math.PI / 2);
        } else if (row === 2) {
          // Something that listens.
          k.tube('shop', px, y, back + 0.14, 0.055, 0.045, 0.16 - (j % 2) * 0.06, c, 14);
          k.tube('bulb', px, y + 0.16 - (j % 2) * 0.06, back + 0.14, 0.03, 0.03, 0.004, 0x7ac8f0, 10);
        } else {
          const h = 0.2 + (j % 2) * 0.09;
          box(px, y, back + 0.13, 0.18, h, 0.13, c);
          box(px, y + 0.03, back + 0.1965, 0.13, h - 0.06, 0.003, c === 0xdfe2e4 ? 0x3a5a7a : 0xf0f0ee);
          box(px, y + 0.045, back + 0.199, h > 0.25 ? 0.082 : 0.06, h - 0.09, 0.003, 0x17181a);
          display(k, px, y + 0.05, back + 0.2015, h > 0.25 ? 0.072 : 0.052, h - 0.1, i + j * 2 + row);
        }
      }
    }
  });
  // Tables: slabs on stands, folding ones open, all lit and all on leads.
  const table = (x: number, z: number, tw: number, stools: boolean): void => {
    box(x, 0.84, z, tw, 0.06, 0.66, WOOD, 0.01);
    for (const e of [-1, 1]) box(x + e * (tw / 2 - 0.1), 0, z, 0.07, 0.84, 0.56, WOOD);
    const n = Math.max(2, Math.floor((tw - 0.1) / 0.34));
    for (let i = 0; i < n; i++) {
      const px = x + ((i - (n - 1) / 2) * (tw - 0.1)) / n;
      const on = i + (q.look % DISPLAYS);
      if (i % 3 === 1) {
        box(px, 0.9, z + 0.06, 0.28, 0.014, 0.2, 0xb8bcc0, 0.004);
        k.move(px, 0.914, z - 0.05, () => {
          box(0, 0, 0, 0.28, 0.19, 0.01, 0xb8bcc0);
          display(k, 0, 0.012, 0.0068, 0.262, 0.166, on);
        }, 0, -0.25);
      } else {
        k.tube('shop', px, 0.9, z + 0.04, 0.045, 0.035, 0.03, 0xe8e8e6, 10);
        k.move(px, 0.93, z + 0.04, () => {
          box(0, 0, 0, 0.09, 0.17, 0.01, 0x17181a);
          display(k, 0, 0.01, 0.0068, 0.08, 0.15, on);
        }, 0, -0.3);
      }
    }
    if (stools)
      for (const e of [-0.45, 0.45]) {
        k.tube('shop', x + e, 0, z - 0.62, 0.16, 0.15, 0.025, STEEL, 12);
        k.tube('shop', x + e, 0.025, z - 0.62, 0.02, 0.02, 0.6, STEEL, 6);
        k.tube('shop', x + e, 0.62, z - 0.62, 0.17, 0.17, 0.045, pick([0x3a5a7a, 0x8a3a3a, 0x3a3f46]), 14);
      }
  };
  if (q.depth >= 1.3)
    for (const [a, b] of [[q.x0, q.d0], [q.d1, q.x1]] as const) {
      const tw = Math.min(3, b - a - 0.24);
      if (tw >= 0.7) table((a + b) / 2, -0.62, tw, false);
    }
  if (q.depth < 2.6) return;
  const z = back + 1.35;
  const tw = Math.min(4.4, w - 1.5);
  if (tw >= 1.2 && z + 0.35 < -1.35) table(m, z, tw, true);
  const side = r.next() < 0.5 ? 1 : -1;
  k.somebody(m + side * Math.min(tw / 2 + 0.36, w / 2 - 0.3), 0.02, z, -side * Math.PI / 2, 0x2f6fd0, 0x2f6fd0);
  const free = z + 0.66;
  if (free < -1.2) {
    k.somebody(m - side * tw * 0.26, 0.02, free, Math.PI, pick(SHIRTS));
    if (w > 6) k.somebody(m + side * tw * 0.2, 0.02, free, Math.PI - 0.3, pick(SHIRTS));
  }
}

/** Step 316: telephones, their cases, and the bench where broken ones are mended. */
export function menders(k: Kit, q: Room, stock: readonly number[]): void {
  const { w, back, r, box, pick, across } = tools(k, q);
  const all = [...stock, 0xd8456a, 0x3a8ac0, 0xe8b03a, 0x5aa878, 0x1c1c1e, 0xf0eee8];
  const HUES = all.map((_, i) => all[(i + q.look) % all.length]!);
  const phone = (x: number, y: number, z: number, c: number, on: number, lean = -0.3): void =>
    k.move(x, y, z, () => {
      box(0, 0, 0, 0.082, 0.165, 0.011, c, 0.004);
      display(k, 0, 0.009, 0.0072, 0.072, 0.147, on);
    }, 0, lean);
  // The wall: racks of cases on hooks, and every third bay a board of tools.
  const bays = across(1.05, 0.06);
  const bw = (w - 0.12) / bays.length;
  bays.forEach((x, i) => {
    const mends = (i + q.look) % 3 === 0;
    box(x, 0.72, back + 0.02, bw - 0.05, 1.8, 0.03, mends ? 0xc8b08a : 0xe8e8e4);
    box(x, 0, back + 0.14, bw - 0.03, 0.72, 0.26, 0x3a3f46, 0.01);
    k.box('bulb', x, 2.54, back + 0.12, bw - 0.12, 0.02, 0.05, 0xfff4e0);
    if (mends) {
      // Drivers in a row, pliers, reels of tape, little drawers of screws.
      for (let j = 0, px = x - bw / 2 + 0.14; px < x + bw / 2 - 0.1; px += 0.085, j++) {
        k.tube('shop', px, 2.12, back + 0.07, 0.013, 0.016, 0.12, HUES[j % HUES.length]!, 8);
        k.tube('shop', px, 1.96, back + 0.07, 0.004, 0.005, 0.16, STEEL, 5);
      }
      for (let j = 0, px = x - bw / 2 + 0.2; px < x + bw / 2 - 0.12; px += 0.2, j++) {
        const c = HUES[(j + 3) % HUES.length]!;
        if (j % 2) k.add('shop', new THREE.TorusGeometry(0.055, 0.02, 6, 14).translate(px, 1.68, back + 0.075), c);
        else for (const e of [-1, 1]) {
          k.rod('shop', [px, 1.72, back + 0.07], [px + e * 0.035, 1.58, back + 0.07], 0.011, c, 5);
          k.rod('shop', [px, 1.72, back + 0.07], [px + e * 0.012, 1.79, back + 0.07], 0.009, STEEL, 5);
        }
      }
      for (let row = 0; row < 4; row++) for (let px = x - bw / 2 + 0.11; px < x + bw / 2 - 0.08; px += 0.14) box(px, 0.82 + row * 0.15, back + 0.1, 0.128, 0.138, 0.13, row % 2 ? 0x6a8a9a : 0x8aa0aa, 0.004);
      // What is in each, written on it, and what it is pulled by.
      const d = new Faces();
      for (let row = 0; row < 4; row++) for (let px = x - bw / 2 + 0.11; px < x + bw / 2 - 0.08; px += 0.14) {
        d.quad(px - 0.036, 0.9 + row * 0.15, px + 0.036, 0.928 + row * 0.15, back + 0.1665, new THREE.Color(0xf2efe2));
        d.quad(px - 0.016, 0.862 + row * 0.15, px + 0.016, 0.874 + row * 0.15, back + 0.167, new THREE.Color(0x24282a));
      }
      k.fine(() => d.put(k));
      return;
    }
    // (Step 710.)
    const o = new Faces();
    for (let row = 0; row < 7; row++) {
      const y = 0.84 + row * 0.24;
      for (let j = 0, px = x - bw / 2 + 0.11; px < x + bw / 2 - 0.08; px += 0.125, j++) {
        // Two of a kind side by side, as they are delivered.
        const n = i * 5 + row * 3 + (j >> 1) + q.look % 8;
        const c = HUES[(i * 2 + row + (j >> 1)) % HUES.length]!;
        phoneCase(o, px, y, back + 0.055, c, HUES[(i * 2 + row + (j >> 1) + 2 + (n % 3)) % HUES.length]!, n);
        if (j % 2 === 0) k.afar(() => box(px + 0.06, y, back + 0.05, 0.215, 0.17, 0.01, c));
      }
    }
    k.fine(() => o.put(k));
  });
  // In the window, steps of them, every one lit, a card with a price to each.
  if (q.depth >= 1)
    spots(q, 1.0, 0.44).forEach((x, i) => {
      phoneSteps(k, q.shade, x, HUES[(i * 2 + 1) % HUES.length]!);
      for (const [s, h] of [0.5, 0.66, 0.82].entries())
        for (let j = 0; j < 5; j++) {
          const px = x + (j - 2) * 0.165;
          phone(px, h + 0.005, -0.28 - s * 0.16, HUES[(i + s * 2 + j) % HUES.length]!, i + s * 2 + j);
          k.fine(() => box(px + 0.062, h, -0.245 - s * 0.16, 0.034, 0.045, 0.004, s === 1 ? 0xf2d23a : 0xf8f8f4));
        }
    });
  if (q.depth < 2.4) return;
  // The bench: away from the door, a lamp over a glass, one in pieces, and somebody bent on mending it.
  const right = q.d0 + q.d1 < q.x0 + q.x1;
  const cw = Math.min(3.2, w * 0.6);
  const x = right ? q.x1 - cw / 2 - 0.1 : q.x0 + cw / 2 + 0.1;
  const z = back + 1.25;
  box(x, 0, z, cw, 0.9, 0.55, 0x3a3f46, 0.01);
  for (let i = 0; i < 5; i++) box(x + (i - 2) * (cw / 5), 0.18, z + 0.279, cw / 5 - 0.06, 0.56, 0.01, HUES[(i + 1) % HUES.length]!);
  box(x, 0.9, z, cw + 0.05, 0.04, 0.6, 0xd9c4a0, 0.01);
  const b = x + cw * 0.2;
  box(b, 0.941, z, 0.62, 0.006, 0.4, 0x2f6a5a);
  for (let i = 0; i < 6; i++) k.move(b - 0.22 + (i % 3) * 0.2, 0.948, z - 0.08 + (i > 2 ? 0.17 : 0), () => box(0, 0, 0, i % 2 ? 0.08 : 0.06, 0.01, i % 2 ? 0.15 : 0.08, [0x17181a, 0x3a7a4a, 0xb8bcc0][i % 3]!), r.next() * 0.8);
  k.tube('shop', b + 0.4, 0.94, z - 0.12, 0.07, 0.06, 0.025, 0x1c1c1e, 12);
  k.rod('shop', [b + 0.4, 0.95, z - 0.12], [b + 0.47, 1.35, z - 0.12], 0.011, STEEL, 6);
  k.rod('shop', [b + 0.47, 1.35, z - 0.12], [b + 0.14, 1.52, z - 0.04], 0.011, STEEL, 6);
  k.tube('shop', b + 0.12, 1.42, z - 0.03, 0.1, 0.045, 0.1, 0xd8456a, 14);
  k.tube('bulb', b + 0.12, 1.412, z - 0.03, 0.085, 0.085, 0.008, 0xfff4d8, 14);
  till(k, q.shade, x - cw * 0.34, 0.94, z, 3);
  k.somebody(b, 0.02, z - 0.6, 0, 0x2f5a8a, 0x2f5a8a);
  if (z + 0.65 < -0.95) k.somebody(x - cw * 0.16, 0.02, z + 0.64, Math.PI - 0.1, pick(SHIRTS));
}

/** A figure on a card in strokes, `h` high, its middle at x and its foot at y. */
const STROKES: Readonly<Record<number, readonly number[]>> = { 2: [0, 2, 3, 4, 6], 3: [0, 2, 3, 5, 6], 4: [1, 2, 3, 5], 5: [0, 1, 3, 5, 6] };
function figure(k: Kit, n: number, x: number, y: number, z: number, h: number, color: number): void {
  const [w, t] = [h * 0.56, h * 0.16];
  // Top, upper left, upper right, middle, lower left, lower right, foot.
  const at = [[-w / 2, h - t, w / 2, h], [-w / 2, h / 2, t - w / 2, n === 4 ? h : h - t], [w / 2 - t, h / 2, w / 2, n === 4 ? h : h - t], [-w / 2, (h - t) / 2, w / 2, (h + t) / 2], [-w / 2, t, t - w / 2, h / 2], [w / 2 - t, n === 4 ? 0 : t, w / 2, h / 2], [-w / 2, 0, w / 2, t]] as const;
  for (const i of STROKES[n]!) {
    const [x0, y0, x1, y1] = at[i]!;
    k.poly('shop', [[x + x0, y + y0, z], [x + x1, y + y0, z], [x + x1, y + y1, z], [x + x0, y + y1, z]], color);
  }
}
/** Step 316: everything, in heaps, for next to nothing. */
export function bargains(k: Kit, q: Room): void {
  const { w, back, r, box, pick, across } = tools(k, q);
  const all = [0xd8322a, 0x2f7fd0, 0xf2c22a, 0x3fa05a, 0xe8702a, 0xd8609a, 0x7a5ac0, 0xf0eee8] as const;
  const HUES = all.map((_, i) => all[(i + (q.look % 8)) % 8]!);
  // Racks to the ceiling: tubs, boxes and bowls, no two rows of a kind.
  const bays = across(1.15, 0.05);
  const bw = (w - 0.1) / bays.length;
  bays.forEach((x, i) => {
    for (const e of [-1, 1]) box(x + e * (bw / 2 - 0.015), 0, back + 0.2, 0.03, 2.5, 0.36, 0xd8dadc);
    for (const [row, y] of [0.12, 0.62, 1.1, 1.55, 2.0].entries()) {
      box(x, y - 0.03, back + 0.2, bw - 0.03, 0.03, 0.36, 0xe8eaec);
      box(x, y - 0.055, back + 0.385, bw - 0.03, 0.05, 0.008, row % 2 ? 0xf2d23a : 0xd8322a);
      const kind = (i * 2 + row) % 4;
      const step = [0.27, 0.2, 0.3, 0.115][kind]!;
      const n = Math.max(1, Math.floor((bw - 0.08) / step));
      for (let j = 0; j < n; j++) {
        const px = x + (j - (n - 1) / 2) * step;
        const c = HUES[(i * 3 + row + (kind === 3 ? 0 : j)) % 8]!;
        if (kind === 0) pail(k, px, y, back + 0.22, 0.115, 0.13, [0, 1, 2].map((t) => (t % 2 ? c : HUES[(i + j + row) % 8]!)), 0.09, false);
        else if (kind === 1) {
          const h = 0.14 + ((j + i) % 3) * 0.06;
          packets(k, q.shade, i * 5 + row * 3 + (j >> 1), px - 0.09, y, back + 0.22, 0.18, h, 0.24, 1, 0.18, 'bargain');
        } else if (kind === 2) for (let t = 0; t < 3; t++) k.tube('shop', px, y + t * 0.04, back + 0.22, 0.06, 0.13, 0.07, HUES[(j + t + i) % 8]!, 7, true);
        else {
          bottle(k, 'shop', px, y, back + 0.28, c, 0.2);
          k.fine(() => label(k, i * 3 + row, px, y + 0.04, back + 0.3175, 0.052, 0.1));
        }
      }
    }
  });
  // What hangs: buckets and balls in nets from the ceiling, over the window.
  if (q.depth >= 1.2)
    across(0.62, 0.35).forEach((x, i) => {
      if (x > q.d0 - 0.25 && x < q.d1 + 0.25) return;
      k.rod('shop', [x, 3.08, -0.62], [x, 2.6, -0.62], 0.004, 0x8a8a8a, 4);
      if (i % 2) for (let t = 0; t < 3; t++) beachBall(k, x, 2.52 - t * 0.19, -0.62, 0.095, HUES[(i + t * 2) % 7]!, 0.4 + t * 0.5);
      else pail(k, x, 2.14, -0.62, 0.12, 0.17, [0, 1, 2].map((t) => HUES[(i + t) % 8]!), 0.13);
    });
  // In the window, bins of wire heaped with it, a card on a stick in each.
  if (q.depth >= 1.2)
    spots(q, 1.0, 0.42).forEach((x, i) => {
      box(x, 0.1, -0.5, 0.74, 0.5, 0.46, 0x5a6066);
      for (let j = 0; j < 8; j++) box(x - 0.35 + j * 0.1, 0.08, -0.262, 0.012, 0.58, 0.012, STEEL);
      for (const y of [0.1, 0.36, 0.64]) box(x, y, -0.262, 0.78, 0.014, 0.014, STEEL);
      for (let j = 0; j < 16; j++) {
        const [px, pz] = [x - 0.27 + (j % 4) * 0.18, -0.64 + (j >> 2) * 0.095];
        const y = 0.6 + (1 - Math.abs((j % 4) - 1.5) / 2.4) * 0.14 + r.next() * 0.04;
        const c = HUES[(i + j * 3) % 8]!;
        if (i % 2) {
          if (j < 11) beachBall(k, x - 0.25 + (j % 4) * 0.165 + (j >> 2 === 1 ? 0.08 : 0), 0.68 + (j >> 2 === 1 ? 0.07 : 0), -0.63 + (j >> 2) * 0.13, 0.085, c === 0xf0eee8 ? 0x2f7fd0 : c, j * 0.9);
        } else k.move(px, y - 0.02, pz, () => packets(k, q.shade, i * 3 + j * 5, -0.06, 0, 0, 0.12, 0.16, 0.08, 1, 0.12, 'bargain'), (r.next() - 0.5) * 1.4, (r.next() - 0.5) * 0.5);
      }
      k.rod('shop', [x + 0.2, 0.6, -0.5], [x + 0.2, 1.18, -0.5], 0.007, STEEL, 5);
      box(x + 0.2, 1.1, -0.49, 0.26, 0.2, 0.008, 0xf2d23a);
      // Step 563: what it was, struck out, and what it is now, which is never less.
      const [was, now] = [[2, 3], [3, 4], [5, 5]][(i + q.look) % 3] as [number, number];
      k.fine(() => {
        figure(k, was, x + 0.135, 1.185, -0.484, 0.095, 0x2a2622);
        k.poly('shop', [[x + 0.095, 1.205, -0.482], [x + 0.175, 1.25, -0.482], [x + 0.175, 1.26, -0.482], [x + 0.095, 1.215, -0.482]], 0xd8322a);
        figure(k, now, x + 0.245, 1.125, -0.484, 0.15, 0xd8322a);
      });
    });
  if (q.depth < 2.4) return;
  // The till, away from the door, brooms in a tub beside it.
  const right = q.d0 + q.d1 < q.x0 + q.x1;
  const s = right ? 1 : -1;
  const x = (right ? q.x1 : q.x0) - s * 1.0;
  const z = back + 1.45;
  bargainCounter(k, q.shade, x, z, 1.5, 0x2f7fd0, q.look % 11);
  till(k, q.shade, x + s * 0.3, 0.94, z, 4);
  for (let i = 0; i < 4; i++) k.tube('shop', x - s * (0.1 + i * 0.13), 0.94, z + 0.08, 0.05, 0.05, 0.15, HUES[i * 2]!, 10);
  k.somebody(x, 0.02, z - 0.62, 0, 0xd8322a, 0xd8322a);
  if (z + 0.65 < -0.95) k.somebody(x - s * 0.25, 0.02, z + 0.64, Math.PI + 0.1, pick(SHIRTS));
  const t = x - s * 1.15;
  if (t > q.x0 + 0.3 && t < q.x1 - 0.3) {
    pail(k, t, 0, z, 0.18, 0.4, [0x3fa05a], 0);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const [ex, ez] = [t + Math.cos(a) * 0.17, z + Math.sin(a) * 0.17];
      k.rod('shop', [t + Math.cos(a) * 0.07, 0.1, z + Math.sin(a) * 0.07], [ex, 1.45, ez], 0.011, HUES[(i * 2 + 1) % 8]!, 5);
      box(ex, 1.45, ez, 0.2, 0.09, 0.05, HUES[(i + 2) % 8]!, 0.01);
    }
  }
}
