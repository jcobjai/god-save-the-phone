import * as THREE from 'three';
import type { Rng } from '../core/rng';
import type { Kit, V3 } from './kit';
import type { ShopSpec } from './shops';

/**
 * GFX-MAP, step 258: small goods for a shallow window (a corner's, an arcade's): what stood in them was a box of the shop's
 * colour. Each is a few plain parts, no more than 0.3 m, on its own foot. They stand in lit rooms whose material takes no
 * light, so each part is painted light above and dark below.
 */
export const WARES = ['hat', 'bag', 'clock', 'books', 'shoes', 'bottle', 'vase', 'teapot', 'gift', 'cake', 'jar', 'picture', 'cloth', 'cup', 'globe', 'slab', 'loaf', 'record'] as const;
export type Ware = (typeof WARES)[number];

type Goods = ShopSpec['goods'];
const SOLD: Partial<Record<Goods, readonly Ware[]>> = {
  pub: ['bottle', 'cup', 'picture'], sweets: ['jar', 'gift', 'jar'], cakes: ['cake', 'loaf', 'cake'], theatre: ['picture', 'hat'], restaurant: ['bottle', 'vase', 'cup'], bar: ['bottle', 'cup'],
  barber: ['bottle', 'jar', 'picture'], pearl: ['jar', 'cup'], deli: ['jar', 'bottle', 'loaf'], records: ['record', 'record', 'cloth'], shelves: ['jar', 'bottle', 'gift'], rails: ['cloth', 'bag', 'shoes', 'hat'],
  bikes: ['bag', 'bottle', 'hat'], guitars: ['picture', 'books'], gallery: ['picture', 'vase'], florist: ['vase'], screens: ['slab', 'gift'], toys: ['globe', 'gift', 'hat'], jewels: ['gift', 'clock'],
  bottles: ['bottle'], books: ['books', 'books', 'globe'], wash: ['cloth', 'bottle'], glasses: ['picture', 'gift'], vape: ['bottle', 'gift'], piles: ['cloth', 'bag'], demo: ['slab', 'gift'], foodhall: ['jar', 'cake', 'bottle'],
  counters: ['bag', 'gift', 'bottle'], bank: ['globe', 'clock'], hotel: ['vase', 'clock'], shoes: ['shoes', 'shoes', 'bag'], beauty: ['bottle', 'jar', 'gift'], coffee: ['cup', 'jar', 'loaf'], fryer: ['bottle', 'cup'],
  lunch: ['loaf', 'cup', 'jar'], steamers: ['teapot', 'jar'], tattoo: ['picture', 'bottle'], gifts: ['teapot', 'gift', 'cup', 'globe'], roast: ['bottle', 'jar'], tailor: ['cloth', 'hat', 'shoes'], curtain: ['cloth', 'vase'],
};
const ANYTHING: readonly Ware[] = ['vase', 'gift', 'books', 'clock'];
export const waresOf = (g: Goods): readonly Ware[] => SOLD[g] ?? ANYTHING;

/** What the shops along an arcade deal in, one each. */
export const STALLS: readonly (readonly Ware[])[] = [['hat'], ['clock'], ['books', 'books', 'globe'], ['shoes'], ['bag'], ['vase', 'teapot'], ['bottle'], ['teapot', 'cup'], ['cake', 'jar'], ['picture', 'clock'], ['cloth', 'hat'], ['jar', 'gift']];

const tint = (c: number, m: number): number => new THREE.Color(c).multiplyScalar(m).getHex();
const WHITE = 0xf0e9dc;
const GOLD = 0xc79a3e;
const DARK = 0x2c2420;

