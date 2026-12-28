import * as THREE from 'three';
import type { Rng } from '../core/rng';
import { lookOf } from './dining';
import { drape } from './fittings';
import type { Kit } from './kit';
import { HATS, hat } from './millinery';
import type { Room } from './taproom';

/**
 * GFX-MAP, step 438: what department is behind a department store's window: its back wall, on shelves or pegs. A front has one
 * by lot, so that a store a street long has something else every few yards, as they do.
 */
const GILT = 0xd6b060;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.74 + 0.2 * n.y + 0.26 * Math.max(0, n.z);
type Dress = (k: Kit, x0: number, x1: number, back: number, r: Rng) => void;
const row = (x0: number, x1: number, step: number, put: (x: number, i: number) => void): void => {
  const n = Math.floor((x1 - x0) / step);
  for (let i = 0; i < n; i++) put((x0 + x1) / 2 + (i - (n - 1) / 2) * step, i);
};
const board = (k: Kit, x0: number, x1: number, y: number, back: number, c: number, d = 0.26): void => k.box('shop', (x0 + x1) / 2, y - 0.03, back + d / 2 + 0.03, x1 - x0, 0.03, d, c);

const gifts: Dress = (k, x0, x1, back, r) => {
  const BOXES = [0x2c4a3c, 0xf0e6d0, 0xc87a80, 0x23304a, 0xd6b060];
  for (let y = 0.98; y < 2.6; y += 0.5) {
    board(k, x0, x1, y, back, GILT);
    row(x0, x1, 0.34, (x) => {
      const c = BOXES[r.int(5)]!;
      const h = 0.16 + r.next() * 0.18;
      k.box('shop', x, y, back + 0.16, 0.26, h, 0.2, c, 0.01);
      k.box('shop', x, y, back + 0.262, 0.035, h, 0.006, c === GILT ? 0x7a2430 : GILT);
    });
  }
};
const china: Dress = (k, x0, x1, back) => {
  const RIM = [0x2f5aa0, 0xc8a040, 0xa83a4a, 0x3f8a6a];
  for (const [n, y] of [0.98, 1.42, 1.86, 2.3].entries()) {
    board(k, x0, x1, y, back, 0xf6f4ee);
    const c = RIM[n]!;
    if (n % 2 === 0)
      // Plates on edge, a cup before every other.
      row(x0, x1, 0.36, (x, i) => {
        k.move(x, y + 0.155, back + 0.1, () => {
          k.add('shop', new THREE.CircleGeometry(0.155, 12), c);
          k.add('shop', new THREE.CircleGeometry(0.138, 12).translate(0, 0, 0.004), 0xfcfcfa);
          k.add('shop', new THREE.RingGeometry(0.08, 0.09, 10).translate(0, 0, 0.007), c);
        }, 0, -0.16);
        if (i % 2) k.tube('shop', x + 0.18, y, back + 0.2, 0.035, 0.05, 0.075, 0xfafaf6, 9);
      });
    else
      row(x0, x1, 0.46, (x) => {
        // A pot, and its lid.
        k.add('shop', new THREE.SphereGeometry(0.1, 7, 6, 0, Math.PI).scale(1, 0.85, 1).translate(x, y + 0.085, back + 0.16), 0xfafaf6, lit);
        k.tube('shop', x, y + 0.155, back + 0.16, 0.055, 0.02, 0.03, c, 8);
        k.rod('shop', [x + 0.08, y + 0.07, back + 0.16], [x + 0.17, y + 0.15, back + 0.17], 0.014, 0xf4f4ee, 5);
        k.add('shop', new THREE.TorusGeometry(0.05, 0.01, 3, 7, Math.PI).rotateZ(Math.PI / 2).translate(x - 0.09, y + 0.09, back + 0.16), c);
      });
  }
};
const hats: Dress = (k, x0, x1, back, r) => {
  const C = [0xc8323a, 0x1c1c22, 0xe8d8b0, 0x2f5a7a, 0xe0a0b0, 0x3f6a4a, 0xf4f0e6];
  for (const [n, y] of [1.05, 1.55, 2.05, 2.5].entries()) {
    // Step 644: a row to a rail, each hat on its peg.
    k.box('shop', (x0 + x1) / 2, y - 0.022, back + 0.016, x1 - x0, 0.045, 0.022, 0x8a5a34);
    row(x0 + 0.05, x1 - 0.05, 0.5, (x0_, i) => {
      const x = x0_ + (n % 2 ? 0.08 : -0.08);
      const c = C[r.int(7)]!;
      const kind = i * 5 + n * 2 + (i >> 2);
      k.rod('shop', [x, y, back + 0.02], [x, y + 0.02, back + 0.12], 0.012, GILT, 4);
      const other = ((i + n) % 3 === 2 ? r.int(7) + i : i * 3 + n) % 7;
      k.move(x, y + 0.03, back + 0.12, () => hat(k, kind, kind % HATS === 5 ? 0xe0c890 : c, c === 0x1c1c22 ? 0xc8323a : 0x1c1c22, C[other]!), ((i * 3 + n) % 5) * 0.16 - 0.32, 1.0);
    });
  }
};
const CREAM = new THREE.Color(0xf6efe0);
const wound = (_: THREE.Vector3, n: THREE.Vector3): number => 0.24 + 0.9 * Math.max(0, n.z * 0.82 - n.x * 0.57) ** 2 + 0.7 * Math.max(0, n.y);
const cloth: Dress = (k, x0, x1, back) => {
  // Bolts, stood on end, in the order of the rainbow.
  const n = Math.max(1, Math.floor((x1 - x0) / 0.15));
  const c = new THREE.Color();
  for (const [tier, y] of [0.98, 1.84].entries()) {
    board(k, x0, x1, y, back, 0x6a4a2a, 0.24);
    row(x0, x1, 0.15, (x, i) => {
      c.setHSL(((i / n) * 0.86 + tier * 0.06) % 1, tier ? 0.34 : 0.42, tier ? 0.5 : 0.3);
      // Step 578: round before (its back, to the wall, is not made), its loose end down one side; some striped, and from some a length hangs over the shelf.
      const [R, h, z] = [0.056 + ((i * 5) % 3) * 0.008, 0.6 + ((i * 7) % 4) * 0.035, back + 0.15];
      const half = (r: number, up: number, high: number, color: number): void => k.add('shop', new THREE.CylinderGeometry(r, r, high, 5, 1, true, -Math.PI / 2, Math.PI).translate(x, y + up + high / 2, z), color, wound);
      const [plain, pale] = [c.getHex(), c.clone().lerp(CREAM, 0.6).getHex()];
      half(R, 0, h, plain);
      k.add('shop', new THREE.CircleGeometry(R, 5, 0, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(x, y + h, z), pale, wound);
      k.tube('shop', x, y + h, z, 0.018, 0.018, 0.04, 0xe0cfa8, 12);
      if ((i + tier) % 3 === 1) k.fine(() => { for (const up of [0.12, 0.3, 0.48]) half(R + 0.002, up, 0.05, pale); });
      else k.fine(() => k.add('shop', new THREE.PlaneGeometry(0.008, h).rotateY(0.7).translate(x + 0.66 * R, y + h / 2, z + 0.78 * R), pale));
      // Step 651: in folds. (They were boards.)
      if (i % 7 === 3 && x + 0.2 < x1) k.fine(() => drape(k, x, y + 0.03, back + 0.27, 0.32, 0.4 + (i % 3) * 0.04, plain, (i + tier) % 2 ? pale : undefined, i));
    });
  }
};
const lamps: Dress = (k, x0, x1, back) => {
  const SHADE = [0xffe2a8, 0xffc890, 0xf6b8a0, 0xd8ecc8, 0xcfe0ff];
  const FOOT = [0x2c4a6a, 0xb88a3a, 0x7a2430, 0xe8e4da, 0x2f6a5a];
  for (const [n, y] of [0.98, 1.52, 2.06].entries()) {
    board(k, x0, x1, y, back, 0x3a2a20);
    row(x0, x1, 0.44, (x, i) => {
      k.tube('shop', x, y, back + 0.17, 0.05, 0.03, 0.03, GILT, 8);
      k.add('shop', new THREE.SphereGeometry(0.06, 6, 6, 0, Math.PI).scale(1, 1.25, 1).translate(x, y + 0.1, back + 0.17), FOOT[(i * 2 + n) % 5]!, lit);
      k.tube('bulb', x, y + 0.19, back + 0.17, 0.13, 0.075, 0.16, SHADE[(i + n * 2) % 5]!, 12, true);
    });
  }
};

/** Each, and what its wall is painted. */
export const DEPARTMENTS: readonly { wall: number; dress: Dress }[] = [
  { wall: 0xc8a878, dress: gifts },
  { wall: 0x5f86a4, dress: china },
  { wall: 0xb89aa8, dress: hats },
  { wall: 0xd8cbb4, dress: cloth },
  { wall: 0x5a4038, dress: lamps },
];
/** How each store is papered. */
export const STORE_WALL: Readonly<Record<string, number>> = { 'WEST END HOUSE': 0xe6dcc6, 'HART & CROWN': 0xa8c4b8, 'THE COUNTERS': 0xe0b8bc };
let byLook: Map<number, number> | undefined;
export function storeWall(look: number): number | undefined {
  byLook ??= new Map(Object.entries(STORE_WALL).map(([n, c]) => [lookOf(`sg:${n}`), c]));
  return byLook.get(look);
}

export function department(k: Kit, q: Room, kind: number, r: Rng): void {
  const d = DEPARTMENTS[kind % DEPARTMENTS.length]!;
  const [x0, x1] = [q.x0 + 0.4, q.x1 - 0.4];
  if (x1 - x0 < 0.5) return;
  const back = -q.depth;
  k.poly('shop', [[x0 - 0.1, 0.9, back + 0.006], [x1 + 0.1, 0.9, back + 0.006], [x1 + 0.1, 2.86, back + 0.006], [x0 - 0.1, 2.86, back + 0.006]], d.wall);
  for (const y of [0.88, 2.86]) k.box('shop', (x0 + x1) / 2, y, back + 0.02, x1 - x0 + 0.24, 0.04, 0.03, GILT);
  d.dress(k, x0, x1, back, r);
}
