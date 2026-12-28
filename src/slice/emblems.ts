import * as THREE from 'three';
import { lookOf } from './dining';
import type { Kit } from './kit';
import { KEEPSAKES } from './keepsakes';
import { PENDANTS } from './pendants';
import { type Room, spots } from './taproom';
import { blob, line, lit } from './taverns';
import { TOKENS } from './tokens';
import { TRIFLES } from './trifles';

/**
 * GFX-MAP, step 437: what a bar, a bookshop, a tailor, a hotel or a chicken shop is called after, hung inside over the
 * window as the pubs' are (`taverns.ts`): its middle at y 2.32, nothing below 1.75 nor above 3.05.
 */
export interface Emblem { half: number; wall?: number; hang: (k: Kit) => void }
type P = [number, number, number];
const GILT = 0xd8ae4c;
const disc = (k: Kit, x: number, y: number, z: number, rx: number, ry: number, c: number, mat = 'shop'): void =>
  k.add(mat, new THREE.CircleGeometry(1, 20).scale(rx, ry, 1).translate(x, y, z), c);
const tubes = (k: Kit, l: readonly P[], r: number, c: number, mat = 'bulb'): void => l.slice(1).forEach((p, i) => k.rod(mat, l[i]!, p, r, c, 5));
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): P[] => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0];
});

// --- Bars.
function lowDoor(k: Kit): void {
  // A door in light, and in it the one that opens.
  for (const s of [-0.24, 0.24]) line(k, s, 0.42);
  tubes(k, [[-0.3, -0.45, 0], [-0.3, 0.2, 0], ...arc(0, 0.2, 0.3, Math.PI, 0, 10), [0.3, -0.45, 0], [-0.3, -0.45, 0]], 0.014, 0x7a5aff);
  tubes(k, [[-0.13, -0.43, 0], [-0.13, -0.2, 0], ...arc(0, -0.2, 0.13, Math.PI, 0, 8), [0.13, -0.43, 0]], 0.016, 0xff5aa0);
  k.ball('bulb', 0.075, -0.29, 0.01, 0.02, 0xffe0a0, 1, 6);
}
function noSign(k: Kit): void {
  // Everything a sign has, but for what it says.
  for (const s of [-0.5, 0.5]) line(k, s, 0.26);
  k.box('shop', 0, -0.26, 0, 1.34, 0.52, 0.1, 0x7a1c22);
  k.box('bulb', 0, -0.17, 0.051, 1.14, 0.34, 0.004, 0xfff4dc);
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) k.ball('bulb', -0.605 + i * 0.11, s * 0.215, 0.06, 0.022, 0xffc45a, 1, 5);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.ball('bulb', s * 0.62, -0.1 + i * 0.1, 0.06, 0.022, 0xffc45a, 1, 5);
}
function moon(k: Kit): void {
  line(k, 0.02, 0.4);
  const out = arc(0, 0, 0.4, 0.9, Math.PI * 2 - 0.9, 16);
  const a = out[0]!;
  const r = 0.36;
  const inner = arc(a[0] + 0.0 + Math.sqrt(r * r - a[1] * a[1]), 0, r, Math.PI + Math.asin(a[1] / r), Math.PI - Math.asin(a[1] / r), 10);
  tubes(k, [...out, ...inner], 0.016, 0xffd46a);
  for (const [x, y, s] of [[0.3, 0.16, 1], [0.44, -0.12, 0.7], [0.2, -0.1, 0.55]] as const) for (const t of [0, Math.PI / 2, Math.PI / 4]) {
    const L = 0.07 * s * (t === Math.PI / 4 ? 0.5 : 1);
    k.rod('bulb', [x - Math.cos(t) * L, y - Math.sin(t) * L, 0], [x + Math.cos(t) * L, y + Math.sin(t) * L, 0], 0.009, 0x9ad0ff, 4);
  }
}

