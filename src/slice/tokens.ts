import * as THREE from 'three';
import type { Emblem } from './emblems';
import type { Kit } from './kit';
import { blob, line, lit } from './taverns';

/** GFX-MAP, step 441: more of what `emblems.ts` hangs up: opticians, florists, shoe, record and beauty shops, each what it is called after. */
type P = [number, number, number];
const GILT = 0xd8ae4c;
const DARK = 0x1c1c20;
const TAU = Math.PI * 2;
const disc = (k: Kit, x: number, y: number, z: number, rx: number, ry: number, c: number, mat = 'shop', n = 20): void =>
  k.add(mat, new THREE.CircleGeometry(1, n).scale(rx, ry, 1).translate(x, y, z), c);
const ring = (k: Kit, x: number, y: number, z: number, R: number, t: number, c: number, mat = 'shop', n = 20): void =>
  k.add(mat, new THREE.TorusGeometry(R, t, 5, n).translate(x, y, z), c);
const tubes = (k: Kit, l: readonly P[], r: number, c: number, mat = 'bulb'): void => l.slice(1).forEach((p, i) => k.rod(mat, l[i]!, p, r, c, 5));
/** A flat shape `d` thick, its middle in the plane. */
const plate = (k: Kit, pts: readonly (readonly [number, number])[], d: number, c: number, z = 0): void =>
  k.add('shop', new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: d, bevelEnabled: false }).translate(0, 0, z - d / 2), c, lit);
const record = (k: Kit, x: number, y: number, z: number, R: number, label: number): void => {
  k.add('shop', new THREE.CylinderGeometry(R, R, 0.02, 28).rotateX(Math.PI / 2).translate(x, y, z), 0x141416, lit);
  for (const q of [0.5, 0.66, 0.82]) k.add('shop', new THREE.RingGeometry(R * q, R * q + 0.006, 28).translate(x, y, z + 0.012), 0x3c3c42);
  disc(k, x, y, z + 0.013, R * 0.34, R * 0.34, label);
  disc(k, x, y, z + 0.016, 0.014, 0.014, 0xf4f0e6, 'shop', 8);
};
const lipstick = (k: Kit, x: number, y: number, z: number, s: number, c: number, mat = 'shop'): void => {
  k.tube('shop', x, y, z, 0.05 * s, 0.05 * s, 0.13 * s, DARK, 12);
  k.tube('shop', x, y + 0.13 * s, z, 0.042 * s, 0.042 * s, 0.06 * s, GILT, 12);
  k.tube(mat, x, y + 0.19 * s, z, 0.034 * s, 0.034 * s, 0.09 * s, c, 12);
  k.tube(mat, x, y + 0.28 * s, z, 0.034 * s, 0.012 * s, 0.05 * s, c, 12);
};

