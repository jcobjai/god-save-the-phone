import * as THREE from 'three';
import type { Kit } from './kit';
import { label } from './packets';

/**
 * GFX-MAP, step 581: what a lunch shop keeps in its cabinet: sandwiches in cartons, cut side to the street, so that one sees
 * how little is in them; salads under what they are made of; juices in bottles with their label. Each stands with its foot
 * at (x, y, z), its front to +z; `i` tells one from the next.
 */
const [CARD, INK, CLOTH] = [0xcfa878, 0x3a5248, 0xf2f4f0];
const BREAD = [0xf4e6c4, 0xf4e6c4, 0xb98a56, 0xd8b684] as const;
const GREENS = [0x6a9a3a, 0x86b24a, 0x4f8038] as const;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.66 + 0.24 * Math.max(0, n.y) + 0.22 * Math.max(0, n.z) - 0.12 * n.x;

/** Two halves side by side in a carton, some 0.17 m wide: bread, leaf, `fill`, bread, twice. */
export function wedge(k: Kit, x: number, y: number, z: number, fill: number, i: number): void {
  const [w, h, back] = [0.17, 0.15, 0.13];
  const card = i % 5 === 2 ? INK : CARD;
  const bread = BREAD[i % BREAD.length]!;
  const quad = (a: number, b: number, lo: number, hi: number, out: number, c: number, s = 1): void => k.poly('shop', [[x + a, y + lo, z + out], [x + b, y + lo, z + out], [x + b, y + hi, z + out], [x + a, y + hi, z + out]], new THREE.Color(c).multiplyScalar(s).getHex());
  // The carton: a front with a window in it, a lid that slopes away to the back, two sides.
  quad(-w / 2, w / 2, 0, h, 0, card);
  k.poly('shop', [[x - w / 2, y + h, z], [x + w / 2, y + h, z], [x + w / 2, y + h * 0.35, z - back], [x - w / 2, y + h * 0.35, z - back]], new THREE.Color(card).multiplyScalar(1.12).getHex());
  for (const e of [-1, 1]) k.poly('shop', [[x + (e * w) / 2, y, z], [x + (e * w) / 2, y, z - back], [x + (e * w) / 2, y + h * 0.35, z - back], [x + (e * w) / 2, y + h, z]], new THREE.Color(card).multiplyScalar(e < 0 ? 0.86 : 0.7).getHex());
  const leaf = GREENS[i % GREENS.length]!;
  for (const [n, a] of [[0, -0.076], [1, 0.004]] as const) {
    const [lo, hi] = [0.036, 0.138];
    quad(a, a + 0.072, lo, hi, 0.002, bread, n ? 0.94 : 1);
    // What is between hangs out a little, more of it below.
    k.poly('shop', [[x + a + 0.021, y + lo, z + 0.004], [x + a + 0.052, y + lo, z + 0.004], [x + a + 0.046, y + hi, z + 0.004], [x + a + 0.024, y + hi, z + 0.004]], fill);
    k.poly('shop', [[x + a + 0.017, y + lo, z + 0.005], [x + a + 0.03, y + lo, z + 0.005], [x + a + 0.025, y + hi, z + 0.005], [x + a + 0.02, y + hi, z + 0.005]], leaf);
  }
  quad(-0.05, 0.05, 0.007, 0.029, 0.003, i % 5 === 2 ? 0xd6b060 : CLOTH);
}

/** A bowl heaped with leaves, and on them whatever else there was. */
export function salad(k: Kit, x: number, y: number, z: number, fill: number, i: number): void {
  k.tube('shop', x, y, z, 0.066, 0.09, 0.07, i % 3 ? CLOTH : CARD, 20, true);
  k.add('shop', new THREE.ConeGeometry(0.088, 0.045, 8, 1, true).toNonIndexed().translate(x, y + 0.088, z), GREENS[i % GREENS.length]!, (p, n) => lit(p, n) * (0.8 + 0.4 * Math.abs(Math.sin(p.x * 90 + i))));
  const bits = [fill, 0xd8453a, 0xf2e4b0, 0xe89a3a, 0x7a3a5a, fill];
  bits.forEach((c, n) => {
    const a = n * 1.05 + i * 1.7;
    const R = 0.03 + (n % 3) * 0.018;
    k.move(x + Math.sin(a) * R, y + 0.114 - R * 0.42, z + Math.abs(Math.cos(a)) * R, () => k.add('shop', new THREE.CircleGeometry(0.014 + (n % 2) * 0.005, n % 2 ? 5 : 4), c), 0, -0.7, a);
  });
}