// --- Books.
function lanterns(k: Kit): void {
  for (const [x, y, s] of [[-0.42, 0.02, 0.8], [0, -0.1, 1], [0.42, 0.06, 0.8]] as const) {
    k.rod('shop', [x, y + 0.3 * s, 0], [x, 0.62, 0], 0.006, 0x2a1a10, 4);
    k.tube('shop', x, y - 0.27 * s, 0, 0.14 * s, 0.14 * s, 0.03 * s, 0x2a2420, 8);
    k.tube('bulb', x, y - 0.22 * s, 0, 0.09 * s, 0.09 * s, 0.32 * s, 0xffc45e, 8);
    for (let i = 0; i < 4; i++) k.rod('shop', [x + Math.cos(i * 1.571 + 0.785) * 0.12 * s, y - 0.25 * s, Math.sin(i * 1.571 + 0.785) * 0.12 * s], [x + Math.cos(i * 1.571 + 0.785) * 0.12 * s, y + 0.12 * s, Math.sin(i * 1.571 + 0.785) * 0.12 * s], 0.011 * s, 0x2a2420, 4);
    k.tube('shop', x, y + 0.11 * s, 0, 0.17 * s, 0.04 * s, 0.14 * s, 0x2a2420, 8);
    k.add('shop', new THREE.TorusGeometry(0.045 * s, 0.01, 4, 10).translate(x, y + 0.28 * s, 0), 0x2a2420);
  }
}
/** An open book facing the street, `l` and `r` how thick what is read and what is left. */
function open(k: Kit, l: number, r: number, cover: number): void {
  for (const [s, t] of [[-1, l], [1, r]] as const) k.move(0, 0, 0, () => {
    k.box('shop', s * 0.27, -0.3, -0.02, 0.52, 0.6, 0.025, cover);
    k.box('shop', s * 0.255, -0.275, -0.0075 + t / 2, 0.47, 0.55, t, 0xe8dcc0);
    k.box('shop', s * 0.255, -0.275, t - 0.004, 0.46, 0.54, 0.002, 0xfaf4e4);
    for (let i = 0; i < 6; i++) k.box('shop', s * 0.25 - (i === 5 ? 0.08 : 0), 0.17 - i * 0.07, t, i === 5 ? 0.18 : 0.34, 0.012, 0.002, 0x8a7e6a);
  }, -s * 0.28);
}
function fox(k: Kit): void {
  // Open at the page it has got to.
  for (const s of [-0.4, 0.4]) line(k, s, 0.02);
  k.move(0, -0.2, 0, () => open(k, 0.06, 0.07, 0x7a2a22));
  const R = 0xd8702a;
  k.move(0, 0.24, 0.1, () => {
    blob(k, 0, 0, 0, 0.13, 0.115, 0.1, R);
    k.add('shop', new THREE.ConeGeometry(0.06, 0.17, 8).rotateX(Math.PI / 2 + 0.35).translate(0, -0.035, 0.13), 0xf6ead8, lit);
    k.ball('shop', 0, -0.065, 0.215, 0.02, 0x17110c, 1, 6);
    for (const s of [-1, 1]) {
      k.add('shop', new THREE.ConeGeometry(0.05, 0.13, 5).rotateZ(-s * 0.25).translate(s * 0.085, 0.13, 0), R, lit);
      k.ball('shop', s * 0.05, 0.02, 0.09, 0.014, 0x17110c, 1, 5);
      k.add('shop', new THREE.TorusGeometry(0.036, 0.006, 4, 12).translate(s * 0.05, 0.018, 0.108), GILT);
      blob(k, s * 0.2, -0.13, 0.02, 0.04, 0.035, 0.05, 0x3a2018);
    }
  });
}
function lastChapter(k: Kit): void {
  for (const s of [-0.4, 0.4]) line(k, s, 0.25);
  open(k, 0.17, 0.012, 0x1f3a5a);
  k.box('shop', 0.03, -0.4, 0.05, 0.05, 0.5, 0.004, 0xb8262a);
}
function ink(k: Kit): void {
  for (const s of [-0.2, 0.2]) line(k, s, 0);
  k.box('shop', 0, -0.4, 0, 0.44, 0.34, 0.3, 0x1c2a5a, 0.04);
  k.tube('shop', 0, -0.07, 0, 0.12, 0.1, 0.09, 0x2a3a74, 14);
  k.tube('shop', 0, 0.02, 0, 0.13, 0.13, 0.035, GILT, 14);
  k.box('shop', 0, -0.32, 0.152, 0.32, 0.18, 0.004, 0xf4ecd8);
  k.box('shop', 0, -0.25, 0.155, 0.2, 0.014, 0.002, 0x1c2a5a);
  // The quill in it.
  k.rod('shop', [0, 0.0, 0], [0.34, 0.6, 0.02], 0.012, 0xf2ece0, 5);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const t = 0.3 + i * 0.115;
    const w = [0.07, 0.12, 0.14, 0.13, 0.1, 0.06][i]!;
    const at = (u: number, d: number): P => [0.34 * u - s * d * 0.87, 0.6 * u + s * d * 0.49 + d * 0.5, 0.03];
    k.poly('shop', [at(t, 0), at(Math.min(1, t + 0.115), 0), at(Math.min(1, t + 0.115), w * 0.92), at(t, w)], i % 2 ? 0xf6f2ea : 0xe4dfd2);
  }
}

