import * as THREE from 'three';
import type { Emblem } from './emblems';
import { crown, disc, flat, phone, plate, ring, tubes, type XY } from './keepsakes';
import type { Kit } from './kit';
import { blob, line, lit } from './taverns';

/** GFX-MAP, step 447: the kinds `emblems.ts` had nothing for: grocers, banks, bargains, plain clothes, food halls, guitars, steamed buns and the gallery that keeps to frames. */
const GILT = 0xd8ae4c;
const DARK = 0x1c1c20;
const both = (l: readonly XY[]): XY[] => [...l, ...[...l].reverse().filter(([x]) => x !== 0).map(([x, y]) => [-x, y] as const)];
const round = (r: number, n: number, a0 = 0, a1 = Math.PI * 2, sx = 1): XY[] => Array.from({ length: n }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / (n - (a1 - a0 > 6.2 ? 0 : 1));
  return [Math.cos(a) * r * sx, Math.sin(a) * r] as const;
});

// --- The grocer's.
function ox(k: Kit): void {
  // An ox with a ring in its nose, cut out of board, and by the look of it asked the price of milk.
  for (const s of [-0.2, 0.2]) line(k, s, 0.12);
  plate(k, both([[0, 0.24], [0.15, 0.22], [0.2, 0.06], [0.15, -0.2], [0.12, -0.36], [0, -0.4]]), 0.05, 0x8a4a26);
  plate(k, both([[0, -0.16], [0.13, -0.2], [0.17, -0.31], [0.11, -0.43], [0, -0.45]]), 0.05, 0xe6c8a8, 0.045);
  for (const s of [-1, 1]) {
    plate(k, [[s * 0.14, 0.22], [s * 0.3, 0.2], [s * 0.42, 0.28], [s * 0.47, 0.46], [s * 0.38, 0.35], [s * 0.28, 0.3], [s * 0.12, 0.27]].map(([x, y]) => [x!, y!] as const), 0.05, 0xf0e4c4);
    plate(k, [[s * 0.18, 0.13], [s * 0.36, 0.13], [s * 0.4, 0.02], [s * 0.26, 0.0]].map(([x, y]) => [x!, y!] as const), 0.03, 0x6a3418);
    disc(k, s * 0.1, 0.03, 0.027, 0.03, 0.024, 0xfdf6e6, 'shop', 8);
    disc(k, s * 0.1, 0.026, 0.029, 0.015, 0.019, DARK, 'shop', 6);
    disc(k, s * 0.06, -0.29, 0.072, 0.018, 0.024, 0x4a2416, 'shop', 6);
  }
  k.add('shop', new THREE.TorusGeometry(0.06, 0.012, 4, 10).translate(0, -0.35, 0.085), GILT);
}