/** Juice, of a colour nobody has asked about: body, shoulder, cap, label. */
const NAMES = [13, 9, 15, 5, 12, 0, 11, 8] as const;
export function juice(k: Kit, x: number, y: number, z: number, color: number, i: number): void {
  const r = 0.036;
  k.add('shop', new THREE.CylinderGeometry(r, r, 0.12, 8, 1, true, Math.PI / 8).toNonIndexed().translate(x, y + 0.06, z), color, lit);
  k.add('shop', new THREE.CylinderGeometry(0.015, r, 0.045, 8, 1, true, Math.PI / 8).toNonIndexed().translate(x, y + 0.1425, z), new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35).getHex(), lit);
  k.tube('shop', x, y + 0.162, z, 0.019, 0.019, 0.022, i % 3 ? INK : CLOTH, 12);
  label(k, NAMES[Math.floor(i / 3) % NAMES.length]!, x, y + 0.06, z + r + 0.001, 0.05, 0.062);
}

/**
 * Step 582: what stands behind the cold glass at a corner shop, by the row: bottles with a waist, cans two high, cartons
 * with a gable. [make, colour, cap or lid, label, how tall]. At most 0.32 m, 0.1 m wide.
 */
const COLD = [
  ['bottle', 0x2a1512, 0xc8322c, 8, 0.29], ['bottle', 0xbfe0ec, 0x2f5a9a, 0, 0.31], ['can', 0xc8322c, 0xc8ccce, 8, 0.115], ['carton', 0xf6f4ec, 0x2f5a9a, 12, 0.24],
  ['bottle', 0xe9c23a, 0x2f7a4a, 9, 0.25], ['can', 0x5ab0c0, 0xc8ccce, 11, 0.115], ['bottle', 0xe8792a, 0xf2efe6, 5, 0.29], ['carton', 0xf0a03a, 0x2f7a4a, 13, 0.24],
  ['bottle', 0xc98a3a, 0x3a2416, 15, 0.23], ['can', 0xe9b52a, 0xc8ccce, 9, 0.115],
] as const;
export const DRINKS = COLD.length;
export function drink(k: Kit, which: number, x: number, y: number, z: number): void {
  const [make, color, top, name, h] = COLD[((which % DRINKS) + DRINKS) % DRINKS]!;
  if (make === 'can') {
    for (const up of [0, h + 0.004]) {
      k.tube('shop', x, y + up, z, 0.034, 0.034, h, color, 14, true);
      k.add('shop', new THREE.CircleGeometry(0.031, 6).rotateX(-Math.PI / 2).translate(x, y + up + h, z), top);
      k.fine(() => label(k, name, x, y + up + 0.025, z + 0.0345, 0.05, 0.07));
    }
    return;
  }
  if (make === 'carton') {
    const [w, body] = [0.078, h * 0.78];
    k.box('shop', x, y, z, w, body, 0.07, color, 0, lit);
    // The gable, pinched along the top, and its cap.
    for (const s of [-1, 1]) k.poly('shop', [[x - w / 2, y + body, z + s * 0.035], [x + w / 2, y + body, z + s * 0.035], [x + w / 2, y + h * 0.95, z], [x - w / 2, y + h * 0.95, z]], new THREE.Color(color).multiplyScalar(s > 0 ? 0.94 : 0.6).getHex());
    k.poly('shop', [[x - w / 2, y + h * 0.94, z], [x + w / 2, y + h * 0.94, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], color);
    k.poly('shop', [[x - w / 2, y, z + 0.0355], [x + w / 2, y, z + 0.0355], [x + w / 2, y + h * 0.2, z + 0.0355], [x - w / 2, y + h * 0.2, z + 0.0355]], top);
    k.fine(() => label(k, name, x, y + h * 0.24, z + 0.036, 0.066, h * 0.48));
    return;
  }
  const part = (r0: number, r1: number, lo: number, hi: number, c: number): void => k.add('shop', new THREE.CylinderGeometry(r1, r0, (hi - lo) * h, 7, 1, true, Math.PI / 7).toNonIndexed().translate(x, y + ((lo + hi) / 2) * h, z), c, lit);
  part(0.036, 0.036, 0, 0.56, color);
  part(0.036, 0.014, 0.56, 0.9, color);
  part(0.017, 0.017, 0.9, 1, top);
  k.add('shop', new THREE.CircleGeometry(0.017, 5).rotateX(-Math.PI / 2).translate(x, y + h, z), top);
  k.fine(() => label(k, name, x, y + h * 0.2, z + 0.0365, 0.054, h * 0.3));
}