// --- Opticians.
function eye(k: Kit): void {
  for (const s of [-0.4, 0.4]) line(k, s, 0.1);
  const rim: [number, number][] = [];
  for (let i = 0; i <= 14; i++) rim.push([-0.6 + (1.2 * i) / 14, 0.3 * Math.sin((Math.PI * i) / 14)]);
  for (let i = 13; i > 0; i--) rim.push([-0.6 + (1.2 * i) / 14, -0.26 * Math.sin((Math.PI * i) / 14)]);
  plate(k, rim, 0.05, 0xfaf6ee);
  tubes(k, [...rim, rim[0]!].map(([x, y]): P => [x, y, 0.02]), 0.018, DARK, 'shop');
  disc(k, 0, 0.02, 0.03, 0.235, 0.235, 0x1f5a6a);
  disc(k, 0, 0.02, 0.034, 0.2, 0.2, 0x3fa0b4);
  disc(k, 0, 0.02, 0.038, 0.1, 0.1, 0x0c0c10);
  disc(k, 0.07, 0.1, 0.042, 0.035, 0.035, 0xffffff, 'bulb', 10);
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.12;
    const y = 0.3 * Math.sin((Math.PI * (x + 0.6)) / 1.2);
    k.rod('shop', [x, y, 0.02], [x * 1.22, y + 0.13 - Math.abs(i) * 0.012, 0.03], 0.011, DARK, 4);
  }
}
function readingGlass(k: Kit): void {
  // The line nobody can read, and it held up to the glass.
  line(k, -0.12, 0.36);
  ring(k, -0.12, 0.02, 0, 0.34, 0.032, GILT, 'shop', 26);
  k.rod('shop', [0.14, -0.22, 0], [0.44, -0.5, 0], 0.036, 0x5a3018, 8);
  k.rod('shop', [0.1, -0.19, 0], [0.18, -0.265, 0], 0.045, GILT, 8);
  disc(k, -0.12, 0.02, -0.012, 0.33, 0.33, 0xfdfaf0, 'bulb', 26);
  const E = (x: number, y: number, s: number): void => {
    k.box('shop', x - 0.2 * s, y - 0.25 * s, 0.002, 0.1 * s, 0.5 * s, 0.008, DARK);
    for (const [dy, w] of [[-0.25, 0.4], [-0.045, 0.32], [0.16, 0.4]] as const) k.box('shop', x - 0.25 * s + (w * s) / 2, y + dy * s, 0.002, w * s, 0.09 * s, 0.008, DARK);
  };
  E(-0.1, 0.02, 0.86);
}
function twice(k: Kit): void {
  for (const [y, z, c] of [[0.17, 0, 0xa01f2a], [-0.2, 0.02, 0xa01f2a]] as const)
    for (const s of [-1, 1]) {
      ring(k, s * 0.25, y, z, 0.16, 0.026, c);
      disc(k, s * 0.25, y, z - 0.01, 0.15, 0.15, 0xdcecf0);
      k.rod('shop', [s * 0.09, y + 0.04, z], [0, y + 0.075, z], 0.02, c, 5);
      k.rod('shop', [s * 0.4, y + 0.05, z], [s * 0.45, y + 0.05, z - 0.4], 0.016, c, 5);
      if (y > 0) line(k, s * 0.25, 0.34);
      else k.rod('shop', [s * 0.25, -0.03, z], [s * 0.25, 0.01, 0], 0.006, 0x2a1a10, 4);
    }
}