// --- Banks.
function fairly(k: Kit): void {
  // The rosette for coming first, near enough.
  line(k, 0, 0.3);
  k.move(0, 0.05, 0, () => {
    for (const s of [-1, 1]) k.poly('shop', [[s * 0.02, -0.1, -0.01], [s * 0.17, -0.14, -0.01], [s * 0.22, -0.56, -0.01], [s * 0.15, -0.49, -0.01], [s * 0.07, -0.55, -0.01]], s < 0 ? 0x1f4a8a : 0x2a5aa4);
    for (let i = 0; i < 18; i++) {
      const [a, b] = [(i / 18) * Math.PI * 2, ((i + 1) / 18) * Math.PI * 2];
      k.poly('shop', [[Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.03], [Math.cos(a) * 0.29, Math.sin(a) * 0.29, i % 2 ? 0.0 : 0.03], [Math.cos(b) * 0.29, Math.sin(b) * 0.29, i % 2 ? 0.03 : 0.0], [Math.cos(b) * 0.15, Math.sin(b) * 0.15, 0.03]], i % 2 ? 0x1f4a8a : 0x3a6ab8);
    }
    disc(k, 0, 0, 0.04, 0.17, 0.17, GILT);
    disc(k, 0, 0, 0.044, 0.145, 0.145, 0xfaf4e4);
    k.box('shop', 0.015, -0.09, 0.047, 0.035, 0.18, 0.004, 0x1f3a6a);
    k.poly('shop', [[-0.045, 0.04, 0.049], [0, 0.04, 0.049], [0.032, 0.09, 0.049], [0, 0.09, 0.049]], 0x1f3a6a);
  }, 0, 0, 0.2);
}
function onlyApp(k: Kit): void {
  // All that is left of the branch: its front, as something to press.
  for (const s of [-0.18, 0.18]) line(k, s, 0.38);
  phone(k, 0, 0, 0, 0.56, 0.96, DARK, 0x1d4a7c);
  k.move(0, 0.04, 0.03, () => {
    k.box('bulb', 0, -0.2, 0, 0.36, 0.05, 0.008, 0xfaf4e4);
    k.box('bulb', 0, 0.07, 0, 0.36, 0.035, 0.008, 0xfaf4e4);
    for (let i = 0; i < 4; i++) k.box('bulb', -0.135 + i * 0.09, -0.15, 0, 0.045, 0.22, 0.008, 0xfaf4e4);
    k.poly('bulb', [[-0.2, 0.115, 0.004], [0.2, 0.115, 0.004], [0, 0.23, 0.004]], 0xfaf4e4);
  });
  disc(k, 0.19, 0.34, 0.032, 0.055, 0.055, 0xe0402a, 'bulb', 12);
}
function ours(k: Kit): void {
  // A coin on a chain, and the padlock is not yours.
  for (const s of [-0.34, 0.34]) line(k, s, 0.02);
  k.tube('shop', -0.34, -0.02, 0, 0.03, 0.03, 0.04, DARK, 6);
  k.add('shop', new THREE.CylinderGeometry(0.29, 0.29, 0.05, k.lean ? 20 : 30).rotateX(Math.PI / 2).toNonIndexed().translate(0, 0.02, 0), GILT, lit);
  ring(k, 0, 0.02, 0.027, 0.25, 0.012, 0xf0d488);
  crown(k, 0, -0.06, 0.04, 1.3, 0xb8862c);
  for (let i = 0; i < 13; i++) {
    const x = -0.36 + i * 0.06;
    k.add('shop', new THREE.TorusGeometry(0.034, 0.009, 4, 8).scale(1.25, 0.8, 1).rotateX(i % 2 ? 1.3 : 0.1).translate(x, 0.02 - 0.24 * (1 - (x / 0.36) ** 2), 0.07), 0x9aa0a8);
  }
  k.box('shop', 0, -0.47, 0.08, 0.2, 0.17, 0.07, 0xb8902e, 0.015);
  k.add('shop', new THREE.TorusGeometry(0.06, 0.016, 5, 10, Math.PI).translate(0, -0.3, 0.08), 0xc8ccd2);
  disc(k, 0, -0.375, 0.117, 0.018, 0.018, DARK, 'shop', 8);
}