// --- Tailors.
function needle(k: Kit): void {
  for (const s of [-0.34, 0.34]) line(k, s, 0.1);
  k.move(0, 0, 0, () => {
    k.rod('shop', [-0.62, 0, 0], [0.42, 0, 0], 0.02, 0xc8d0d8, 6);
    k.add('shop', new THREE.ConeGeometry(0.02, 0.14, 6).rotateZ(Math.PI / 2).translate(-0.69, 0, 0), 0xe4eaf0, lit);
    k.add('shop', new THREE.TorusGeometry(0.05, 0.014, 5, 14).scale(1.9, 1, 1).translate(0.51, 0, 0), 0xc8d0d8, lit);
  }, 0, 0, 0.3);
  const at: P[] = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14;
    return [0.49 - t * 0.95 + Math.sin(t * 9) * 0.1, 0.18 - t * 0.5 + Math.cos(t * 9) * 0.12 - 0.12, 0.06 * Math.sin(t * 6)];
  });
  tubes(k, at, 0.011, 0xb8262a, 'shop');
}
function trousers(k: Kit, x: number, top: number, s: number, c: number): void {
  k.rod('shop', [x - 0.17 * s, top, 0], [x + 0.17 * s, top, 0], 0.012, 0x8a5a30, 5);
  k.rod('shop', [x, top, 0], [x, 0.7, 0], 0.006, 0x4a4a48, 4);
  const L = 0.86 * s;
  for (const e of [-1, 1]) {
    k.poly('shop', [[x + e * 0.012, top - 0.24 * s, 0.03], [x + e * 0.17 * s, top - 0.02, 0.03], [x + e * 0.15 * s, top - L, 0.03], [x + e * 0.035 * s, top - L, 0.03]], c);
    k.poly('shop', [[x, top - 0.02, 0.03], [x + e * 0.17 * s, top - 0.02, 0.03], [x + e * 0.012, top - 0.24 * s, 0.03], [x, top - 0.24 * s, 0.03]], c);
    k.rod('shop', [x + e * 0.1 * s, top - 0.1 * s, 0.034], [x + e * 0.095 * s, top - L, 0.034], 0.004, 0xf0ece0, 3);
  }
  k.box('shop', x, top - 0.055 * s, 0.034, 0.34 * s, 0.05 * s, 0.006, 0x1a1a1e);
}
const inseam = (k: Kit): void => {
  trousers(k, -0.2, 0.36, 1.0, 0xb89868);
  trousers(k, 0.26, 0.36, 0.5, 0xb89868);
};
function dried(k: Kit): void {
  // On a line, by the shoulders, dripping no longer.
  for (const s of [-1, 1]) k.rod('shop', [s * 0.86, 0.3, 0], [s * 0.86, 0.72, 0], 0.006, 0x4a4a48, 4);
  k.rod('shop', [-0.86, 0.3, 0], [0.86, 0.3, 0], 0.008, 0xf0ece0, 4);
  for (const [x, c] of [[-0.54, 0x3a4a6a], [0, 0x6a5a48], [0.54, 0x4a5a50]] as const) {
    k.poly('shop', [[x - 0.15, 0.27, 0.01], [x + 0.15, 0.27, 0.01], [x + 0.17, -0.24, 0.01], [x - 0.17, -0.24, 0.01]], c);
    for (const e of [-1, 1]) {
      k.poly('shop', [[x + e * 0.15, 0.27, 0.008], [x + e * 0.245, -0.12, 0.008], [x + e * 0.185, -0.16, 0.008], [x + e * 0.13, 0.06, 0.008]], new THREE.Color(c).multiplyScalar(0.8).getHex());
      k.poly('shop', [[x + e * 0.055, 0.27, 0.016], [x + e * 0.1, 0.13, 0.016], [x, 0.0, 0.016]], new THREE.Color(c).multiplyScalar(1.3).getHex());
      k.box('shop', x + e * 0.12, 0.25, 0.01, 0.022, 0.08, 0.025, 0xd8b078);
    }
    k.poly('shop', [[x - 0.055, 0.27, 0.014], [x + 0.055, 0.27, 0.014], [x, 0.0, 0.014]], 0xf4f1e8);
    for (const y of [-0.04, -0.11]) k.ball('shop', x, y, 0.016, 0.012, 0x17110c, 1, 5);
  }
}

