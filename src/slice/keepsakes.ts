import * as THREE from 'three';
import type { Emblem } from './emblems';
import type { Kit } from './kit';
import { blob, line, lit } from './taverns';

/** GFX-MAP, step 443: the last of what `emblems.ts` hangs up: jewellers, telephones, toys, sport, gadgets, tattoos and boutiques, each what it is called after. */
export type P = [number, number, number];
export type XY = readonly [number, number];
const GILT = 0xd8ae4c;
const DARK = 0x1c1c20;
const STEEL = 0xb8bcc2;
const TAU = Math.PI * 2;
export const disc = (k: Kit, x: number, y: number, z: number, rx: number, ry: number, c: number, mat = 'shop', n = 18): void =>
  k.add(mat, new THREE.CircleGeometry(1, n).scale(rx, ry, 1).translate(x, y, z), c);
export const ring = (k: Kit, x: number, y: number, z: number, R: number, t: number, c: number, mat = 'shop', n = 20): void =>
  k.add(mat, new THREE.TorusGeometry(R, t, 5, n).translate(x, y, z), c);
export const tubes = (k: Kit, l: readonly P[], r: number, c: number, mat = 'bulb'): void => l.slice(1).forEach((p, i) => k.rod(mat, l[i]!, p, r, c, 5));
export const flat = (l: readonly XY[], z = 0): P[] => l.map(([x, y]) => [x, y, z]);
export const plate = (k: Kit, pts: readonly XY[], d: number, c: number, z = 0): void =>
  k.add('shop', new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: d, bevelEnabled: false }).translate(0, 0, z - d / 2), c, lit);
export const crown = (k: Kit, x: number, y: number, z: number, s: number, c = GILT): void => {
  plate(k, ([[-0.1, 0], [0.1, 0], [0.13, 0.13], [0.05, 0.06], [0, 0.16], [-0.05, 0.06], [-0.13, 0.13]] as const).map(([a, b]) => [x + a * s, y + b * s] as const), 0.03 * s, c, z);
  for (const [a, b] of [[-0.13, 0.14], [0, 0.17], [0.13, 0.14]] as const) k.ball('shop', x + a * s, y + b * s, z, 0.02 * s, 0xf4e2a8, 1, 5);
};
const gem = (k: Kit, x: number, y: number, z: number, s: number, c: number): void => {
  k.add('shop', new THREE.CylinderGeometry(0.2 * s, 0.34 * s, 0.13 * s, 8, 1).toNonIndexed().translate(x, y + 0.065 * s, z), c, lit);
  k.add('shop', new THREE.ConeGeometry(0.34 * s, 0.42 * s, 8, 1).rotateX(Math.PI).toNonIndexed().translate(x, y - 0.21 * s, z), c, (p, n) => 0.7 + 0.5 * Math.abs(Math.sin(n.x * 5 + p.y)));
};

// --- Jewellers.
function bright(k: Kit): void {
  line(k, 0, 0.3);
  gem(k, 0, 0.12, 0, 1, 0xd8f0ff);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.02 + (i / 8) * 0.96);
    if (i === 4) continue;
    k.rod('bulb', [Math.cos(a) * 0.4, 0.06 + Math.sin(a) * 0.36, 0], [Math.cos(a) * (i % 2 ? 0.5 : 0.57), 0.06 + Math.sin(a) * (i % 2 ? 0.45 : 0.52), 0], 0.009, 0xfff0c0, 4);
  }
}
function apology(k: Kit): void {
  // A ring in its box, and a white flag.
  for (const s of [-0.3, 0.3]) line(k, s, -0.12);
  k.box('shop', 0, -0.42, 0, 0.72, 0.26, 0.4, 0x4a1420, 0.02);
  k.box('shop', 0, -0.165, 0, 0.64, 0.02, 0.33, 0xf4ecdc);
  k.move(0, -0.15, -0.19, () => k.box('shop', 0, 0, 0, 0.72, 0.42, 0.05, 0x5a1a28, 0.02), 0, -0.22);
  ring(k, -0.06, 0.02, 0.02, 0.17, 0.022, GILT, 'shop', 24);
  gem(k, -0.06, 0.25, 0.02, 0.28, 0xd8f0ff);
  k.rod('shop', [0.24, -0.16, 0.05], [0.29, 0.36, 0.05], 0.01, 0x8a6238, 5);
  k.poly('shop', [[0.29, 0.35, 0.05], [0.5, 0.31, 0.07], [0.48, 0.15, 0.03], [0.272, 0.17, 0.05]], 0xfdfcf6);
}
function guilt(k: Kit): void {
  // Gilt, and what goes with it.
  line(k, -0.28, 0.24);
  line(k, 0.28, 0.12);
  for (const [s, y] of [[-1, 0.02], [1, -0.1]] as const) {
    ring(k, s * 0.29, y, 0, 0.2, 0.034, GILT, 'shop', 22);
    k.box('shop', s * 0.12, y - 0.07, 0, 0.12, 0.14, 0.08, 0xc09838, 0.01);
    disc(k, s * 0.12, y + 0.01, 0.042, 0.016, 0.016, DARK, 'shop', 8);
  }
  for (let i = 0; i < 3; i++) k.add('shop', new THREE.TorusGeometry(0.035, 0.011, 4, 9).rotateY(i % 2 ? 1.2 : 0.2).translate(-0.045 + i * 0.045, -0.03 - i * 0.014, 0), GILT);
}