// --- Florists.
function stemCell(k: Kit): void {
  // Two stems wound about each other as in the books, a flower at each end.
  line(k, 0, 0.5);
  const at = (t: number, s: number): P => [Math.cos(t * 1.6 * Math.PI) * 0.16 * s, -0.46 + t * 0.92, Math.sin(t * 1.6 * Math.PI) * 0.16 * s];
  for (const s of [-1, 1]) {
    tubes(k, Array.from({ length: 12 }, (_, i) => at(i / 11, s)), 0.02, s > 0 ? 0x3f7a3a : 0x6aa04a, 'shop');
    for (const t of [0.24, 0.62]) { const [x, y, z] = at(t, s); blob(k, x + s * 0.07, y + 0.03, z, 0.085, 0.026, 0.04, 0x4f8a3e, s * 0.5); }
  }
  const PINK = [0xd9577a, 0xf0c23c, 0xb46fd0, 0xe2573a];
  for (let i = 1; i < 9; i++) { k.rod('shop', at(i / 9, 1), at(i / 9, -1), 0.011, PINK[i % 4]!, 5); }
  for (const s of [-1, 1]) {
    const [x, y, z] = at(1, s);
    for (let p = 0; p < 6; p++) k.ball('shop', x + Math.cos(p * 1.05) * 0.055, y + Math.sin(p * 1.05) * 0.055, z, 0.04, s > 0 ? 0xd9577a : 0xf0c23c, 1, 5);
    k.ball('shop', x, y, z + 0.03, 0.032, 0x5a3018, 1, 6);
  }
}
function boater(k: Kit): void {
  // Out for a day in June: a straw hat, round spectacles, and a flower where a face would be too much.
  line(k, 0, 0.36);
  k.add('shop', new THREE.CylinderGeometry(0.4, 0.4, 0.028, 26).rotateX(0.18).translate(0, 0.14, 0), 0xe8cf8a, lit);
  k.add('shop', new THREE.CylinderGeometry(0.235, 0.24, 0.17, 22).rotateX(0.18).translate(0, 0.24, 0.015), 0xf0dc9c, lit);
  k.add('shop', new THREE.CylinderGeometry(0.244, 0.246, 0.07, 22, 1, true).rotateX(0.18).translate(0, 0.2, 0.01), 0x1f3a5a, lit);
  for (const s of [-1, 1]) { ring(k, s * 0.13, -0.08, 0.1, 0.095, 0.012, DARK); k.rod('shop', [s * 0.225, -0.06, 0.1], [s * 0.27, -0.05, -0.1], 0.01, DARK, 4); }
  k.rod('shop', [-0.036, -0.06, 0.1], [0.036, -0.06, 0.1], 0.011, DARK, 4);
  for (let p = 0; p < 8; p++) k.ball('shop', Math.cos((p * TAU) / 8) * 0.085, -0.36 + Math.sin((p * TAU) / 8) * 0.085, 0.06, 0.05, 0xf4ecdc, 1, 7);
  k.ball('shop', 0, -0.36, 0.1, 0.055, 0xf0b428, 1, 8);
  for (const s of [-1, 1]) blob(k, s * 0.17, -0.45, 0.02, 0.1, 0.035, 0.03, 0x4f8a3e, s * 0.5);
}
function petals(k: Kit): void {
  // A chain wheel with petals for teeth, and what one pushes.
  line(k, 0, 0.36);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    k.add('shop', new THREE.SphereGeometry(1, 8, 5).scale(0.115, 0.055, 0.018).translate(0.29, 0, 0).rotateZ(a), i % 2 ? 0xf08aa8 : 0xe05a86, lit);
  }
  ring(k, 0, 0, 0.012, 0.185, 0.022, 0xb8bcc2);
  for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5; k.rod('shop', [0, 0, 0.012], [Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.012], 0.016, 0xb8bcc2, 5); }
  disc(k, 0, 0, 0.05, 0.06, 0.06, 0xf0c23c, 'shop', 14);
  const [cx, cy] = [Math.cos(-0.6) * 0.5, Math.sin(-0.6) * 0.5];
  for (const s of [-1, 1]) {
    k.rod('shop', [0, 0, s * 0.05], [s * cx, s * cy, s * 0.05], 0.022, 0x9aa0a6, 6);
    k.box('shop', s * cx, s * cy - 0.02, s * 0.1, 0.17, 0.04, 0.09, DARK, 0.01);
  }
}