// --- Hotels.
function bell(k: Kit): void {
  line(k, 0, 0.28);
  k.add('shop', new THREE.SphereGeometry(0.3, k.lean ? 14 : 22, 7, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -0.12, 0), GILT, lit);
  k.tube('shop', 0, -0.2, 0, 0.36, 0.36, 0.05, 0x3a1c14, 20);
  k.tube('shop', 0, -0.15, 0, 0.31, 0.31, 0.03, 0xb88a30, 20);
  k.tube('shop', 0, 0.17, 0, 0.035, 0.035, 0.07, 0xb88a30, 8);
  k.tube('shop', 0, 0.24, 0, 0.06, 0.06, 0.03, GILT, 10);
}
function key(k: Kit): void {
  for (const x of [-0.42, 0.32]) line(k, x, x < 0 ? 0.2 : 0.02);
  k.add('shop', new THREE.TorusGeometry(0.17, 0.035, 6, k.lean ? 16 : 24).translate(-0.42, 0, 0), GILT, lit);
  k.rod('shop', [-0.24, 0, 0], [0.5, 0, 0], 0.03, GILT, 8);
  for (const [x, h] of [[0.32, 0.15], [0.42, 0.2], [0.49, 0.13]] as const) k.box('shop', x, -h, 0, 0.05, h, 0.03, 0xc49a3c);
  // Its fob: larger than the room.
  k.rod('shop', [-0.42, -0.2, 0], [-0.42, -0.28, 0], 0.01, 0x8a8a8e, 4);
  k.box('shop', -0.42, -0.52, 0, 0.2, 0.25, 0.04, 0x8a1c22, 0.015);
  k.box('shop', -0.42, -0.45, 0.022, 0.12, 0.12, 0.003, 0xf4ecd8);
}
function breakfast(k: Kit): void {
  // An egg, on a plate, tilted so that it may be seen what is not included.
  for (const s of [-0.36, 0.36]) line(k, s, 0.12);
  disc(k, 0, 0, 0, 0.48, 0.44, 0xd8dde2);
  disc(k, 0, 0, 0.006, 0.46, 0.42, 0xfafafa);
  disc(k, 0, 0, 0.01, 0.34, 0.31, 0xe6eaee);
  disc(k, 0, 0, 0.013, 0.32, 0.29, 0xf6f8fa);
  for (const [x, y, r] of [[-0.09, 0.05, 0.14], [0.0, 0.1, 0.12], [-0.05, -0.04, 0.13], [-0.16, 0.0, 0.1]] as const) disc(k, x, y, 0.018 + r * 0.01, r, r * 0.9, 0xffffff);
  k.add('shop', new THREE.SphereGeometry(0.075, 12, 6).scale(1, 1, 0.5).translate(-0.07, 0.035, 0.03), 0xf2a81c, lit);
  for (const [x, a] of [[0.12, 0.3], [0.18, 0.3]] as const) k.move(x, -0.08, 0.03, () => k.rod('shop', [0, -0.13, 0], [0, 0.1, 0], 0.028, 0xa85a30, 7), 0, 0, a);
  blob(k, -0.12, -0.17, 0.03, 0.075, 0.045, 0.02, 0xd8402a);
}