// --- Telephones.
export const phone = (k: Kit, x: number, y: number, z: number, w: number, h: number, body: number, glow: number): void => {
  k.box('shop', x, y - h / 2, z, w, h, 0.045, body, 0.02);
  k.box('bulb', x, y - h / 2 + 0.03, z + 0.024, w - 0.04, h - 0.06, 0.003, glow);
};
function orchid(k: Kit): void {
  // In flower; at the middle of it, as at the middle of everything.
  line(k, 0, 0.36);
  for (const [a, rx, ry, d, c] of [[90, 0.13, 0.21, 0.21, 0xe8b0e0], [215, 0.12, 0.2, 0.21, 0xe8b0e0], [325, 0.12, 0.2, 0.21, 0xe8b0e0], [15, 0.17, 0.21, 0.2, 0xd070c8], [165, 0.17, 0.21, 0.2, 0xd070c8]] as const) {
    const t = (a * Math.PI) / 180;
    k.add('shop', new THREE.SphereGeometry(1, 10, 6).scale(rx, ry, 0.022).rotateZ(t - Math.PI / 2).translate(Math.cos(t) * d, Math.sin(t) * d + 0.04, a > 10 && a < 20 || a === 165 ? 0.02 : 0), c, lit);
  }
  phone(k, 0, -0.02, 0.06, 0.15, 0.27, 0x6a2f8a, 0xf4e8ff);
  tubes(k, [[0, -0.16, 0], [0.05, -0.34, 0], [0.18, -0.5, 0]], 0.014, 0x4f8a3e, 'shop');
}
function pixelPlug(k: Kit): void {
  // A heart in very few pixels, and where it gets it from.
  line(k, 0, 0.3);
  ['.XX.XX.', 'XWXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'].forEach((row, j) => [...row].forEach((c, i) => {
    if (c !== '.') k.box(c === 'W' ? 'bulb' : 'shop', (i - 3) * 0.1, 0.2 - j * 0.1, 0, 0.092, 0.092, 0.07, c === 'W' ? 0xffffff : (i + j) % 2 ? 0xe03a5a : 0xf0506a);
  }));
  tubes(k, [[0, -0.3, 0], [0.02, -0.4, 0], [0.12, -0.46, 0], [0.26, -0.44, 0]], 0.016, DARK, 'shop');
  k.box('shop', 0.33, -0.5, 0, 0.15, 0.12, 0.09, DARK, 0.02);
  for (const s of [-0.03, 0.03]) k.box('shop', 0.44, -0.45 + s, 0, 0.08, 0.02, 0.02, GILT);
}
function previously(k: Kit): void {
  // With its label on, as lost things have.
  line(k, -0.1, 0.38);
  k.move(-0.1, 0, 0, () => {
    phone(k, 0, 0, 0, 0.36, 0.72, 0x2a2d34, 0x9ac0d8);
    tubes(k, flat([[0.14, 0.33], [0.03, 0.12], [0.1, 0.04], [-0.06, -0.2]], 0.03), 0.005, 0xf4fafc, 'bulb');
  }, 0, 0, 0.12);
  tubes(k, [[0.02, 0.36, 0.03], [0.24, 0.24, 0.06], [0.32, 0.12, 0.06]], 0.006, 0xe8d8b0, 'shop');
  plate(k, [[0.32, 0.16], [0.42, 0.08], [0.42, -0.3], [0.2, -0.3], [0.2, 0.08]], 0.012, 0xe8c890, 0.06);
  disc(k, 0.31, 0.09, 0.068, 0.02, 0.02, DARK, 'shop', 10);
  for (let i = 0; i < 4; i++) k.box('shop', 0.31, -0.04 - i * 0.07, 0.068, i === 3 ? 0.08 : 0.16, 0.01, 0.003, i === 1 ? 0xb8202a : 0x4a3a2a);
}
function recharge(k: Kit): void {
  line(k, 0, 0.44);
  tubes(k, flat([[-0.24, -0.46], [0.24, -0.46], [0.24, 0.34], [-0.24, 0.34], [-0.24, -0.46]]), 0.018, 0xf0f4f4);
  tubes(k, flat([[-0.09, 0.36], [-0.09, 0.42], [0.09, 0.42], [0.09, 0.36]]), 0.018, 0xf0f4f4);
  // One bar left.
  k.box('bulb', 0, -0.42, 0, 0.38, 0.12, 0.02, 0xff4a3a);
  tubes(k, flat([[0.07, 0.24], [-0.09, 0.0], [0.03, 0.0], [-0.06, -0.24], [0.11, 0.06], [-0.01, 0.06], [0.07, 0.24]], 0.01), 0.014, 0xffd84a);
}