// --- Bargains.
const FOLD = [0xc03a30, 0x2f6a9a, 0xe0b83a, 0x3a8a5a, 0xd87aa0, 0xe8e2d4, 0x5a4a8a, 0xd8702a];
function pile(k: Kit): void {
  // Folded once, by somebody who has since left.
  for (const s of [-0.42, 0.42]) line(k, s, -0.44);
  k.box('shop', 0, -0.5, 0, 0.98, 0.04, 0.44, 0x7a4a1c);
  for (let i = 0; i < 9; i++) k.move(Math.sin(i * 1.7) * 0.035 * (1 + i * 0.12), -0.46 + i * 0.092, 0, () => k.box('shop', 0, 0, 0, 0.6 - i * 0.022, 0.085, 0.36, FOLD[i % 8]!, 0.03), Math.sin(i * 2.3) * 0.16, 0, Math.sin(i * 1.3) * 0.03);
}
function heap(k: Kit): void {
  // The same, after the first customer.
  for (const s of [-0.5, 0.5]) line(k, s, -0.4);
  k.box('shop', 0, -0.48, 0, 1.16, 0.05, 0.44, 0x7a4a1c);
  for (let i = 0; i < 13; i++) {
    const row = i < 6 ? 0 : i < 10 ? 1 : 2;
    const at = row === 0 ? i - 2.5 : row === 1 ? i - 7.5 : i - 11;
    k.move(at * 0.165, -0.4 + row * 0.16, (i % 2) * 0.1 - 0.05, () => blob(k, 0, 0, 0, 0.14, 0.075, 0.16, FOLD[(i * 3) % 8]!), i, 0, Math.sin(i * 2.1) * 0.6);
  }
  k.poly('shop', [[0.4, -0.36, 0.23], [0.56, -0.36, 0.23], [0.6, -0.53, 0.24], [0.44, -0.55, 0.24]], 0xe8e2d4);
}
const shirt = (s: number): XY[] => both([[0, 0.17], [0.07, 0.2], [0.17, 0.17], [0.29, 0.03], [0.21, -0.04], [0.15, 0.02], [0.15, -0.26], [0, -0.26]]).map(([x, y]) => [x * s, y * s] as const);
function wash(k: Kit): void {
  // Before, and after.
  for (const s of [-0.7, 0.7]) line(k, s, 0.3);
  k.rod('shop', [-0.7, 0.3, 0], [0.7, 0.3, 0], 0.008, 0xf0ece0, 4);
  for (const [x, s, c] of [[-0.3, 1.45, 0xd83a34], [0.42, 0.55, 0xe8b0ac]] as const) k.move(x, 0.3 - 0.19 * s, 0.01, () => {
    plate(k, shirt(s), 0.025, c);
    for (const e of [-1, 1]) k.box('shop', e * 0.12 * s, 0.15 * s, 0.01, 0.022, 0.08, 0.03, 0xd8b078);
  });
}

// --- Plain clothes.
function plain(k: Kit): void {
  // A square of cloth on a good hanger. That is all of it.
  tubes(k, flat([[0, 0.34], [0.03, 0.4], [0, 0.45], [-0.03, 0.42]]), 0.008, 0xb8bcc2, 'shop');
  line(k, 0, 0.45);
  tubes(k, flat([[-0.4, 0.22], [0, 0.34], [0.4, 0.22], [-0.4, 0.22]]), 0.014, 0xc8a06a, 'shop');
  k.box('shop', 0, -0.44, 0, 0.68, 0.67, 0.02, 0xf4f1ea);
}
function oatmeal(k: Kit): void {
  // The colour of everything in the shop, and a spoon.
  for (const s of [-0.34, 0.34]) line(k, s, -0.02);
  k.tube('shop', 0, -0.34, 0, 0.18, 0.4, 0.34, 0xb8c0b8, k.lean ? 14 : 22);
  k.tube('shop', 0, -0.4, 0, 0.16, 0.18, 0.06, 0x9aa49c, 14);
  blob(k, 0, -0.01, 0, 0.36, 0.08, 0.36, 0xe0cfa8);
  for (let i = 0; i < 9; i++) blob(k, Math.sin(i * 2.4) * 0.05 * (1 + i * 0.6), 0.05 - i * 0.003, 0.1 + Math.cos(i * 2.4) * 0.03 * i, 0.05, 0.02, 0.035, i % 2 ? 0xc8b080 : 0xf0e2c0);
  k.rod('shop', [0.1, 0.02, 0], [0.38, 0.46, -0.05], 0.018, 0xc8ccd2, 6);
}

