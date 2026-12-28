import * as THREE from 'three';
import type { Rng } from '../core/rng';
import type { Kit } from './kit';
import { mannequin } from './mannequin';
import { roundCloth, umbrella } from './scenery';
import { type Room, spots } from './taproom';

const GOLD = 0xd6b060;
const CREAM = 0xf4ede0;
const VELVET = [0x7a1626, 0x1f2c52, 0x1f4a38] as const;
const dim = (c: number, f: number): number => new THREE.Color(c).multiplyScalar(f).getHex();

/** A curtain in folds, `w` wide from `y0` to `y1`, facing +z. */
export function curtain(k: Kit, x: number, y0: number, y1: number, z: number, w: number, c: number): void {
  const n = Math.round(w / 0.055);
  const at = (i: number): [number, number] => [x - w / 2 + (w * i) / n, z + (i % 2 ? 0.03 : 0)];
  for (let i = 0; i < n; i++) {
    const [[a, za], [b, zb]] = [at(i), at(i + 1)];
    k.poly('shop', [[a, y0, za], [b, y0, zb], [b, y1, zb], [a, y1, za]], dim(c, i % 2 ? 0.62 : 1));
  }
}

/** A telephone on a cushion on a dais, a crown hung over it, and a rope to keep people off. */
function enthroned(k: Kit, x: number, q: Room, r: Rng): void {
  const velvet = VELVET[r.int(VELVET.length)]!;
  const b = (px: number, y: number, z: number, w: number, h: number, d: number, c: number, e = 0): void => k.box('shop', x + px, y, z, w, h, d, c, e, q.shade);
  curtain(k, x, 0.02, 2.5, -1.12, 1.24, velvet);
  k.rod('shop', [x - 0.66, 2.52, -1.09], [x + 0.66, 2.52, -1.09], 0.018, GOLD, 8);
  for (const e of [-0.67, 0.67]) k.ball('shop', x + e, 2.52, -1.09, 0.04, GOLD, 1, 8);
  [[1.0, 0.62], [0.74, 0.5], [0.46, 0.4]].forEach(([w, d], i) => {
    b(0, i * 0.24, -0.68, w!, 0.24, d!, i % 2 ? CREAM : dim(velvet, 0.9), 0.008);
    b(0, i * 0.24 + 0.215, -0.68, w! + 0.015, 0.02, d! + 0.015, GOLD);
  });
  // The cushion, its tassels, and what it is all for.
  k.ball('shop', x, 0.8, -0.68, 0.2, CREAM, 0.38, 14);
  for (const [e, f] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.ball('shop', x + e * 0.15, 0.775, -0.68 + f * 0.13, 0.026, GOLD, 1.2, 6);
  k.move(x, 0.86, -0.7, () => {
    k.box('shop', 0, 0, 0, 0.125, 0.25, 0.016, 0x18181c, 0.012);
    k.box('bulb', 0, 0.014, 0.0085, 0.108, 0.222, 0.002, 0x9fd4ee);
  }, 0, -0.16);
  // The crown: a band, points with a pearl on each, two arches and a ball where they meet.
  for (const e of [-0.19, 0.19]) k.rod('shop', [x + e, 1.66, -0.7], [x + e * 0.4, 2.85, -0.7], 0.003, GOLD, 4);
  k.move(x, 1.46, -0.7, () => {
    k.tube('shop', 0, 0, 0, 0.1958, 0.2102, 0.1015, GOLD, 24);
    k.ball('shop', 0, 0.1015, 0, 0.1769, dim(velvet, 1.1), 0.85, 14);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const [px, pz] = [Math.cos(a) * 0.2117, Math.sin(a) * 0.2117];
      k.rod('shop', [px, 0.087, pz], [px * 1.05, 0.2175, pz * 1.05], 0.0174, GOLD, 5);
      k.ball('shop', px * 1.06, 0.2392, pz * 1.06, 0.0232, 0xf6f2e8, 1, 6);
      k.ball('shop', px, 0.0508, pz, 0.0203, i % 2 ? 0xb8202c : 0x2458b0, 1, 6);
    }
    for (const a of [0, Math.PI / 2]) k.add('shop', new THREE.TorusGeometry(0.203, 0.0159, 5, 12, Math.PI).scale(1, 1.05, 1).rotateY(a).translate(0, 0.087, 0), GOLD);
    k.ball('shop', 0, 0.3262, 0, 0.0377, GOLD, 1, 8);
  });
  // Brass posts, and the rope between.
  for (const e of [-0.56, 0.56]) {
    k.tube('shop', x + e, 0, -0.2, 0.085, 0.07, 0.03, GOLD, 14);
    k.tube('shop', x + e, 0.03, -0.2, 0.016, 0.016, 0.72, GOLD, 8);
    k.ball('shop', x + e, 0.78, -0.2, 0.032, GOLD, 1, 8);
  }
  const rope = (i: number): [number, number, number] => [x - 0.56 + (1.12 * i) / 8, 0.72 - 0.2 * (1 - ((i - 4) / 4) ** 2), -0.2];
  for (let i = 0; i < 8; i++) k.rod('shop', rope(i), rope(i + 1), 0.018, velvet, 6);
}

