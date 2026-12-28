import * as THREE from 'three';
import { lookOf } from './dining';
import type { Kit } from './kit';
import { type Room, spots } from './taproom';
import { tools } from './trades';

const GILT = 0xd6b060;

/**
 * GFX-MAP, step 428: a theatre's foyer. By the theatre's name its colours; by the front, what is on show in the window:
 * the robe and crown somebody wore, the drinks for the interval, a model of the stage, or its awards.
 */
export interface Foyer { wall: number; floor: number; cloth: number; door: number }
/** Crimson, bottle green, midnight blue, plum, and gold damask. */
export const FOYERS: readonly Foyer[] = [
  { wall: 0x7a1c22, floor: 0x7a1c22, cloth: 0xa8232c, door: 0x6a141c },
  { wall: 0x1f4a3c, floor: 0x5c1a22, cloth: 0x8f2430, door: 0x17382e },
  { wall: 0x22365e, floor: 0x26304e, cloth: 0x2f4f8e, door: 0x1a2848 },
  { wall: 0x5a2a4e, floor: 0x4a1f3e, cloth: 0x8a3a72, door: 0x44203c },
  { wall: 0xb08a48, floor: 0x7a1c22, cloth: 0xa8232c, door: 0x6a141c },
];
export const foyerOf = (look: number): number => (look >>> 18) % FOYERS.length;

/** Step 462: a theatre's colours by its name: its `door` is what the woodwork, the canopy and the blade up the wall outside are painted. */
export const coloursOf = (name: string): Foyer => FOYERS[foyerOf(lookOf(`sg:${name}`))]!;

export const SHOWN = ['robe', 'drinks', 'stage', 'awards', 'popcorn', 'projector', 'seats'] as const;
let pictures: number | undefined;
/** Step 442: which of them a house has: what belongs to plays, or to pictures. (As many of each, so that a front's dice fall as they did.) */
export const showsOf = (look: number): readonly number[] => (look === (pictures ??= lookOf('sg:CROWN PICTURE HOUSE')) ? [4, 5, 6, 3] : [0, 1, 2, 3]);
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.7 + 0.22 * n.y + 0.22 * Math.max(0, n.z);