// --- Toys.
function soldier(k: Kit): void {
  line(k, 0, 0.5);
  k.tube('shop', 0, -0.5, 0, 0.19, 0.19, 0.04, 0x3f7a4a, 14);
  for (const s of [-1, 1]) { k.tube('shop', s * 0.055, -0.46, 0, 0.045, 0.05, 0.3, 0x1f2f5a, 8); k.box('shop', s * 0.055, -0.46, 0.03, 0.08, 0.04, 0.12, DARK); }
  k.tube('shop', 0, -0.17, 0, 0.11, 0.09, 0.28, 0xc0242a, 12);
  for (const s of [-1, 1]) { k.rod('shop', [s * 0.13, 0.08, 0], [s * 0.15, -0.16, 0.02], 0.036, 0xc0242a, 7); k.ball('shop', s * 0.12, 0.09, 0, 0.045, GILT, 0.6, 8); }
  for (const s of [-1, 1]) k.rod('shop', [s * 0.08, 0.1, 0.09], [s * -0.07, -0.14, 0.09], 0.012, 0xf4f0e4, 4);
  k.ball('shop', 0, 0.18, 0, 0.075, 0xe8b890, 1, 10);
  k.tube('shop', 0, 0.21, 0, 0.082, 0.1, 0.24, DARK, 14);
  k.box('shop', 0, 0.28, 0.092, 0.05, 0.06, 0.01, GILT);
  // At the shoulder, what they carry now.
  k.box('shop', 0.17, -0.14, 0.05, 0.075, 0.42, 0.025, DARK, 0.01);
  k.box('bulb', 0.17, -0.11, 0.065, 0.055, 0.36, 0.002, 0xbfe0ff);
}
function windUp(k: Kit): void {
  line(k, 0, 0.4);
  for (const s of [-1, 1]) {
    k.add('shop', new THREE.TorusGeometry(0.17, 0.05, 6, 20).scale(1, 0.86, 0.7).translate(s * 0.23, 0.2, 0), GILT);
    k.rod('shop', [0, 0.2, 0], [s * 0.1, 0.2, 0], 0.045, GILT, 8);
  }
  k.tube('shop', 0, -0.36, 0, 0.055, 0.055, 0.68, 0xc09838, 10);
  k.tube('shop', 0, 0.08, 0, 0.085, 0.085, 0.05, GILT, 12);
  k.tube('shop', 0, -0.46, 0, 0.09, 0.09, 0.12, GILT, 6);
  k.add('bulb', new THREE.TorusGeometry(0.36, 0.01, 4, 16, 1.9).rotateZ(-1.1).translate(0.1, -0.12, 0), 0xff7a5a);
  k.add('bulb', new THREE.ConeGeometry(0.04, 0.09, 6).rotateZ(0.8).translate(0.35, 0.16, 0), 0xff7a5a);
}
function bear(k: Kit): void {
  line(k, 0, 0.36);
  const FUR = 0xb07a42;
  for (const s of [-1, 1]) { blob(k, s * 0.27, 0.25, -0.02, 0.13, 0.13, 0.06, FUR); blob(k, s * 0.27, 0.25, 0.035, 0.07, 0.07, 0.02, 0xe0b488); }
  blob(k, 0, 0, 0, 0.38, 0.35, 0.16, FUR);
  blob(k, 0, -0.1, 0.13, 0.17, 0.13, 0.09, 0xe0b488);
  blob(k, 0, -0.035, 0.215, 0.055, 0.04, 0.03, DARK);
  for (const s of [-1, 1]) { k.ball('shop', s * 0.14, 0.07, 0.15, 0.034, DARK, 1, 8); k.rod('shop', [s * 0.08, 0.17, 0.145], [s * 0.2, 0.15, 0.13], 0.012, 0x5a3818, 4); }
  tubes(k, [[-0.08, -0.17, 0.2], [0, -0.14, 0.225], [0.08, -0.17, 0.2]], 0.01, DARK, 'shop');
}