/** Tea for two, neither of whom has come. */
function tea(k: Kit, x: number, _q: Room, r: Rng): void {
  const cloth = [CREAM, 0xc9dbe2, 0xe9c9c6][r.int(3)]!;
  // Step 648: in folds to the floor. (It was a drum.)
  roundCloth(k, x, -0.68, 0.37, 0.72, cloth === CREAM ? VELVET[Math.abs(Math.round(x * 10)) % 3]! : CREAM, cloth);
  k.tube('shop', x, 0.72, -0.68, 0.02, 0.012, 0.34, GOLD, 8);
  const CAKES = [0xe98aa8, 0x5a3018, 0xf6e3c6, 0xc95a4a, 0x9ac96a];
  [[0.78, 0.15], [0.9, 0.12], [1.02, 0.085]].forEach(([y, R], t) => {
    k.tube('shop', x, y!, -0.68, R! * 0.94, R!, 0.012, 0xf7f7f2, 18);
    for (let i = 0; i < 6 - t; i++) {
      const a = (i / (6 - t)) * Math.PI * 2 + t;
      k.tube('shop', x + Math.cos(a) * R! * 0.68, y! + 0.012, -0.68 + Math.sin(a) * R! * 0.68, 0.024, 0.029, 0.034, CAKES[(i + t) % CAKES.length]!, 8);
    }
  });
  k.ball('shop', x + 0.2, 0.79, -0.52, 0.068, 0xf2efe8, 0.85, 12);
  k.ball('shop', x + 0.2, 0.86, -0.52, 0.016, GOLD, 1, 6);
  k.rod('shop', [x + 0.26, 0.77, -0.5], [x + 0.32, 0.83, -0.48], 0.012, 0xf2efe8, 6);
  for (const e of [-1, 1]) {
    k.tube('shop', x + e * 0.26, 0.72, -0.72 + e * 0.06, 0.05, 0.055, 0.008, 0xf2efe8, 12);
    k.tube('shop', x + e * 0.26, 0.728, -0.72 + e * 0.06, 0.02, 0.034, 0.045, 0xf2efe8, 12);
    // A gilt chair, turned to the table.
    k.move(x + e * 0.56, 0.02, -0.72, () => {
      for (const [lx, lz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]] as const) k.rod('shop', [lx, 0, lz], [lx * 0.92, 0.44, lz * 0.92], 0.013, GOLD, 6);
      k.tube('shop', 0, 0.44, 0, 0.17, 0.17, 0.045, VELVET[r.int(1)]!, 16);
      for (const lx of [-0.13, 0.13]) k.rod('shop', [lx, 0.44, 0.14], [lx * 0.9, 0.94, 0.19], 0.012, GOLD, 6);
      k.add('shop', new THREE.TorusGeometry(0.117, 0.012, 5, 10, Math.PI).translate(0, 0.94, 0.19), GOLD);
      k.rod('shop', [-0.12, 0.7, 0.165], [0.12, 0.7, 0.165], 0.01, GOLD, 5);
    }, (e * Math.PI) / 2);
  }
}

/** Everything for going away: trunks, a case on them, a hat box, an umbrella leant against it all. */
function luggage(k: Kit, x: number, q: Room, r: Rng): void {
  const HIDE = [0x7a4a2a, 0x2f4a3f, 0x23304a, 0x9a6a3a, 0x6a2430];
  const first = r.int(HIDE.length);
  const trunk = (px: number, y: number, w: number, h: number, d: number, c: number, turn: number): void =>
    k.move(x + px, y, -0.68, () => {
      k.box('shop', 0, 0, 0, w, h, d, c, 0.012, q.shade);
      for (const e of [-0.3, 0.3]) k.box('shop', e * w, -0.002, 0, 0.035, h + 0.006, d + 0.01, dim(c, 0.55), 0.004);
      k.box('shop', 0, h * 0.7, d / 2 + 0.002, w, 0.012, 0.006, dim(c, 0.5));
      for (const e of [-0.3, 0.3]) k.box('shop', e * w, h * 0.64, d / 2 + 0.008, 0.04, 0.05, 0.012, GOLD);
      k.box('shop', 0, h * 0.44, d / 2 + 0.008, 0.13, 0.025, 0.02, dim(c, 0.45), 0.006);
      for (const e of [-1, 1]) for (const f of [0.02, h - 0.05]) k.box('shop', e * (w / 2 - 0.015), f, d / 2 - 0.015, 0.04, 0.035, 0.04, GOLD, 0.004);
    }, turn);
  trunk(0, 0.02, 0.86, 0.42, 0.44, HIDE[first]!, 0.05);
  trunk(-0.05, 0.446, 0.7, 0.3, 0.36, HIDE[(first + 1) % HIDE.length]!, -0.12);
  trunk(0.03, 0.75, 0.5, 0.17, 0.32, HIDE[(first + 3) % HIDE.length]!, 0.16);
  k.tube('shop', x, 0.93, -0.68, 0.14, 0.14, 0.15, CREAM, 18);
  k.tube('shop', x, 1.05, -0.68, 0.15, 0.15, 0.04, dim(VELVET[0], 1.1), 18);
  k.rod('shop', [x + 0.55, 0.03, -0.42], [x + 0.46, 0.8, -0.5], 0.03, 0x1c1c20, 8);
  k.rod('shop', [x + 0.46, 0.8, -0.5], [x + 0.45, 0.94, -0.515], 0.01, 0x8a5a2a, 6);
}