// --- Food halls.
function hamper(k: Kit): void {
  // Two people went for a picnic and only the ribbon was opened.
  for (const s of [-0.36, 0.36]) line(k, s, -0.02);
  k.box('shop', 0, -0.44, 0, 0.88, 0.4, 0.42, 0xb8864a);
  for (let r = 0; r < 4; r++) for (let i = r % 2; i < 9; i += 2) {
    const [x, y] = [-0.385 + i * 0.096, -0.42 + r * 0.092];
    k.poly('shop', [[x - 0.041, y, 0.213], [x + 0.041, y, 0.213], [x + 0.041, y + 0.075, 0.213], [x - 0.041, y + 0.075, 0.213]], 0xd6ac70);
  }
  k.box('shop', 0, -0.04, 0, 0.92, 0.06, 0.46, 0xc8965a);
  k.box('shop', 0, -0.44, 0.225, 0.09, 0.46, 0.012, 0x7a1c2c);
  for (const s of [-1, 1]) {
    k.add('shop', new THREE.TorusGeometry(0.09, 0.028, 3, 8).scale(1.35, 0.8, 1).rotateZ(s * 0.35).translate(s * 0.13, 0.09, 0.12), 0x9a2438, lit);
    k.poly('shop', [[s * 0.01, 0.05, 0.2], [s * 0.08, 0.05, 0.2], [s * 0.19, -0.13, 0.236], [s * 0.1, -0.15, 0.236]], 0x9a2438);
  }
  k.box('shop', 0, 0.03, 0.13, 0.09, 0.08, 0.1, 0x7a1c2c);
}
function sensible(k: Kit): void {
  // A brown brogue: flat, dry, and already the right size.
  for (const s of [-0.34, 0.24]) line(k, s, 0.05);
  plate(k, [[-0.5, -0.24], [0.5, -0.24], [0.52, -0.12], [0.42, -0.02], [0.2, 0.04], [0.0, 0.2], [-0.06, 0.26], [-0.42, 0.26], [-0.46, 0.05]], 0.24, 0x7a4a26);
  plate(k, [[-0.52, -0.32], [-0.2, -0.32], [-0.18, -0.27], [0.1, -0.27], [0.14, -0.32], [0.54, -0.32], [0.54, -0.23], [-0.52, -0.23]], 0.28, 0x2a1a10);
  plate(k, [[0.24, -0.22], [0.5, -0.22], [0.51, -0.12], [0.42, -0.03], [0.28, 0.0], [0.33, -0.1]], 0.26, 0x5a3418);
  for (let i = 0; i < 4; i++) {
    const [x, y] = [0.17 - i * 0.06, 0.05 + i * 0.05];
    k.rod('shop', [x, y, 0.125], [x - 0.07, y - 0.05, 0.13], 0.011, 0xf0e4cc, 4);
  }
  for (let i = 0; i < 5; i++) disc(k, 0.35 + (i % 3) * 0.045, -0.09 - (i >> 1) * 0.04, 0.133, 0.01, 0.01, 0xd8a868, 'shop', 6);
}