// --- Chicken.
function drumstick(k: Kit, tilt: number): void {
  k.move(0, 0, 0, () => {
    const pts = [[0.02, -0.12], [0.1, -0.1], [0.19, 0.02], [0.2, 0.14], [0.14, 0.26], [0.03, 0.31]].map(([r, y]) => new THREE.Vector2(r, y));
    k.add('shop', new THREE.LatheGeometry(pts, k.lean ? 10 : 16), 0xc8782a, lit);
    k.rod('shop', [0, -0.1, 0], [0, -0.34, 0], 0.035, 0xf6eede, 7);
    for (const s of [-1, 1]) k.ball('shop', s * 0.035, -0.36, 0, 0.05, 0xf6eede, 1, 6);
  }, 0, 0, tilt);
}
function society(k: Kit): void {
  line(k, 0, 0.55);
  drumstick(k, 0);
  // Received everywhere: a top hat and an eyeglass.
  k.tube('shop', 0, 0.28, 0, 0.17, 0.17, 0.02, 0x17171a, 14);
  k.tube('shop', 0, 0.3, 0, 0.11, 0.12, 0.2, 0x1c1c20, 14);
  k.tube('shop', 0, 0.305, 0, 0.113, 0.113, 0.04, 0xb8262a, 14, true);
  k.add('shop', new THREE.TorusGeometry(0.055, 0.009, 5, 14).translate(0.07, 0.14, 0.2), GILT);
  for (const s of [-1, 1]) k.ball('shop', s * 0.07, 0.14, 0.185, 0.02, 0x17110c, 1, 6);
  k.rod('shop', [0.12, 0.12, 0.2], [0.17, -0.08, 0.14], 0.004, GILT, 3);
}
function cluck(k: Kit): void {
  line(k, 0, 0.18);
  const W = 0xfaf4e6;
  blob(k, 0, -0.04, 0, 0.3, 0.22, 0.2, W);
  blob(k, 0.26, 0.16, 0, 0.11, 0.17, 0.1, W);
  blob(k, 0.28, 0.27, 0, 0.1, 0.1, 0.095, W);
  for (const [y, a] of [[0.12, 0.5], [0.06, 0.2], [0.0, -0.1]] as const) blob(k, -0.32, y, 0, 0.16, 0.05, 0.06, 0xe8dcc4, -a);
  blob(k, -0.04, -0.02, 0.18, 0.17, 0.11, 0.04, 0xe8dcc4, 0.15);
  for (const [x, r] of [[0.21, 0.035], [0.27, 0.045], [0.33, 0.035]] as const) k.ball('shop', x, 0.375, 0, r, 0xd8261e, 1.2, 6);
  k.add('shop', new THREE.ConeGeometry(0.035, 0.1, 6).rotateZ(-Math.PI / 2).translate(0.42, 0.26, 0), 0xf0a020, lit);
  k.ball('shop', 0.38, 0.19, 0, 0.03, 0xd8261e, 1.3, 6);
  k.ball('shop', 0.32, 0.29, 0.085, 0.016, 0x17110c, 1, 5);
  for (const x of [-0.06, 0.08]) k.rod('shop', [x, -0.22, 0], [x, -0.4, 0], 0.014, 0xf0a020, 5);
  for (const x of [-0.06, 0.08]) for (const a of [-0.05, 0.05]) k.rod('shop', [x, -0.4, 0], [x + a, -0.41, 0.05], 0.01, 0xf0a020, 4);
}
function hotBox(k: Kit): void {
  for (const s of [-0.22, 0.22]) line(k, s, -0.02);
  k.box('shop', 0, -0.44, 0, 0.6, 0.4, 0.36, 0xf4f0e6);
  for (let i = 0; i < 3; i++) k.box('shop', -0.2 + i * 0.2, -0.439, 0.002, 0.1, 0.398, 0.362, 0xd0261e);
  for (const [x, h, r] of [[-0.18, 0.3, 0.1], [0, 0.46, 0.14], [0.18, 0.32, 0.1]] as const) {
    k.add('bulb', new THREE.ConeGeometry(r, h, 8).translate(x, -0.04 + h / 2, 0), 0xff6a1c);
    k.add('bulb', new THREE.ConeGeometry(r * 0.55, h * 0.6, 7).translate(x, -0.03 + h * 0.3, r * 0.62), 0xffd04a);
  }
}