/** Puts it by the glass; gives back where (x), or nothing where there is no room for it. */
export function shown(k: Kit, q: Room, kind: number, cloth: number): number | undefined {
  const { box, r } = tools(k, q);
  const places = spots(q, 1.5, 0.72);
  const mid = (q.d0 + q.d1) / 2;
  const x = places.sort((a, b) => Math.abs(b - mid) - Math.abs(a - mid))[0];
  if (x === undefined || q.depth < 1.3) return undefined;
  const z = -0.62;
  const what = SHOWN[kind]!;
  const lathe = (px: number, y: number, pz: number, pts: readonly (readonly [number, number])[], c: number, seg = 18): void =>
    k.add('shop', new THREE.LatheGeometry(pts.map(([R, h]) => new THREE.Vector2(R, h)), k.lean ? 10 : seg).translate(px, y, pz), c, lit);
  if (what === 'robe') {
    box(x, 0, z, 1.1, 0.3, 0.76, 0x2a1a14);
    box(x, 0.3, z, 1.16, 0.04, 0.8, GILT);
    // A robe on its stand, trimmed with ermine, and a crown over it where the head would be.
    k.add('shop', (() => {
      const g = new THREE.CylinderGeometry(0.17, 0.4, 1.02, k.lean ? 16 : 36, 4, true);
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const [a, low] = [Math.atan2(p.getZ(i), p.getX(i)), 0.5 - p.getY(i) / 1.02];
        const f = 1 + Math.sin(a * 9) * 0.07 * low;
        p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f * 0.8);
      }
      g.computeVertexNormals();
      return g.translate(x, 0.87, z);
    })(), cloth, lit);
    lathe(x, 1.32, z, [[0.2, 0], [0.24, 0.04], [0.2, 0.12], [0.08, 0.2], [0.05, 0.22]], 0xf4f0e6);
    for (const s of [-1, 1]) k.rod('shop', [x + s * 0.03, 1.36, z + 0.17], [x + s * 0.06, 0.38, z + 0.33], 0.045, 0xf4f0e6, 7);
    k.fine(() => { for (let i = 0; i < 7; i++) for (const s of [-1, 1]) box(x + s * (0.036 + i * 0.004), 1.24 - i * 0.13, z + 0.232 + i * 0.0215, 0.012, 0.035, 0.012, 0x17130f); });
    k.rod('shop', [x, 1.5, z], [x, 1.62, z], 0.02, 0x3a2a1e, 6);
    k.ball('shop', x, 1.68, z, 0.085, cloth, 0.8, 10);
    k.tube('shop', x, 1.6, z, 0.108, 0.105, 0.06, GILT, 18, true);
    for (let i = 0; i < 8; i++) {
      const [c, s] = [Math.cos(i * 0.7854), Math.sin(i * 0.7854)];
      k.add('shop', new THREE.ConeGeometry(0.03, 0.09, 5).translate(x + c * 0.1, 1.7, z + s * 0.1), GILT, lit);
      k.ball('shop', x + c * 0.107, 1.63, z + s * 0.107, 0.012, i % 2 ? 0xb8262a : 0x2f7f86, 1, 6);
    }
  } else if (what === 'drinks') {
    // Ordered for the interval: a pyramid of glasses poured out, on a cloth, and a tray of tubs.
    box(x, 0, z, 1.24, 0.86, 0.52, 0xf2ece0);
    box(x, 0.86, z, 1.3, 0.03, 0.58, GILT);
    k.fine(() => { for (let i = 0; i < 12; i++) box(x - 0.572 + i * 0.104, 0, z + 0.262, 0.03, 0.84, 0.01, 0xdcd4c4); });
    const drink = [0xe8c25a, 0xb8323e, 0xf0e2b0][r.int(3)]!;
    for (let t = 0; t < 4; t++) {
      const n = 4 - t;
      for (let i = 0; i < n; i++) for (let j = 0; j < (t ? 1 : 2); j++) {
        const [gx, gy, gz] = [x - 0.22 + (i - (n - 1) / 2) * 0.13, 0.89 + t * 0.16, z + (t ? 0 : (j - 0.5) * 0.14)];
        k.tube('shop', gx, gy, gz, 0.035, 0.035, 0.006, 0xe8ecee, 8);
        k.tube('shop', gx, gy, gz, 0.006, 0.006, 0.07, 0xe8ecee, 5);
        k.tube('shop', gx, gy + 0.07, gz, 0.036, 0.02, 0.06, drink, 9);
        k.tube('glassware', gx, gy + 0.07, gz, 0.041, 0.022, 0.085, 0xffffff, 9, true);
      }
      if (t) box(x - 0.22, 0.875 + t * 0.16, z, n * 0.13 + 0.06, 0.008, t === 1 ? 0.34 : 0.16, 0xc8ccd0);
    }
    box(x + 0.36, 0.89, z, 0.44, 0.02, 0.36, 0x7a1c22);
    for (let i = 0; i < 9; i++) {
      const [tx, tz] = [x + 0.23 + (i % 3) * 0.13, z - 0.11 + Math.floor(i / 3) * 0.11];
      k.tube('shop', tx, 0.91, tz, 0.046, 0.036, 0.055, [0xf2efe6, 0xf0a8b8, 0x8a5a3c][i % 3]!, 10);
      k.ball('shop', tx, 0.965, tz, 0.038, [0xf6ecc8, 0xe88aa0, 0x5a3420][i % 3]!, 0.6, 8);
    }
  } else if (what === 'stage') {
    // The stage in little, lit, its curtain half up: a street, two houses, and nobody in it but a telephone box.
    box(x, 0, z, 1.2, 0.7, 0.6, 0x3a2016);
    box(x, 0.7, z, 1.28, 0.05, 0.66, GILT);
    const y = 0.75;
    box(x, y, z - 0.26, 1.16, 0.86, 0.02, 0x9cc4d8);
    k.box('bulb', x - 0.25, y + 0.5, z - 0.245, 0.13, 0.13, 0.004, 0xfff0c0);
    box(x, y, z, 1.16, 0.05, 0.52, 0x8a6238);
    for (const [hx, hw, hh, c] of [[-0.36, 0.3, 0.5, 0xb8644a], [0.33, 0.36, 0.42, 0xd8c49a]] as const) {
      box(x + hx, y + 0.05, z - 0.16, hw, hh, 0.05, c);
      for (let i = 0; i < 6; i++) box(x + hx + ((i % 3) - 1) * hw * 0.29, y + 0.17 + Math.floor(i / 3) * 0.15, z - 0.132, hw * 0.17, 0.09, 0.006, i % 4 ? 0x2a3440 : 0xffe0a0);
      box(x + hx, y + 0.05 + hh, z - 0.16, hw + 0.03, 0.02, 0.07, 0x5a5048);
    }
    box(x + 0.02, y + 0.05, z - 0.02, 0.085, 0.24, 0.085, 0xc0242a);
    box(x + 0.02, y + 0.09, z + 0.024, 0.055, 0.15, 0.004, 0xffe8b8);
    box(x + 0.02, y + 0.29, z - 0.02, 0.1, 0.02, 0.1, 0x9a1a20);
    // The arch, its curtain in swags, and the footlights.
    for (const s of [-1, 1]) {
      box(x + s * 0.56, y, z + 0.24, 0.1, 0.92, 0.08, GILT);
      for (let i = 0; i < 4; i++) k.tube('shop', x + s * (0.49 - i * 0.045), y + 0.05, z + 0.21, 0.024, 0.032, 0.78, i % 2 ? cloth : 0x6a141c, 7);
    }
    box(x, y + 0.86, z + 0.24, 1.22, 0.14, 0.09, GILT);
    for (let i = 0; i < 5; i++) k.add('shop', new THREE.CircleGeometry(0.125, 10, Math.PI, Math.PI).translate(x - 0.44 + i * 0.22, y + 0.87, z + 0.29), i % 2 ? cloth : 0x8a1c24);
    k.ball('shop', x, y + 1.02, z + 0.24, 0.05, GILT, 1, 9);
    for (let i = 0; i < 9; i++) k.ball('bulb', x - 0.4 + i * 0.1, y + 0.065, z + 0.235, 0.014, 0xffe0a0, 1, 5);
  } else if (what === 'popcorn') {
    // The cart: a lit case half full, the pan it comes out of, and what it is sold in, which is larger than anybody needs.
    for (const s of [-1, 1]) {
      k.move(x + s * 0.3, 0.22, z + 0.3, () => {
        k.add('shop', new THREE.TorusGeometry(0.2, 0.018, 5, k.lean ? 14 : 22), GILT);
        for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4; k.rod('shop', [-Math.cos(a) * 0.2, -Math.sin(a) * 0.2, 0], [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0], 0.008, GILT, 4); }
      });
      for (const e of [-1, 1]) k.rod('shop', [x + s * 0.36, 0.84, z + e * 0.21], [x + s * 0.36, 1.5, z + e * 0.21], 0.016, GILT, 5);
    }
    box(x, 0.24, z, 0.8, 0.6, 0.5, 0xb8202a, 0.02);
    box(x, 0.32, z + 0.252, 0.66, 0.42, 0.006, 0xf4e6c0);
    k.poly('shop', [[x - 0.14, 0.42, z + 0.258], [x + 0.14, 0.42, z + 0.258], [x + 0.2, 0.62, z + 0.258], [x + 0.07, 0.53, z + 0.258], [x, 0.66, z + 0.258], [x - 0.07, 0.53, z + 0.258], [x - 0.2, 0.62, z + 0.258]], 0xb8202a);
    k.box('bulb', x, 0.85, z - 0.2, 0.7, 0.63, 0.006, 0xffd890);
    for (let i = 0; i < 46; i++) {
      const [a, b] = [r.next() * 2 - 1, r.next() * 2 - 1];
      k.add('shop', new THREE.IcosahedronGeometry(0.036, 0).translate(x + a * 0.31, 0.88 + r.next() * 0.16 * (1 - a * a * 0.6), z + b * 0.16), i % 5 ? 0xfdf2cc : 0xf4d078);
    }
    k.tube('shop', x, 1.24, z, 0.12, 0.09, 0.13, 0xb8bcc0, 14);
    k.rod('shop', [x, 1.37, z], [x, 1.5, z], 0.014, 0xb8bcc0, 5);
    box(x, 1.5, z, 0.84, 0.05, 0.54, GILT, 0.01);
    for (let i = 0; i < 8; i++) k.poly('shop', [[x - 0.44 + i * 0.11, 1.55, z + 0.29], [x - 0.33 + i * 0.11, 1.55, z + 0.29], [x - 0.33 + i * 0.11, 1.74, z + 0.06], [x - 0.44 + i * 0.11, 1.74, z + 0.06]], i % 2 ? 0xf4e6c0 : 0xb8202a);
    box(x, 1.55, z - 0.08, 0.88, 0.19, 0.28, 0xb8202a);
    for (const [s, h] of [[-1, 0.26], [1, 0.4]] as const) {
      const px = x + s * 0.56;
      k.tube('shop', px, 0, z, 0.13, 0.13, 0.5, 0x2a1a14, 12);
      k.tube('shop', px, 0.5, z, 0.075 + h * 0.12, 0.06 + h * 0.08, h, 0xf4ecd8, 12);
      for (let i = 0; i < 4; i++) k.rod('shop', [px - 0.05 + i * 0.034, 0.51, z + 0.062 + h * 0.08], [px - 0.06 + i * 0.04, 0.49 + h, z + 0.068 + h * 0.12], 0.008, 0xb8202a, 4);
      for (let i = 0; i < 9; i++) k.add('shop', new THREE.IcosahedronGeometry(0.04, 0).translate(px + Math.cos(i * 2.4) * 0.06, 0.52 + h + (i % 3) * 0.025, z + Math.sin(i * 2.4) * 0.06), 0xfdf2cc);
    }
  } else if (what === 'projector') {
    // The one it opened with, on its iron foot, still going round, with nothing on it.
    const IRON = 0x24282c;
    box(x, 0, z, 1.1, 0.16, 0.62, 0x3a2016);
    k.tube('shop', x, 0.16, z, 0.09, 0.2, 0.5, IRON, 12);
    box(x, 0.66, z, 0.5, 0.05, 0.3, IRON);
    box(x - 0.02, 0.71, z, 0.4, 0.36, 0.22, 0x3a4248, 0.02);
    box(x - 0.36, 0.74, z, 0.28, 0.3, 0.26, IRON, 0.02);
    k.tube('shop', x - 0.36, 1.04, z, 0.05, 0.05, 0.24, IRON, 10);
    k.rod('shop', [x + 0.18, 0.9, z], [x + 0.38, 0.9, z], 0.06, GILT, 12);
    k.rod('shop', [x + 0.38, 0.9, z], [x + 0.44, 0.9, z], 0.075, 0x17191c, 12);
    k.box('bulb', x + 0.442, 0.86, z - 0.04, 0.004, 0.08, 0.08, 0xfff2cc);
    for (let i = 0; i < 3; i++) k.ball('shop', x - 0.12 + i * 0.1, 0.8, z + 0.115, 0.018, GILT, 1, 6);
    for (const [dx, y, R] of [[-0.2, 1.42, 0.25], [0.3, 1.28, 0.21]] as const) {
      const [px, pz] = [x + dx, z + 0.02];
      k.rod('shop', [x + dx * 0.4, 1.05, z - 0.03], [px, y, z - 0.03], 0.02, IRON, 6);
      k.add('shop', new THREE.CylinderGeometry(R * 0.96, R * 0.96, 0.03, k.lean ? 18 : 26).rotateX(Math.PI / 2).translate(px, y, pz), 0x4a2c1c, lit);
      k.add('shop', new THREE.TorusGeometry(R, 0.012, 5, k.lean ? 18 : 26).translate(px, y, pz + 0.02), 0xd0d4d8);
      k.turning(px, y, () => {
        for (let i = 0; i < 5; i++) {
          const a = (i * Math.PI * 2) / 5;
          const at = (d: number, t: number): [number, number, number] => [px + Math.cos(a + t) * d, y + Math.sin(a + t) * d, pz + 0.022];
          k.poly('turn', [at(R * 0.2, -0.4), at(R * 0.95, -0.12), at(R * 0.95, 0.12), at(R * 0.2, 0.4)], 0xc8ccd0);
        }
      });
      k.add('shop', new THREE.CircleGeometry(R * 0.2, 12).translate(px, y, pz + 0.026), GILT);
    }
    // Its film, down from one and up to the other.
    k.rod('shop', [x - 0.02, 1.34, z + 0.02], [x + 0.02, 1.07, z + 0.02], 0.008, 0x2a1810, 4);
    k.rod('shop', [x + 0.12, 1.07, z + 0.02], [x + 0.16, 1.18, z + 0.02], 0.008, 0x2a1810, 4);
  } else if (what === 'seats') {
    // The three best in the house. The middle one is kept.
    box(x, 0, z, 1.36, 0.2, 0.78, 0x2a1a14);
    box(x, 0.2, z, 1.4, 0.03, 0.8, GILT);
    for (let i = 0; i < 4; i++) {
      const ax = x - 0.63 + i * 0.42;
      box(ax, 0.23, z - 0.02, 0.05, 0.52, 0.42, 0x3a2016, 0.01);
      box(ax, 0.75, z + 0.02, 0.07, 0.035, 0.46, 0x6a4428, 0.01);
    }
    for (let i = 0; i < 3; i++) {
      const sx = x + (i - 1) * 0.42;
      const own = i === 1;
      k.move(sx, 0.56, z - 0.2, () => {
        k.box('shop', 0, 0, 0, 0.36, 0.72, 0.1, own ? 0x5a2a7a : cloth, 0.04, lit);
        for (const e of own ? [-0.1, 0.1] : [-0.09, 0, 0.09]) k.box('shop', e, 0.06, 0.05, 0.012, 0.6, 0.006, own ? GILT : 0x5a1018);
      }, 0, -0.14);
      // Two are up, as they are when nobody sits in them.
      if (own) {
        box(sx, 0.52, z + 0.04, 0.36, 0.1, 0.4, 0x5a2a7a, 0.04);
        box(sx, 0.62, z + 0.05, 0.27, 0.05, 0.25, 0xf4e6c0, 0.02);
        k.tube('shop', sx, 0.67, z + 0.05, 0.075, 0.07, 0.05, GILT, 12);
        for (let j = 0; j < 6; j++) k.add('shop', new THREE.ConeGeometry(0.02, 0.06, 4).translate(sx + Math.cos(j * 1.047) * 0.068, 0.745, z + 0.05 + Math.sin(j * 1.047) * 0.068), GILT, lit);
      } else k.move(sx, 0.5, z + 0.0, () => k.box('shop', 0, 0, 0, 0.36, 0.36, 0.09, cloth, 0.04, lit), 0, -0.1);
      box(sx, 1.12, z - 0.235, 0.08, 0.05, 0.01, GILT);
    }
    for (const s of [-1, 1]) k.rod('shop', [x + s * 0.21, 0.79, z + 0.24], [x, 0.7, z + 0.26], 0.014, 0xd8b050, 6);
  } else {
    // Its awards: on velvet steps, small gilt figures each holding a telephone up.
    for (let s = 0; s < 3; s++) box(x, 0, z + 0.2 - s * 0.2, 1.2, 0.5 + s * 0.24, 0.2, s % 2 ? 0x5a1018 : 0x6e1620);
    for (let s = 0; s < 3; s++) for (let i = 0; i < 4 - s; i++) {
      const [px, y, pz] = [x + (i - (3 - s) / 2) * 0.28, 0.5 + s * 0.24, z + 0.2 - s * 0.2];
      const g = s === 2 ? 1.35 : 1;
      box(px, y, pz, 0.11, 0.05, 0.11, 0x17130f);
      lathe(px, y + 0.05, pz, [[0.036, 0], [0.028, 0.06 * g], [0.04, 0.1 * g], [0.026, 0.14 * g], [0.044, 0.2 * g], [0.012, 0.225 * g], [0.012, 0.235 * g]], GILT, 10);
      k.ball('shop', px, y + 0.05 + 0.258 * g, pz, 0.024, GILT, 1.15, 8);
      for (const e of [-1, 1]) k.rod('shop', [px + e * 0.036, y + 0.05 + 0.2 * g, pz], [px + e * 0.018, y + 0.05 + 0.325 * g, pz + 0.01], 0.009, GILT, 5);
      box(px, y + 0.05 + 0.315 * g, pz + 0.012, 0.045, 0.085, 0.01, 0x17191c);
      k.box('bulb', px, y + 0.055 + 0.315 * g, pz + 0.018, 0.037, 0.072, 0.002, 0xbfe0ff);
    }
  }
  return x;
}