// --- Guitars.
function strings(k: Kit): void {
  // Six, less one.
  for (const s of [-0.22, 0.22]) line(k, s, 0.42);
  k.box('shop', 0, 0.38, 0, 0.56, 0.06, 0.05, 0xf0e8d4, 0.01);
  k.box('shop', 0, -0.52, 0, 0.56, 0.07, 0.07, 0x3a2014, 0.01);
  for (let i = 0; i < 6; i++) {
    const x = -0.2 + i * 0.08;
    k.ball('shop', x, 0.46, 0, 0.022, GILT, 1, 6);
    if (i !== 4) k.rod('bulb', [x, -0.46, 0], [x, 0.38, 0], 0.013 - i * 0.0015, 0xffd890, 4);
    else {
      tubes(k, flat([[x, -0.46], [x + 0.01, -0.3], [x + 0.07, -0.18], [x + 0.17, -0.16], [x + 0.21, -0.24], [x + 0.15, -0.29], [x + 0.11, -0.23]]), 0.008, 0xff8a5a);
      tubes(k, flat([[x, 0.38], [x, 0.22], [x + 0.05, 0.12], [x + 0.13, 0.13]]), 0.008, 0xff8a5a);
    }
  }
}
function fury(k: Kit): void {
  // A guitar that has been spoken to.
  for (const s of [-0.12, 0.3]) line(k, s, 0.2);
  for (const [x, h, c, z] of [[-0.42, 0.36, 0xff7a1a, -0.05], [-0.28, 0.56, 0xffb02a, -0.06], [-0.1, 0.44, 0xff7a1a, -0.05], [0.06, 0.6, 0xffb02a, -0.06], [0.2, 0.36, 0xff7a1a, -0.05]] as const)
    k.poly('bulb', [[x - 0.09, -0.28, z], [x + 0.09, -0.28, z], [x + 0.1, -0.28 + h * 0.4, z], [x + 0.03, -0.28 + h * 0.62, z], [x + 0.05, -0.28 + h, z], [x - 0.06, -0.28 + h * 0.66, z], [x - 0.11, -0.28 + h * 0.36, z]], c);
  k.move(-0.02, -0.08, 0, () => {
    plate(k, [[-0.42, 0], [-0.4, 0.13], [-0.28, 0.17], [-0.18, 0.11], [-0.04, 0.2], [0.0, 0.12], [-0.06, 0.05], [-0.06, -0.05], [0.0, -0.12], [-0.08, -0.17], [-0.18, -0.11], [-0.3, -0.18], [-0.41, -0.13]], 0.05, 0xb01c24);
    k.box('shop', 0.18, -0.025, 0.02, 0.5, 0.05, 0.04, 0x5a341c);
    plate(k, [[0.42, -0.035], [0.6, -0.02], [0.62, 0.06], [0.42, 0.035]], 0.035, 0x1c1410);
    for (const x of [-0.24, -0.13]) k.box('shop', x, -0.05, 0.028, 0.035, 0.1, 0.012, 0xe8e2d4);
    for (const y of [-0.012, 0.0, 0.012]) k.rod('shop', [-0.33, y, 0.045], [0.55, y, 0.045], 0.002, 0xe4eaf0, 3);
  }, 0, 0, 0.5);
}
function valve(k: Kit): void {
  // An amplifier. It goes up to the ceiling.
  for (const s of [-0.34, 0.34]) line(k, s, 0.28);
  k.box('shop', 0, -0.5, 0, 0.84, 0.78, 0.26, 0x1c1c20, 0.03);
  k.box('shop', 0, -0.46, 0.132, 0.76, 0.52, 0.006, 0x8a7a5a);
  for (let i = 0; i < 9; i++) k.box('shop', -0.34 + i * 0.085, -0.46, 0.137, 0.012, 0.52, 0.004, 0x6a5a40);
  k.box('shop', 0, 0.1, 0.132, 0.76, 0.12, 0.006, GILT);
  for (let i = 0; i < 6; i++) k.add('shop', new THREE.CylinderGeometry(0.03, 0.034, 0.035, 10).rotateX(Math.PI / 2).toNonIndexed().translate(-0.3 + i * 0.1, 0.16, 0.15), DARK, lit);
  k.ball('bulb', 0.31, 0.16, 0.14, 0.022, 0xff3a2a, 1, 6);
  k.poly('bulb', [[0.06, 0.0, 0.142], [-0.16, -0.24, 0.142], [-0.02, -0.24, 0.142], [-0.08, -0.42, 0.142], [0.16, -0.15, 0.142], [0.02, -0.15, 0.142]], 0xffe04a);
}