// --- Shoes.
function sole(k: Kit): void {
  for (const s of [-0.24, 0.24]) line(k, s, s < 0 ? 0.38 : 0.28);
  for (const s of [-1, 1]) {
    const [x, y] = [s * 0.24, s * -0.06];
    // As left on a clean floor: tread, and a crown worn into it.
    const pts: [number, number][] = [[-0.08, -0.42], [0.08, -0.42], [0.105, -0.3], [0.075, -0.1], [0.13, 0.14], [0.1, 0.36], [0, 0.44], [-0.1, 0.36], [-0.12, 0.14], [-0.075, -0.1], [-0.105, -0.3]];
    plate(k, pts.map(([a, b]) => [x + a * s, y + b] as const), 0.05, 0x8a5a34);
    for (let i = 0; i < 4; i++) k.box('shop', x, y + 0.03 + i * 0.07, 0.028, 0.18, 0.025, 0.012, 0x4a2c18);
    for (let i = 0; i < 2; i++) k.box('shop', x, y - 0.39 + i * 0.06, 0.028, 0.14, 0.025, 0.012, 0x4a2c18);
    k.poly('shop', [[x - 0.05, y - 0.25, 0.03], [x + 0.05, y - 0.25, 0.03], [x + 0.065, y - 0.17, 0.03], [x + 0.025, y - 0.205, 0.03], [x, y - 0.155, 0.03], [x - 0.025, y - 0.205, 0.03], [x - 0.065, y - 0.17, 0.03]], GILT);
  }
}
function heel(k: Kit): void {
  line(k, -0.3, 0.32);
  line(k, 0.2, 0.04);
  // From the toe at the right up to the heel at the left.
  plate(k, [[-0.46, 0.3], [-0.3, 0.32], [-0.12, 0.1], [0.16, -0.18], [0.44, -0.27], [0.6, -0.36], [0.6, -0.41], [0.2, -0.41], [0.02, -0.34], [-0.2, -0.08], [-0.36, 0.0], [-0.39, -0.41], [-0.44, -0.41], [-0.5, 0.06]], 0.13, 0xc8202e);
  k.box('shop', -0.415, -0.44, 0, 0.07, 0.03, 0.09, DARK);
  k.ball('shop', 0.34, -0.21, 0.04, 0.05, GILT, 1, 8);
}
function winged(k: Kit): void {
  line(k, -0.06, 0.38);
  plate(k, [[-0.22, 0.38], [0.1, 0.38], [0.1, 0.02], [0.2, -0.08], [0.42, -0.14], [0.5, -0.24], [0.5, -0.32], [-0.24, -0.32]], 0.17, 0x7a4a24);
  k.box('shop', 0.13, -0.37, 0, 0.78, 0.05, 0.2, DARK, 0.01);
  k.box('shop', -0.16, -0.43, 0, 0.18, 0.07, 0.19, DARK, 0.01);
  for (let i = 0; i < 5; i++) k.rod('shop', [0.03 + (i > 3 ? 0.06 : 0), 0.3 - i * 0.075, 0.09], [0.12 + (i > 3 ? 0.05 : 0), 0.32 - i * 0.075, 0.09], 0.011, 0xf0e6d0, 4);
  for (const z of [-0.1, 0.1])
    for (let i = 0; i < 4; i++) k.add('shop', new THREE.SphereGeometry(1, 8, 5).scale(0.17 - i * 0.022, 0.034, 0.014).translate(-0.16, 0, 0).rotateZ(-0.62 + i * 0.27).translate(-0.12, 0.1 - i * 0.045, z), i % 2 ? 0xfdfaf2 : 0xe8e2d2, lit);
}