// --- Sport.
function stopwatch(k: Kit): void {
  line(k, 0, 0.5);
  ring(k, 0, 0.44, 0, 0.05, 0.012, STEEL, 'shop', 12);
  k.tube('shop', 0, 0.28, 0, 0.045, 0.045, 0.11, STEEL, 10);
  k.rod('shop', [0.22, 0.2, 0], [0.28, 0.27, 0], 0.03, STEEL, 8);
  k.add('shop', new THREE.CylinderGeometry(0.34, 0.34, 0.09, 26).rotateX(Math.PI / 2).translate(0, -0.06, 0), 0x202328, lit);
  disc(k, 0, -0.06, 0.047, 0.3, 0.3, 0xfaf8f0, 'shop', 26);
  for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; k.rod('shop', [Math.cos(a) * 0.24, -0.06 + Math.sin(a) * 0.24, 0.05], [Math.cos(a) * 0.285, -0.06 + Math.sin(a) * 0.285, 0.05], i % 3 ? 0.005 : 0.011, DARK, 3); }
  // Eight seconds of it.
  k.poly('shop', [[0, -0.06, 0.049], ...Array.from({ length: 6 }, (_, i): P => { const a = Math.PI / 2 - (i / 5) * (8 / 60) * TAU; return [Math.cos(a) * 0.22, -0.06 + Math.sin(a) * 0.22, 0.049]; }).reverse()], 0xffb09a);
  k.turning(0, -0.06, () => k.add('turn', new THREE.PlaneGeometry(0.014, 0.29).translate(0, 0.085, 0).translate(0, -0.06, 0.055), 0xe0402a));
  disc(k, 0, -0.06, 0.058, 0.025, 0.025, DARK, 'shop', 10);
}
function sofa(k: Kit): void {
  for (const s of [-0.4, 0.4]) line(k, s, 0.14);
  const C = 0x3a6a8a;
  k.box('shop', 0, -0.3, -0.13, 1.02, 0.44, 0.14, C, 0.05);
  k.box('shop', 0, -0.36, 0, 1.0, 0.16, 0.34, 0x2f5874, 0.03);
  for (const s of [-1, 1]) {
    k.box('shop', s * 0.24, -0.21, 0.03, 0.46, 0.1, 0.3, 0x4a7e9e, 0.04);
    k.box('shop', s * 0.54, -0.36, 0, 0.13, 0.34, 0.36, C, 0.05);
    k.tube('shop', s * 0.48, -0.43, 0.1, 0.025, 0.02, 0.07, 0x5a3818, 7);
  }
  // First, and in no hurry about it.
  k.poly('shop', [[-0.09, 0.3, 0.02], [-0.03, 0.3, 0.02], [0.03, 0.05, 0.03], [-0.02, 0.05, 0.03]], 0xc0242a);
  k.poly('shop', [[0.03, 0.3, 0.02], [0.09, 0.3, 0.02], [0.02, 0.05, 0.034], [-0.03, 0.05, 0.034]], 0x2a4a9a);
  k.add('shop', new THREE.CylinderGeometry(0.095, 0.095, 0.02, 18).rotateX(Math.PI / 2).translate(0, -0.01, 0.04), GILT, lit);
}
function best(k: Kit): void {
  // Of one.
  line(k, 0, 0.46);
  k.box('shop', 0, -0.5, 0, 0.5, 0.3, 0.3, 0xf4f0e6);
  k.box('shop', 0, -0.46, 0.151, 0.05, 0.22, 0.006, 0xe0402a);
  k.poly('shop', [[-0.025, -0.24, 0.157], [-0.075, -0.3, 0.157], [-0.045, -0.32, 0.157], [-0.02, -0.29, 0.157]], 0xe0402a);
  k.tube('shop', 0, -0.2, 0, 0.1, 0.13, 0.05, DARK, 12);
  k.tube('shop', 0, -0.15, 0, 0.03, 0.05, 0.16, GILT, 8);
  k.add('shop', new THREE.LatheGeometry([[0.03, 0], [0.13, 0.08], [0.17, 0.22], [0.18, 0.34]].map(([a, b]) => new THREE.Vector2(a, b)), 16).translate(0, 0.0, 0), GILT, lit);
  for (const s of [-1, 1]) ring(k, s * 0.21, 0.2, 0, 0.08, 0.016, GILT, 'shop', 14);
}