const EMBLEMS: Readonly<Record<string, Emblem>> = {
  'THE LOW DOOR': { half: 0.34, hang: lowDoor },
  'NO SIGN OUTSIDE': { half: 0.7, hang: noSign },
  'AFTER DARK': { half: 0.54, hang: moon },
  'LANTERN BOOKS': { half: 0.58, wall: 0x5a3a28, hang: lanterns },
  'FOXED PAGES': { half: 0.6, wall: 0x9a6a34, hang: fox },
  'THE LAST CHAPTER': { half: 0.6, wall: 0x4a5a6a, hang: lastChapter },
  'PAPER & INK': { half: 0.5, wall: 0xc8bca4, hang: ink },
  TAILOR: { half: 0.8, hang: needle },
  'INSEAM & SON': { half: 0.44, wall: 0x4a5a6a, hang: inseam },
  'CUT & DRIED': { half: 0.9, wall: 0x5a6a58, hang: dried },
  'HOTEL GRANVILLE': { half: 0.4, wall: 0x8a3a3a, hang: bell },
  'THE WARDOUR ARMS': { half: 0.64, wall: 0x3a6a5a, hang: key },
  'BREAKFAST EXTRA': { half: 0.5, hang: breakfast },
  'CLUCK YEAH': { half: 0.52, hang: cluck },
  'FRY SOCIETY': { half: 0.26, wall: 0x5a2a4a, hang: society },
  'THE HOT BOX': { half: 0.34, wall: 0xd86a2a, hang: hotBox },
  ...TOKENS,
  ...KEEPSAKES,
  ...PENDANTS,
  ...TRIFLES,
};
let byLook: Map<number, Emblem> | undefined;
export function emblemOf(look: number): Emblem | undefined {
  byLook ??= new Map(Object.entries(EMBLEMS).map(([n, e]) => [lookOf(`sg:${n}`), e]));
  return byLook.get(look);
}

/** Where in a room they hang (none in a shallow one), and half of what each takes. */
export function hungAt(q: Room): { at: number[]; half: number } {
  const e = emblemOf(q.look);
  return e && q.depth >= 1.6 ? { at: spots(q, 3.6, e.half), half: e.half } : { at: [], half: 0 };
}

export function emblem(k: Kit, q: Room): void {
  for (const x of hungAt(q).at) k.move(x, 2.32, -0.8, () => emblemOf(q.look)!.hang(k));
}