// --- Steamed buns.
function flourMoon(k: Kit): void {
  // The moon is a bun with a bite out of it, and the steam says it is fresh.
  line(k, 0, 0.3);
  k.move(0, -0.08, 0, () => {
    const out = round(0.38, 20, 0.7, Math.PI * 2 - 0.35);
    plate(k, [...out, [0.24, -0.02], [0.17, 0.09]], 0.1, 0xf6e8cc);
    plate(k, round(0.22, 14, 0.7, Math.PI * 2 - 0.5).concat([[0.1, 0]]), 0.11, 0xfdf6e6);
    for (const [x, y] of [[0.24, -0.03], [0.26, 0.05], [0.2, 0.11]] as const) blob(k, x, y, 0, 0.045, 0.045, 0.04, 0x9a4a24);
    disc(k, -0.12, 0.05, 0.057, 0.02, 0.026, DARK, 'shop', 8);
    tubes(k, [[-0.2, -0.1, 0.06], [-0.13, -0.14, 0.06], [-0.04, -0.12, 0.06]], 0.009, DARK, 'shop');
  });
  for (const x of [-0.22, 0.0, 0.2]) tubes(k, flat([[x, 0.32], [x + 0.04, 0.38], [x - 0.02, 0.45], [x + 0.03, 0.52]], 0.03), 0.009, 0xffe8b0);
}
function seventh(k: Kit): void {
  // Six in the basket. The seventh is the one with the crown.
  for (const s of [-0.48, 0.48]) line(k, s, -0.24);
  k.tube('shop', 0, -0.48, 0, 0.52, 0.52, 0.2, 0xc89a58, k.lean ? 18 : 26);
  for (const y of [-0.47, -0.31]) k.tube('shop', 0, y, 0, 0.535, 0.535, 0.03, 0x9a6a34, k.lean ? 18 : 26);
  for (let i = 0; i < 6; i++) blob(k, Math.cos(i * 1.047) * 0.33, -0.22, Math.sin(i * 1.047) * 0.33, 0.16, 0.12, 0.16, 0xf8efdc);
  blob(k, 0, -0.02, 0, 0.2, 0.16, 0.2, 0xfff8ea);
  crown(k, 0, 0.12, 0, 1.4);
}

// --- The gallery that keeps to frames.
function mind(k: Kit): void {
  // A frame, and what it is a frame of.
  for (const s of [-0.3, 0.3]) line(k, s, 0.4);
  for (const s of [-1, 1]) {
    k.box('shop', s * 0.4, -0.5, 0, 0.09, 0.96, 0.07, s < 0 ? 0xc49a3c : GILT, 0.015);
    k.box('shop', 0, s < 0 ? -0.5 : 0.37, 0, 0.89, 0.09, 0.07, GILT, 0.015);
  }
  const head: XY[] = [[-0.2, -0.41], [0.1, -0.41], [0.09, -0.27], [0.2, -0.27], [0.21, -0.17], [0.19, -0.12], [0.27, -0.09], [0.2, 0.04], [0.19, 0.17], [0.09, 0.29], [-0.07, 0.31], [-0.21, 0.23], [-0.27, 0.07], [-0.23, -0.1], [-0.16, -0.21]];
  plate(k, head, 0.03, 0x26405e);
  // In it a smaller frame, hanging slightly out of true.
  k.move(-0.02, 0.1, 0.025, () => {
    for (const s of [-1, 1]) {
      k.box('bulb', s * 0.1, -0.08, 0, 0.022, 0.16, 0.01, 0xffe0a0);
      k.box('bulb', 0, s * 0.08 - 0.011, 0, 0.222, 0.022, 0.01, 0xffe0a0);
    }
  }, 0, 0, 0.14);
}

export const PENDANTS: Readonly<Record<string, Emblem>> = {
  'OXLEY MARKET': { half: 0.5, hang: ox },
  'FIRST FAIRLY': { half: 0.34, hang: fairly },
  'NOW ONLY AN APP': { half: 0.32, hang: onlyApp },
  'YOUR MONEY, OURS': { half: 0.42, hang: ours },
  'THE GREAT PILE': { half: 0.52, hang: pile },
  HEAP: { half: 0.62, hang: heap },
  'LASTS A WASH': { half: 0.78, wall: 0xb8d0d8, hang: wash },
  'PLAIN CLOTH': { half: 0.44, hang: plain },
  OATMEAL: { half: 0.46, wall: 0xd8c8a4, hang: oatmeal },
  'PERCY & MABEL': { half: 0.5, hang: hamper },
  'THE SENSIBLE FLOOR': { half: 0.58, hang: sensible },
  'SIX STRINGS': { half: 0.42, hang: strings },
  'FRET & FURY': { half: 0.6, wall: 0x5a2a26, hang: fury },
  'THE AMP ROOM': { half: 0.46, wall: 0x3a4250, hang: valve },
  'FLOUR MOON': { half: 0.46, hang: flourMoon },
  'THE SEVENTH BUN': { half: 0.58, wall: 0x8a3a30, hang: seventh },
  'FRAME OF MIND': { half: 0.48, hang: mind },
};