// --- Gadgets.
function clearRoom(k: Kit): void {
  // The edges of a room, and that is all that is in it.
  line(k, 0, 0.37);
  const q = (x: number, y: number, back: boolean): P => (back ? [x * 0.55, y * 0.55 + 0.02, -0.25] : [x, y, 0]);
  const C: readonly XY[] = [[-0.5, -0.36], [0.5, -0.36], [0.5, 0.36], [-0.5, 0.36]];
  for (const b of [false, true]) tubes(k, [...C, C[0]!].map(([x, y]) => q(x, y, b)), 0.011, b ? 0xa8d8ff : 0xffffff);
  for (const [x, y] of C) k.rod('bulb', q(x, y, false), q(x, y, true), 0.008, 0xd0ecff, 4);
}
function bigTop(k: Kit): void {
  // A tent, with the wires showing.
  line(k, 0, 0.46);
  tubes(k, flat([[-0.5, 0.02], [0, 0.4], [0.5, 0.02]]), 0.014, 0xff5a4a);
  for (const x of [-0.25, 0, 0.25]) k.rod('bulb', [0, 0.4, 0], [x, 0.02, 0], 0.009, 0xffd84a, 4);
  tubes(k, flat(Array.from({ length: 17 }, (_, i): XY => [-0.5 + i / 16, 0.02 - Math.abs(Math.sin((i * Math.PI) / 4)) * 0.07])), 0.012, 0xff5a4a);
  for (const s of [-1, 1]) {
    for (const [i, x] of [0.44, 0.3, 0.16].entries()) {
      const y = -0.44 + i * 0.09;
      tubes(k, flat([[s * x, -0.02], [s * x, y], [s * (x - 0.1), y]]), 0.009, 0x5affb0);
      k.ball('bulb', s * (x - 0.1), y, 0, 0.024, 0xffe08a, 1, 6);
    }
  }
  plate(k, [[0, 0.4], [0, 0.52], [0.13, 0.46]], 0.01, 0xffd84a);
}
function lastYear(k: Kit): void {
  // Retired, with its sash.
  line(k, 0.1, 0.44);
  k.rod('shop', [0.1, 0.18, 0], [0.1, 0.46, 0], 0.026, DARK, 8);
  k.box('shop', 0, -0.5, 0, 0.34, 0.72, 0.17, 0xd8d0b8, 0.03);
  k.box('shop', 0, 0.0, 0.087, 0.26, 0.13, 0.008, 0x4a5a3a);
  for (let i = 0; i < 12; i++) k.box('shop', -0.08 + (i % 3) * 0.08, -0.1 - Math.floor(i / 3) * 0.085, 0.09, 0.055, 0.05, 0.02, 0x3a3a3e);
  k.poly('shop', [[-0.175, 0.2, 0.108], [-0.175, 0.07, 0.108], [0.175, -0.4, 0.108], [0.175, -0.27, 0.108]], 0xb02a3a);
  k.add('shop', new THREE.CircleGeometry(0.07, 12).translate(0.1, -0.235, 0.114), GILT);
}