/** One of them, its foot at (x, y, z), facing +z, `s` times its size, mostly in colour `c`. */
export function ware(k: Kit, mat: string, what: Ware, x: number, y: number, z: number, s: number, c: number, r: Rng, yaw = 0): void {
  const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.74 + 0.24 * n.y + 0.1 * n.x;
  const put = (g: THREE.BufferGeometry, px: number, py: number, pz: number, col: number, turn?: THREE.Euler): void => {
    if (turn) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(turn));
    k.add(mat, g.translate(px, py, pz).rotateY(yaw).scale(s, s, s).translate(x, y, z), col, lit);
  };
  const box = (px: number, py: number, pz: number, w: number, h: number, d: number, col: number, roll = 0): void => put(new THREE.BoxGeometry(w, h, d), px, py + h / 2, pz, col, roll ? new THREE.Euler(0, 0, roll) : undefined);
  const tube = (px: number, py: number, pz: number, r0: number, r1: number, h: number, col: number, n = 8, open = false): void => put(new THREE.CylinderGeometry(r1, r0, h, n, 1, open), px, py + h / 2, pz, col);
  const ball = (px: number, py: number, pz: number, rad: number, col: number, sy = 1): void => put(new THREE.SphereGeometry(rad, 7, 4).scale(1, sy, 1), px, py, pz, col);
  const bar = (a: V3, b: V3, rad: number, col: number): void => {
    const [A, B] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const g = new THREE.CylinderGeometry(rad, rad, A.distanceTo(B), 4, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    const m = A.add(B).multiplyScalar(0.5);
    put(g, m.x, m.y, m.z, col);
  };
  switch (what) {
    case 'hat': // On a stand.
      tube(0, 0, 0, 0.06, 0.05, 0.015, GOLD, 6);
      tube(0, 0.015, 0, 0.012, 0.012, 0.13, GOLD, 3, true);
      tube(0, 0.14, 0, 0.14, 0.14, 0.012, c, 10);
      tube(0, 0.152, 0, 0.083, 0.083, 0.03, tint(c, 0.4), 9, true);
      tube(0, 0.18, 0, 0.082, 0.072, 0.08, c, 9);
      break;
    case 'bag':
      box(0, 0, 0, 0.25, 0.17, 0.1, c);
      box(0, 0.09, 0.053, 0.25, 0.08, 0.012, tint(c, 0.8));
      box(0, 0.085, 0.062, 0.035, 0.03, 0.01, GOLD);
      bar([-0.07, 0.17, 0], [-0.05, 0.26, 0], 0.009, tint(c, 0.6));
      bar([0.07, 0.17, 0], [0.05, 0.26, 0], 0.009, tint(c, 0.6));
      bar([-0.05, 0.26, 0], [0.05, 0.26, 0], 0.009, tint(c, 0.6));
      break;
    case 'clock':
      box(0, 0, 0, 0.21, 0.035, 0.11, tint(0x6a4028, 0.8));
      box(0, 0.035, 0, 0.17, 0.17, 0.09, 0x6a4028);
      put(new THREE.CylinderGeometry(0.085, 0.085, 0.09, 10, 1), 0, 0.205, 0, 0x6a4028, new THREE.Euler(Math.PI / 2, 0, 0));
      put(new THREE.CylinderGeometry(0.066, 0.066, 0.01, 10, 1), 0, 0.17, 0.047, 0xffffff, new THREE.Euler(Math.PI / 2, 0, 0));
      box(0, 0.168, 0.055, 0.007, 0.05, 0.004, DARK);
      box(0.018, 0.166, 0.055, 0.036, 0.007, 0.004, DARK);
      break;
    case 'books': {
      let px = -0.12;
      const tones = [c, 0x7c2f2a, 0x2f4a3c, 0xc9a35a, 0x33425e, WHITE];
      while (px < 0.08) {
        const w = 0.025 + r.next() * 0.022;
        box(px + w / 2, 0, 0, w - 0.003, 0.17 + r.next() * 0.07, 0.13, tones[r.int(tones.length)]!);
        px += w;
      }
      box(px + 0.022, 0, 0, 0.03, 0.18, 0.13, c, 0.12);
      break;
    }
    case 'shoes':
      for (const sx of [-0.055, 0.055]) {
        box(sx, 0, 0.01, 0.07, 0.014, 0.23, DARK);
        box(sx, 0.014, -0.06, 0.062, 0.085, 0.085, c);
        put(new THREE.SphereGeometry(0.034, 6, 4).scale(1, 0.95, 2.3), sx, 0.036, 0.045, c);
      }
      break;
    case 'bottle':
      for (const [sx, sz, h] of [[-0.06, -0.02, 1], [0.05, 0.03, 0.8]] as const) {
        const col = sx < 0 ? c : tint(c, 0.6);
        tube(sx, 0, sz, 0.04, 0.04, 0.16 * h, col, 7, true);
        tube(sx, 0.16 * h, sz, 0.04, 0.014, 0.04, col, 7, true);
        tube(sx, 0.16 * h + 0.04, sz, 0.014, 0.014, 0.06, tint(col, 0.8), 5);
        tube(sx, 0.05 * h, sz, 0.0415, 0.0415, 0.06 * h, WHITE, 7, true);
      }
      break;
    case 'vase': {
      tube(0, 0, 0, 0.04, 0.07, 0.09, c, 8, true);
      tube(0, 0.09, 0, 0.07, 0.035, 0.06, c, 8, true);
      const bloom = [0xe06a7a, 0xf2d15a, 0xf3efe6, 0xc65a9a][r.int(4)]!;
      for (const [sx, h, sz] of [[-0.06, 0.25, 0], [0.055, 0.27, 0.02], [0, 0.31, -0.02]] as const) {
        bar([0, 0.14, 0], [sx, h, sz], 0.005, 0x4c7a3a);
        put(new THREE.IcosahedronGeometry(0.036, 0), sx, h, sz, bloom);
      }
      break;
    }
    case 'teapot':
      ball(-0.01, 0.075, 0, 0.082, c, 0.92);
      tube(-0.01, 0.145, 0, 0.035, 0.02, 0.015, tint(c, 1.1), 7);
      ball(-0.01, 0.17, 0, 0.012, GOLD);
      bar([0.05, 0.06, 0], [0.13, 0.14, 0], 0.013, c);
      bar([-0.08, 0.11, 0], [-0.14, 0.1, 0], 0.009, c);
      bar([-0.14, 0.1, 0], [-0.085, 0.04, 0], 0.009, c);
      break;
    case 'gift':
      box(0, 0, 0, 0.2, 0.11, 0.16, c);
      box(0, 0, 0, 0.03, 0.113, 0.164, WHITE);
      box(0, 0, 0, 0.204, 0.113, 0.03, WHITE);
      box(-0.02, 0.114, 0, 0.12, 0.07, 0.1, tint(c, 0.6));
      box(-0.02, 0.114, 0, 0.022, 0.073, 0.103, GOLD);
      break;
    case 'cake':
      tube(0, 0, 0, 0.06, 0.02, 0.03, WHITE, 8, true);
      tube(0, 0.03, 0, 0.018, 0.018, 0.06, WHITE, 5, true);
      tube(0, 0.09, 0, 0.13, 0.13, 0.01, WHITE, 10);
      tube(0, 0.1, 0, 0.1, 0.1, 0.06, c, 10, true);
      tube(0, 0.15, 0, 0.104, 0.1, 0.025, 0xf6e6d8, 10);
      for (let i = 0; i < 5; i++) put(new THREE.OctahedronGeometry(0.015), Math.cos(i * 1.257) * 0.07, 0.185, Math.sin(i * 1.257) * 0.07, 0xb8303a);
      break;
    case 'jar':
      for (const [sx, col] of [[-0.065, c], [0.065, [0xd8586a, 0xe8b84a, 0x7aa05a, 0x8a5a3a][r.int(4)]!]] as const) {
        tube(sx, 0, 0, 0.055, 0.055, 0.12, col, 8, true);
        tube(sx, 0.12, 0, 0.055, 0.04, 0.03, WHITE, 8, true);
        tube(sx, 0.15, 0, 0.045, 0.045, 0.03, GOLD, 8);
      }
      break;
    case 'record': // A sleeve leaning back, the disc half out of it.
      put(new THREE.CylinderGeometry(0.1, 0.1, 0.006, 14).rotateX(Math.PI / 2), 0.055, 0.115, -0.006, 0x17161a, new THREE.Euler(-0.12, 0, 0));
      put(new THREE.CylinderGeometry(0.04, 0.04, 0.008, 9).rotateX(Math.PI / 2), 0.055, 0.115, -0.005, GOLD, new THREE.Euler(-0.12, 0, 0));
      box(-0.04, 0, 0.004, 0.22, 0.24, 0.008, c);
      box(-0.04, 0.14, 0.009, 0.18, 0.05, 0.003, WHITE);
      put(new THREE.CylinderGeometry(0.05, 0.05, 0.003, 10).rotateX(Math.PI / 2), -0.04, 0.07, 0.01, tint(c, 0.45));
      break;
    case 'picture':
      box(0, 0, -0.01, 0.24, 0.29, 0.025, GOLD);
      box(0, 0.02, 0.005, 0.2, 0.25, 0.012, WHITE);
      box(0, 0.05, 0.012, 0.14, 0.08, 0.006, tint(c, 0.7));
      box(0, 0.13, 0.012, 0.14, 0.11, 0.006, c);
      ball(0.03, 0.19, 0.015, 0.02, 0xf0d890, 1);
      break;
    case 'cloth':
      for (let i = 0; i < 4; i++) box((r.next() - 0.5) * 0.01, i * 0.036, 0, 0.23, 0.033, 0.17, [c, WHITE, tint(c, 0.65), 0x6f7f92][(i + r.int(2)) % 4]!);
      break;
    case 'cup':
      for (const sx of [-0.07, 0.07]) {
        tube(sx, 0, 0, 0.035, 0.06, 0.012, WHITE, 7);
        tube(sx, 0.012, 0, 0.026, 0.045, 0.065, c, 7, true);
        tube(sx, 0.064, 0, 0.041, 0.041, 0.003, 0x4a2c1c, 7);
        bar([sx + 0.036, 0.06, 0], [sx + 0.07, 0.045, 0], 0.006, c);
        bar([sx + 0.07, 0.045, 0], [sx + 0.03, 0.028, 0], 0.006, c);
      }
      break;
    case 'globe':
      tube(0, 0, 0, 0.065, 0.04, 0.025, 0x6a4028);
      tube(0, 0.025, 0, 0.01, 0.01, 0.05, GOLD, 4, true);
      ball(0, 0.165, 0, 0.095, 0x4a7f9a);
      for (const [a, h] of [[0.4, 0.19], [1.9, 0.14], [3.4, 0.2]] as const) put(new THREE.IcosahedronGeometry(0.052, 0), Math.cos(a) * 0.05, h, Math.sin(a) * 0.05, 0x8a9a55);
      break;
    case 'slab':
      box(0, 0, 0, 0.12, 0.012, 0.09, 0xb9bcc0);
      box(0, 0.012, -0.01, 0.02, 0.05, 0.015, 0x8f9296);
      box(0, 0.05, 0, 0.24, 0.17, 0.014, DARK);
      box(0, 0.06, 0.006, 0.22, 0.15, 0.006, c);
      box(-0.05, 0.1, 0.01, 0.07, 0.06, 0.004, 0xeaf2f6);
      break;
    case 'loaf':
      tube(0, 0, 0, 0.1, 0.125, 0.045, 0x9a6b3a, 9);
      for (const [sx, sz, a] of [[-0.05, 0.02, 0.3], [0.05, 0.03, -0.4], [0, -0.04, 0]] as const) put(new THREE.SphereGeometry(0.045, 6, 4).scale(1.35, 0.85, 0.9), sx, 0.07, sz, [0xc98a45, 0xb87434, 0xd9a862][r.int(3)]!, new THREE.Euler(0, a, 0));
      break;
  }
}