/** Two or three in evening dress on a step, going nowhere. */
function evening(k: Kit, xs: readonly number[], q: Room, r: Rng): void {
  const SILK = [0x7a1626, 0x1f4a38, 0x23304a, 0xc9a24a, 0x1c1c20, 0xd9b8c0];
  const first = r.int(SILK.length);
  xs.forEach((x, i) => {
    k.box('shop', x, 0, -0.62, 0.66, 0.1, 0.62, CREAM, 0.008, q.shade);
    k.box('shop', x, 0.08, -0.62, 0.675, 0.018, 0.635, GOLD);
    const c = SILK[(first + i) % SILK.length]!;
    const gown = i % 3 !== 1;
    k.move(x, 0.16, -0.62, () => mannequin(k, { top: gown ? c : 0x1c1c20, legs: 0x1c1c20, coat: gown ? 0 : 0.82, pose: (first + i) % 3, gown: gown ? 0.1 : 0, hat: gown ? (i % 2 ? 1 : 0) : 3, bag: gown && i % 2 === 0 ? GOLD : undefined }), (r.next() - 0.5) * 0.6);
  });
}

/** Step 648: rain is expected, but not in here. */
function umbrellas(k: Kit, q: Room, r: Rng): void {
  const PAIRS = [[0x7a1626, 0xc23a48], [0x1f2c52, 0xf2ead8], [0x1f4a38, 0x3f8a68], [0xd8a83a, 0xf2ead8], [0x8a5a8a, 0xc8a0c8], [0x24262a, 0x5a6068]] as const;
  const first = r.int(PAIRS.length);
  spots(q, 0.62, 0.36).forEach((x, i) => {
    const [c, pale] = PAIRS[(first + i) % PAIRS.length]!;
    const y = [2.42, 1.62, 2.12][i % 3]!;
    k.rod('shop', [x, 2.88, -0.72], [x, y, -0.72], 0.003, 0x9a9a9a, 4);
    k.move(x, y, -0.72, () => umbrella(k, 0.34, c, pale, 0x8a5a2a), (i % 5) * 0.3, [0.1, -0.16, 0.2][i % 3]!, [0.14, -0.12, 0.05, -0.2][i % 4]!);
    if (i % 3 !== 1) return;
    // Under the low ones a stand with the rest of them, furled.
    k.tube('shop', x, 0.02, -0.72, 0.13, 0.15, 0.42, dim(GOLD, 0.8), 18, true);
    for (let n = 0; n < 5; n++) {
      const [a, d] = [n * 1.26 + i, PAIRS[(first + n) % PAIRS.length]![0]];
      const [fx, fz] = [Math.cos(a), Math.sin(a)];
      k.rod('shop', [x + fx * 0.05, 0.1, -0.72 + fz * 0.05], [x + fx * 0.12, 0.72, -0.72 + fz * 0.12], 0.026, d, 10);
      k.rod('shop', [x + fx * 0.12, 0.72, -0.72 + fz * 0.12], [x + fx * 0.135, 0.86, -0.72 + fz * 0.135], 0.012, 0x8a5a2a, 8);
    }
  });
}

/** How many ways there are to dress one. */
export const SCENES = 5;

/** GFX-MAP, step 413: the window of a department store, dressed in one of `SCENES` ways, both sides of its door. */
export function showWindow(k: Kit, q: Room, kind: number, r: Rng): void {
  if (kind === 0) return evening(k, spots(q, 0.85, 0.4), q, r);
  if (kind === 4) return umbrellas(k, q, r);
  const [one, step, half] = ([[enthroned, 3.6, 0.72], [tea, 1.7, 0.78], [luggage, 1.35, 0.6]] as const)[kind - 1]!;
  for (const x of spots(q, step, half)) one(k, x, q, r);
}