// --- Tattoos.
function regret(k: Kit): void {
  // A heart, a ribbon across it, and what the ribbon said struck out.
  line(k, 0, 0.26);
  const heart: XY[] = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * TAU;
    return [0.026 * 16 * Math.sin(a) ** 3, 0.026 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))];
  });
  plate(k, heart, 0.06, 0xc8202e);
  k.box('shop', 0, -0.1, 0.05, 0.94, 0.19, 0.02, 0xf4e6c4);
  for (const s of [-1, 1]) k.poly('shop', [[s * 0.44, -0.16, 0.03], [s * 0.6, -0.16, 0.03], [s * 0.54, -0.06, 0.03], [s * 0.6, 0.03, 0.03], [s * 0.44, 0.03, 0.03]].map((p) => p as P), 0xd0b888);
  for (let i = 0; i < 5; i++) k.box('shop', -0.26 + i * 0.13, -0.06, 0.063, 0.07, 0.11, 0.004, 0x2a3a5a);
  for (const y of [-0.035, 0.005]) k.rod('shop', [-0.36, y - 0.01, 0.07], [0.36, y + 0.02, 0.07], 0.01, DARK, 4);
}
function spell(k: Kit): void {
  // The book first; the needle after.
  for (const s of [-0.34, 0.34]) line(k, s, 0.12);
  for (const s of [-1, 1]) k.move(0, -0.38, 0, () => {
    k.box('shop', s * 0.24, 0, 0, 0.48, 0.56, 0.04, 0x2a3a6a, 0.01);
    k.box('shop', s * 0.23, 0.02, 0.035, 0.44, 0.52, 0.035, 0xfaf4e4);
    for (let i = 0; i < 7; i++) k.box('shop', s * 0.23 - (i % 3) * 0.02, 0.09 + i * 0.06, 0.054, 0.34 - (i % 3) * 0.05, 0.012, 0.003, i === 4 && s > 0 ? 0xd0261e : 0x7a7468);
  }, s * -0.22);
  k.rod('shop', [0.1, -0.22, 0.12], [0.3, 0.3, 0.2], 0.02, STEEL, 7);
  k.box('shop', 0.32, 0.27, 0.2, 0.13, 0.13, 0.08, DARK, 0.02);
  k.ball('shop', 0.1, -0.23, 0.12, 0.014, 0xd0261e, 1, 6);
}
function anchor(k: Kit): void {
  line(k, 0, 0.46);
  const B = 0x2f6a8a;
  ring(k, 0, 0.36, 0, 0.075, 0.024, B, 'shop', 14);
  k.rod('shop', [0, 0.28, 0], [0, -0.42, 0], 0.036, B, 8);
  k.rod('shop', [-0.2, 0.17, 0], [0.2, 0.17, 0], 0.028, B, 7);
  k.add('shop', new THREE.TorusGeometry(0.32, 0.036, 6, 18, Math.PI * 0.84).rotateZ(Math.PI * 1.08).translate(0, -0.1, 0), B);
  for (const s of [-1, 1]) plate(k, [[s * 0.4, -0.22], [s * 0.35, -0.02], [s * 0.2, -0.17]], 0.05, B);
  // Not so deep after all: it has gone through something, and come out.
  tubes(k, [[-0.3, 0.1, 0.05], [-0.1, 0.02, 0.07], [0.1, -0.08, 0.07], [0.3, -0.14, 0.05]], 0.022, 0xe8b890, 'shop');
}