// --- Records.
function blueDoor(k: Kit): void {
  for (const s of [-0.26, 0.26]) line(k, s, 0.5);
  for (const s of [-1, 1]) k.box('shop', s * 0.29, -0.48, 0, 0.06, 0.98, 0.08, 0xf4f0e4);
  k.box('shop', 0, 0.46, 0, 0.64, 0.06, 0.08, 0xf4f0e4);
  k.box('bulb', 0, -0.48, -0.03, 0.52, 0.94, 0.006, 0xffdc9a);
  record(k, 0.08, 0.0, 0, 0.22, 0xf0a030);
  // On its hinges at the left, not shut.
  k.move(-0.26, -0.48, 0.02, () => {
    k.box('shop', 0.24, 0, 0, 0.48, 0.94, 0.03, 0x2458a8);
    for (const y of [0.08, 0.52]) for (const x of [0.13, 0.35]) k.box('shop', x, y, 0.017, 0.16, 0.34, 0.008, 0x3a72c8);
    k.ball('shop', 0.43, 0.46, 0.035, 0.022, GILT, 1, 7);
  }, -1.05);
}
function waves(k: Kit): void {
  line(k, 0, 0.38);
  record(k, 0, 0, 0, 0.38, 0x1f8a8a);
  for (const [i, c] of [0x40e0ff, 0x5a9cff, 0xb070ff].entries())
    tubes(k, Array.from({ length: 21 }, (_, n): P => [-0.62 + n * 0.062, -0.17 - i * 0.1 + Math.sin(n * 0.9 + i * 0.8) * 0.035, 0.06]), 0.012, c);
}
function bSide(k: Kit): void {
  line(k, 0, 0.42);
  record(k, 0, 0, 0, 0.44, 0xf4ecd8);
  // The better one.
  tubes(k, [[-0.05, -0.1, 0.03], [-0.05, 0.1, 0.03], [0.02, 0.1, 0.03], [0.055, 0.075, 0.03], [0.055, 0.03, 0.03], [0.02, 0.005, 0.03], [-0.05, 0.005, 0.03]], 0.013, 0xc8202e, 'shop');
  tubes(k, [[0.02, 0.005, 0.03], [0.065, -0.02, 0.03], [0.065, -0.07, 0.03], [0.02, -0.1, 0.03], [-0.05, -0.1, 0.03]], 0.013, 0xc8202e, 'shop');
}
function reels(k: Kit): void {
  for (const s of [-0.34, 0.34]) line(k, s, 0.2);
  // A house whose two windows are going round.
  plate(k, [[-0.56, -0.46], [0.56, -0.46], [0.56, 0.12], [0, 0.48], [-0.56, 0.12]], 0.06, 0xa04a34);
  tubes(k, [[-0.64, 0.09, 0], [0, 0.5, 0], [0.64, 0.09, 0]], 0.03, 0x3a2a24, 'shop');
  k.box('shop', 0.38, 0.22, -0.01, 0.1, 0.22, 0.06, 0x8a3a28);
  for (const s of [-1, 1]) {
    disc(k, s * 0.28, -0.08, 0.035, 0.2, 0.2, 0x4a2c1c);
    ring(k, s * 0.28, -0.08, 0.04, 0.2, 0.014, 0xd0d4d8);
    disc(k, s * 0.28, -0.08, 0.04, 0.11, 0.11, 0xe4e6e8);
    k.turning(s * 0.28, -0.08, () => {
      for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3; k.add('turn', new THREE.CircleGeometry(0.03, 8).translate(s * 0.28 + Math.cos(a) * 0.062, -0.08 + Math.sin(a) * 0.062, 0.045), 0x2a2a2e); }
    });
  }
  tubes(k, [[-0.28, -0.28, 0.045], [-0.1, -0.35, 0.045], [0.1, -0.35, 0.045], [0.28, -0.28, 0.045]], 0.008, 0x2a1810, 'shop');
  k.box('shop', 0, -0.42, 0.04, 0.14, 0.12, 0.03, 0xf0e2c0);
}

