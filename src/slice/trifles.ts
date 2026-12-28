import * as THREE from 'three';
import type { Emblem } from './emblems';
import { crown, disc, flat, phone, plate, ring, tubes, type XY } from './keepsakes';
import type { Kit } from './kit';
import { blob, line, lit } from './taverns';

/** GFX-MAP, step 460: hung signs for the smallest trades: fried fish, skewers, bicycles, sweets and mended telephones, each what its shop is called after (`emblems.ts`). */
const GILT = 0xd8ae4c;
const DARK = 0x1c1c20;
const STEEL = 0xb8bcc2;
const CREAM = 0xfaf4e4;

function batter(k: Kit): void {
  // A fish in batter, with something to say, and it has thought about it.
  for (const s of [-0.3, 0.22]) line(k, s, -0.02);
  const FRIED = 0xd8963a;
  plate(k, [[-0.4, -0.18], [-0.28, -0.06], [-0.06, 0.0], [0.16, -0.05], [0.3, -0.16], [0.46, -0.04], [0.42, -0.2], [0.47, -0.38], [0.3, -0.26], [0.14, -0.36], [-0.08, -0.4], [-0.3, -0.32]], 0.09, FRIED);
  for (let i = 0; i < 9; i++) blob(k, -0.28 + i * 0.062, -0.2 + ((i * 37) % 11) * 0.018 - 0.09, 0.045, 0.045, 0.035, 0.02, i % 2 ? 0xe8ac50 : 0xc07c28);
  disc(k, -0.29, -0.15, 0.068, 0.034, 0.034, CREAM, 'shop', 10);
  disc(k, -0.295, -0.15, 0.071, 0.016, 0.016, DARK, 'shop', 8);
  k.rod('shop', [-0.385, -0.24, 0.05], [-0.31, -0.245, 0.05], 0.008, 0x6a3a14, 4);
  // What it says.
  plate(k, [[-0.42, 0.14], [-0.36, 0.14], [-0.38, 0.02], [-0.26, 0.14], [0.08, 0.14], [0.12, 0.18], [0.12, 0.38], [0.08, 0.42], [-0.42, 0.42], [-0.46, 0.38], [-0.46, 0.18]], 0.03, CREAM);
  for (let i = 0; i < 3; i++) disc(k, -0.3 + i * 0.13, 0.28, 0.018, 0.034, 0.034, 0xb03024, 'bulb', 12);
}
function mangal(k: Kit): void {
  // Two skewers, crossed like swords over a shield.
  line(k, 0, 0.34);
  for (const s of [-1, 1]) k.move(0, 0, s * 0.05, () => {
    k.rod('shop', [0, -0.5, 0], [0, 0.44, 0], 0.011, STEEL, 5);
    ring(k, 0, 0.48, 0, 0.045, 0.011, GILT, 'shop', 10);
    for (let i = 0; i < 6; i++) blob(k, 0, -0.32 + i * 0.115, 0, i % 2 ? 0.07 : 0.085, 0.05, 0.06, [0x8a4a22, 0xc83a24, 0x7a3c1a, 0x4a7a34, 0x8a4a22, 0xe0b040][i]!);
  }, 0, 0, s * 0.72);
  crown(k, 0, 0.3, 0, 0.8);
}
/** A wheel with its tyre, `n` spokes. */
function wheel(k: Kit, x: number, y: number, z: number, r: number, n: number, rim: number): void {
  ring(k, x, y, z, r, 0.017, DARK, 'shop', k.lean ? 20 : 30);
  ring(k, x, y, z, r - 0.027, 0.01, rim, 'shop', k.lean ? 20 : 30);
  for (let i = 0; i < n; i++) k.rod('shop', [x, y, z], [x + Math.cos((i * Math.PI * 2) / n) * (r - 0.03), y + Math.sin((i * Math.PI * 2) / n) * (r - 0.03), z], 0.004, STEEL, 3);
  blob(k, x, y, z, 0.03, 0.03, 0.035, rim);
}
function twoWheels(k: Kit): void {
  // Two wheels, and what was between them has gone.
  for (const s of [-1, 1]) {
    line(k, s * 0.35, 0.22);
    wheel(k, s * 0.35, -0.08, 0, 0.29, 14, GILT);
  }
  crown(k, 0, -0.16, 0, 0.9);
}
function noReceipt(k: Kit): void {
  // A shackle lock, open, though not with a key.
  for (const s of [-0.16, 0.16]) line(k, s, 0.28);
  k.add('shop', new THREE.TorusGeometry(0.17, 0.034, 7, 14, Math.PI).translate(0, 0.14, 0), 0x8f98a4, lit);
  k.rod('shop', [-0.17, -0.3, 0], [-0.17, 0.14, 0], 0.034, 0x8f98a4, 8);
  k.rod('shop', [0.17, 0.0, 0], [0.17, 0.14, 0], 0.034, 0x8f98a4, 8);
  k.rod('shop', [0.17, -0.3, 0], [0.17, -0.12, 0], 0.034, 0x8f98a4, 8);
  // Both ends of it bright where it was cut.
  for (const y of [-0.115, -0.005]) k.tube('shop', 0.17, y, 0, 0.034, 0.034, 0.006, 0xf0f2f4, 8);
  k.box('shop', 0, -0.44, 0, 0.5, 0.14, 0.1, 0xe0b020, 0.03);
  disc(k, 0, -0.37, 0.053, 0.026, 0.026, DARK, 'shop', 10);
}
function splinters(k: Kit): void {
  // A stick of rock, in two, with the crown all the way through.
  const S = 0.1;
  for (const [x, y, tilt, top] of [[-0.19, 0.0, 0.32, true], [0.2, -0.1, -0.5, false]] as const) {
    line(k, x, y + 0.2);
    k.move(x, y, 0, () => {
      k.tube('shop', 0, -0.26, 0, S, S, 0.52, 0xf0a0b8, k.lean ? 10 : 16);
      for (let i = 0; i < 5; i++) k.tube('shop', 0, -0.22 + i * 0.1, 0, S + 0.003, S + 0.003, 0.03, i % 2 ? 0xfaf0f2 : 0xd83060, k.lean ? 10 : 16);
      k.move(0, top ? -0.265 : 0.265, 0, () => {
        for (let i = 0; i < 5; i++) k.add('shop', new THREE.ConeGeometry(0.032, 0.09 + (i % 3) * 0.03, 4).rotateX(top ? Math.PI : 0).translate(Math.cos(i * 1.26) * 0.055, (top ? -1 : 1) * 0.04, Math.sin(i * 1.26) * 0.055), i % 2 ? 0xfaf0f2 : 0xe86a90, lit);
      });
    }, 0, 0, tilt);
  }
  for (const [x, y, s] of [[-0.02, -0.2, 0.05], [0.05, 0.02, 0.035], [-0.01, -0.38, 0.03]] as const) plate(k, [[x, y + s], [x + s, y - s * 0.4], [x - s * 0.7, y - s]], 0.02, 0xe86a90);
}
function allegedly(k: Kit): void {
  // A sweet, in inverted commas.
  for (const s of [-0.14, 0.14]) line(k, s, 0.02);
  blob(k, 0, -0.1, 0, 0.2, 0.15, 0.12, 0xd83a5a);
  for (let i = 0; i < 4; i++) k.add('shop', new THREE.TorusGeometry(0.13, 0.012, 4, 12).scale(1, 1.02, 0.85).rotateY(Math.PI / 2).translate(-0.12 + i * 0.08, -0.1, 0), 0xfaf0f2);
  for (const s of [-1, 1]) {
    k.poly('shop', [[s * 0.18, -0.1, 0], [s * 0.36, 0.02, 0.03], [s * 0.32, -0.1, -0.02], [s * 0.36, -0.22, 0.03]], 0xf0708a);
    for (const e of [0, 1]) {
      const x = s * 0.36 + (e - 0.5) * 0.14;
      disc(k, x, 0.26, 0.02, 0.042, 0.042, 0xffe08a, 'bulb', 12);
      tubes(k, flat([[x + s * -0.03, 0.27], [x + s * -0.034, 0.33], [x + s * -0.005, 0.38]], 0.02), 0.012, 0xffe08a);
    }
  }
}
function noPrices(k: Kit): void {
  // A price ticket with none on it, and its string.
  tubes(k, flat([[0, 0.62], [0.06, 0.44], [-0.04, 0.38], [0, 0.29]]), 0.008, 0xe8dcc0, 'shop');
  const card: XY[] = [[-0.12, 0.36], [0.12, 0.36], [0.27, 0.2], [0.27, -0.48], [-0.27, -0.48], [-0.27, 0.2]];
  plate(k, card, 0.03, 0xf6e6b0);
  ring(k, 0, 0.27, 0.02, 0.035, 0.012, GILT, 'shop', 12);
  // A pound, a point, and two noughts' worth of nothing.
  tubes(k, flat([[-0.05, 0.04], [-0.09, 0.09], [-0.15, 0.07], [-0.16, 0.0], [-0.16, -0.18], [-0.19, -0.22], [-0.05, -0.22]], 0.022), 0.015, 0xb03024, 'shop');
  k.rod('shop', [-0.2, -0.07, 0.022], [-0.09, -0.07, 0.022], 0.013, 0xb03024, 4);
  for (let i = 0; i < 3; i++) k.box('shop', 0.02 + i * 0.085, -0.225, 0.02, 0.055, 0.016, 0.01, 0xb03024);
}
function mostlyVapes(k: Kit): void {
  // One lollipop, smoking.
  line(k, 0, 0.36);
  k.rod('shop', [0, -0.52, 0], [0, -0.1, 0], 0.016, CREAM, 6);
  k.tube('shop', 0, -0.36, 0, 0.034, 0.034, 0.12, 0x2a2e36, 8);
  k.box('bulb', 0, -0.32, 0.036, 0.018, 0.018, 0.004, 0x60f0a0);
  k.add('shop', new THREE.CylinderGeometry(0.2, 0.2, 0.06, k.lean ? 18 : 26).rotateX(Math.PI / 2).toNonIndexed().translate(0, 0.02, 0), 0xf07aa0, lit);
  tubes(k, Array.from({ length: 19 }, (_, i) => [Math.cos(i * 0.72) * (0.02 + i * 0.009), 0.02 + Math.sin(i * 0.72) * (0.02 + i * 0.009), 0.034]), 0.013, CREAM, 'shop');
  for (const [x, y, r] of [[0.17, 0.24, 0.07], [0.27, 0.32, 0.09], [0.38, 0.29, 0.07], [0.32, 0.41, 0.06], [0.2, 0.36, 0.05]] as const) blob(k, x, y, 0, r, r * 0.8, r * 0.7, 0xdfe6ea);
}
function cracked(k: Kit): void {
  // The patient.
  for (const s of [-0.15, 0.15]) line(k, s, 0.38);
  phone(k, 0, 0, 0, 0.5, 0.92, DARK, 0x3a6a8a);
  const Z = 0.03;
  const [hx, hy] = [0.08, 0.14];
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + 0.2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const far = Math.min((c > 0 ? 0.22 - hx : 0.22 + hx) / Math.max(0.01, Math.abs(c)), (s > 0 ? 0.42 - hy : 0.42 + hy) / Math.max(0.01, Math.abs(s)));
    tubes(k, flat([[hx, hy], [hx + c * far * 0.5 - s * 0.02, hy + s * far * 0.5 + c * 0.02], [hx + c * far, hy + s * far]], Z), 0.005, 0xf4f8fa);
  }
  for (const r of [0.06, 0.12]) tubes(k, flat(Array.from({ length: 9 }, (_, i) => [hx + Math.cos(i * 0.785 + 0.2) * r, hy + Math.sin(i * 0.785 + 0.2) * r] as const), Z), 0.004, 0xf4f8fa);
  // It has had a plaster.
  k.move(-0.06, -0.24, Z + 0.004, () => {
    k.box('shop', 0, -0.045, 0, 0.27, 0.09, 0.008, 0xe8b88a, 0.02);
    k.box('shop', 0, -0.04, 0.005, 0.09, 0.08, 0.006, 0xf4d4b0);
  }, 0, 0, 0.5);
}

export const TRIFLES: Readonly<Record<string, Emblem>> = {
  'BATTER & BANTER': { half: 0.5, hang: batter },
  'MANGAL & MATE': { half: 0.46, hang: mangal },
  'TWO WHEELS GOOD': { half: 0.66, hang: twoWheels },
  'NO RECEIPT CYCLES': { half: 0.3, hang: noReceipt },
  'SUGAR SPLINTERS': { half: 0.4, hang: splinters },
  'SWEETS, ALLEGEDLY': { half: 0.48, hang: allegedly },
  'NO PRICES SHOWN': { half: 0.3, hang: noPrices },
  'MOSTLY VAPES': { half: 0.46, hang: mostlyVapes },
  'CRACKED GLASS & CO.': { half: 0.28, hang: cracked },
};