// --- Boutiques.
function kingly(k: Kit): void {
  for (const s of [-0.14, 0.14]) line(k, s, 0.34);
  crown(k, 0, 0.0, -0.02, 2.4);
  for (const s of [-1, 1]) {
    k.rod('shop', [s * 0.16, -0.36, 0.04], [s * -0.26, 0.12, 0.04 + s * 0.012], 0.026, STEEL, 5);
    ring(k, s * 0.22, -0.42, 0.04, 0.085, 0.022, 0xe0602c, 'shop', 14);
  }
  k.ball('shop', 0, -0.17, 0.06, 0.025, DARK, 1, 6);
}
function soleFish(k: Kit): void {
  // The other kind.
  for (const s of [-0.28, 0.2]) line(k, s, 0.2);
  blob(k, -0.04, 0, 0, 0.46, 0.24, 0.05, 0xa88a5a);
  blob(k, -0.04, 0, 0.012, 0.36, 0.16, 0.055, 0xc4a878);
  plate(k, [[0.38, 0], [0.6, 0.16], [0.56, 0], [0.6, -0.16]], 0.03, 0x8a6e44);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const x = -0.36 + i * 0.08;
    const y = 0.24 * Math.sqrt(Math.max(0, 1 - ((x + 0.04) / 0.46) ** 2));
    k.poly('shop', [[x, s * y * 0.9, 0], [x + 0.055, s * y * 0.9, 0], [x + 0.045, s * (y + 0.06), 0]], 0x8a6e44);
  }
  for (const y of [0.1, 0.03]) { k.ball('shop', -0.36, y, 0.045, 0.028, 0xfaf6ec, 1, 7); k.ball('shop', -0.365, y, 0.066, 0.014, DARK, 1, 6); }
  // Laced, to be on the safe side.
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.rod('shop', [-0.14 + i * 0.1, s * 0.055, 0.068], [-0.06 + i * 0.1, s * -0.055, 0.068], 0.009, 0xf4f0e6, 4);
  crown(k, -0.36, 0.21, 0, 0.7);
}
function loud(k: Kit): void {
  line(k, -0.1, 0.16);
  k.add('shop', new THREE.CylinderGeometry(0.3, 0.07, 0.6, 22, 1, true).rotateZ(-Math.PI / 2).translate(0, 0, 0), 0xe0602c, lit);
  k.add('shop', new THREE.TorusGeometry(0.3, 0.02, 5, 22).rotateY(Math.PI / 2).translate(0.3, 0, 0), 0xfff2d2);
  k.rod('shop', [-0.3, 0, 0], [-0.42, 0, 0], 0.085, 0x4a3a8a, 10);
  k.rod('shop', [-0.12, -0.1, 0], [-0.16, -0.36, 0], 0.03, 0x4a3a8a, 7);
  for (const [a, l] of [[0.55, 0.12], [0.2, 0.18], [-0.2, 0.18], [-0.55, 0.12]] as const)
    k.rod('bulb', [0.36 + Math.cos(a) * 0.06, Math.sin(a) * 0.36, 0], [0.36 + Math.cos(a) * (0.06 + l), Math.sin(a) * (0.36 + l * 0.6), 0], 0.014, 0xffe04a, 5);
}

export const KEEPSAKES: Readonly<Record<string, Emblem>> = {
  'BRIGHT & SONS': { half: 0.6, hang: bright },
  'THE APOLOGY': { half: 0.54, wall: 0x6a3a4a, hang: apology },
  'GILT & CO.': { half: 0.56, wall: 0x2f4a3c, hang: guilt },
  ORCHID: { half: 0.44, wall: 0xe4d4ec, hang: orchid },
  'PIXEL & PLUG': { half: 0.5, wall: 0xbcd4e4, hang: pixelPlug },
  'PREVIOUSLY YOURS': { half: 0.46, wall: 0xe0d0b0, hang: previously },
  RECHARGE: { half: 0.28, wall: 0x3a4a5a, hang: recharge },
  'TIN SOLDIER': { half: 0.24, hang: soldier },
  'WIND UP': { half: 0.48, wall: 0xa8d0d4, hang: windUp },
  'BEAR FACED': { half: 0.44, wall: 0xc8dcb0, hang: bear },
  'FLEET SPORT': { half: 0.38, wall: 0x4c5c6c, hang: stopwatch },
  'MAINLY FOR SOFAS': { half: 0.64, wall: 0xc8a888, hang: sofa },
  'PERSONAL BEST': { half: 0.34, wall: 0xb84a34, hang: best },
  CLEARROOM: { half: 0.54, hang: clearRoom },
  'CIRCUIT CIRCUS': { half: 0.54, wall: 0x2f3a6a, hang: bigTop },
  "LAST YEAR'S MODEL": { half: 0.24, wall: 0xb8b090, hang: lastYear },
  'INK & REGRET': { half: 0.64, wall: 0x3f5a68, hang: regret },
  'SPELL IT FIRST': { half: 0.52, wall: 0x8a7450, hang: spell },
  'SKIN DEEP': { half: 0.46, wall: 0xa07c88, hang: anchor },
  'KINGLY CUT': { half: 0.38, hang: kingly },
  'SOHO SOLE': { half: 0.66, wall: 0x5a9aa8, hang: soleFish },
  'TOO LOUD': { half: 0.62, wall: 0xe88ab0, hang: loud },
};