// --- Beauty.
function lipLantern(k: Kit): void {
  // What gives the light.
  line(k, 0, 0.46);
  k.tube('shop', 0, -0.5, 0, 0.25, 0.25, 0.05, DARK, 8);
  for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; k.rod('shop', [Math.cos(a) * 0.22, -0.46, Math.sin(a) * 0.22], [Math.cos(a) * 0.22, 0.18, Math.sin(a) * 0.22], 0.013, GILT, 5); }
  k.tube('shop', 0, 0.17, 0, 0.27, 0.07, 0.2, DARK, 8);
  ring(k, 0, 0.42, 0, 0.055, 0.012, GILT, 'shop', 12);
  lipstick(k, 0, -0.45, 0, 1.6, 0xff3a4a, 'bulb');
}
function scales(k: Kit): void {
  // One lipstick, and what is asked for it.
  line(k, 0, 0.32);
  k.rod('shop', [0, 0.34, 0], [0, 0.22, 0], 0.014, GILT, 6);
  const [L, R]: [P, P] = [[-0.42, 0.24, 0], [0.42, 0.14, 0]];
  k.rod('shop', L, R, 0.018, GILT, 6);
  k.ball('shop', 0, 0.2, 0, 0.04, GILT, 1, 8);
  for (const [x, y] of [[L[0], L[1]], [R[0], R[1]]] as const) {
    for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3 + 0.5; k.rod('shop', [x, y, 0], [x + Math.cos(a) * 0.16, y - 0.36, Math.sin(a) * 0.16], 0.005, GILT, 3); }
    k.tube('shop', x, y - 0.39, 0, 0.1, 0.18, 0.04, GILT, 16);
  }
  lipstick(k, -0.42, -0.12, 0, 0.92, 0xc8202e);
  for (let i = 0; i < 11; i++) k.tube('shop', 0.42 + ((i % 3) - 1) * 0.075, -0.21 + Math.floor(i / 3) * 0.03, ((i * 5) % 3 - 1) * 0.045, 0.042, 0.042, 0.026, i % 2 ? 0xf0cc6a : 0xe0b850, 10);
}
function turnedMirror(k: Kit): void {
  // With its back to one.
  line(k, 0, 0.44);
  k.add('shop', new THREE.CylinderGeometry(1, 1, 0.04, 26).rotateX(Math.PI / 2).scale(0.24, 0.3, 1).translate(0, 0.14, 0), 0xb8a0c8, lit);
  k.add('shop', new THREE.TorusGeometry(1, 0.09, 6, 26).scale(0.24, 0.3, 0.3).translate(0, 0.14, 0), GILT);
  k.rod('shop', [0, -0.16, 0], [0, -0.5, 0], 0.028, GILT, 8);
  k.ball('shop', 0, -0.52, 0, 0.042, GILT, 1, 8);
  blob(k, 0, 0.14, 0.022, 0.12, 0.155, 0.012, 0x6a4a86);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) blob(k, s * (0.055 + i * 0.012), 0.05 + i * 0.05, 0.034, 0.03, 0.013, 0.008, GILT, s * 0.7);
  k.poly('shop', [[-0.045, 0.1, 0.04], [0.045, 0.1, 0.04], [0.06, 0.175, 0.04], [0.022, 0.14, 0.04], [0, 0.19, 0.04], [-0.022, 0.14, 0.04], [-0.06, 0.175, 0.04]], 0xf4e2a8);
}

export const TOKENS: Readonly<Record<string, Emblem>> = {
  'EYE SEE': { half: 0.68, wall: 0x7ab0b8, hang: eye },
  CLEARLY: { half: 0.52, hang: readingGlass },
  'SECOND LOOK': { half: 0.5, wall: 0xd8c49c, hang: twice },
  'STEM SELL': { half: 0.3, wall: 0xf0e4cc, hang: stemCell },
  BLOOMSDAY: { half: 0.42, wall: 0xb8c8d8, hang: boater },
  'PETAL PUSHER': { half: 0.54, wall: 0xf0d0d4, hang: petals },
  'SOLE TRADER': { half: 0.4, hang: sole },
  'HEEL & TOE': { half: 0.64, wall: 0xe8b8b4, hang: heel },
  'STEP LIVELY': { half: 0.54, wall: 0xa8bca0, hang: winged },
  'BLUE DOOR RECORDS': { half: 0.36, wall: 0x7a98c0, hang: blueDoor },
  'WARDOUR WAVES': { half: 0.66, wall: 0x2f6a72, hang: waves },
  'B-SIDE': { half: 0.46, wall: 0x8a3a34, hang: bSide },
  'REEL HOUSE': { half: 0.68, wall: 0xd0a860, hang: reels },
  'LANTERN BEAUTY': { half: 0.3, wall: 0xc87a80, hang: lipLantern },
  'ROUGE TRADER': { half: 0.62, hang: scales },
  'YOU LOOKED FINE': { half: 0.3, wall: 0xc0b0d0, hang: turnedMirror },
};
