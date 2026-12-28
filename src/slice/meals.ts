import * as THREE from 'three';
import { Faces, col } from './faces';
import { FARE, fareOf } from './fare';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 596: a place laid at a restaurant's table, its plate about the origin on the table's top, whoever eats at −z.
 * Supper was a flattened ball on a plate with six corners, and there are 1,151 restaurants.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
export const DISHES = ['pasta', 'steak', 'fish', 'salad', 'pie', 'soup'] as const;
const CARDS = [[0, 3, 5], [2, 4, 5], [1, 3, 4], [0, 2, 3], [1, 2, 5]] as const;

/** Which dish the `n`-th guest of a restaurant that looks like `look` is having: one of its three. */
export function dishOf(look: number, n: number): number {
  const fare = fareOf(look);
  if (fare !== undefined && FARE[fare]!.head === 'Steak') return 1;
  return CARDS[(look >>> 7) % CARDS.length]![n % 3]!;
}

const [CHINA, STEEL] = [0xf6f4ee, 0xc4c8ca];

function dish(o: Faces, what: (typeof DISHES)[number], c: (hex: number, by?: number) => THREE.Color): void {
  const y = 0.008;
  if (what === 'pasta') {
    // Wound round and round, sauce over it, a leaf.
    o.turned(0, 0, [[0.064, y, c(0xb8862e)], [0.058, y + 0.014, c(0xe8c464)], [0.045, y + 0.016, c(0xb08030)], [0.038, y + 0.028, c(0xecca70)], [0.025, y + 0.029, c(0xa8401c)]], 9);
    o.turned(0.004, 0, [[0.03, y + 0.029, c(0x9a2a14)], [0.016, y + 0.041, c(0xd04a22)], [0, y + 0.043, c(0xd8562a)]], 7);
    for (const s of [-1, 1]) o.tri([0.004, y + 0.045, 0], [0.004 + s * 0.02, y + 0.052, 0.006], [0.004 + s * 0.006, y + 0.047, 0.02], c(0x3f7a2c));
  } else if (what === 'steak') {
    o.turned(-0.02, 0.012, [[0.046, y, c(0x3a1a10)], [0.044, y + 0.014, c(0x5a2a18)], [0, y + 0.017, c(0x7a3c22)]], 9, 1.05, 0.78);
    for (const u of [-0.02, 0, 0.02]) o.stick([-0.045 + u, y + 0.0145, -0.01], [-0.012 + u, y + 0.0145, 0.034], 0.003, c(0x24100a));
    for (let i = 0; i < 8; i++) {
      const [u, a] = [0.035 + (i % 4) * 0.011, i * 0.9 - 1.2];
      o.stick([u, y + (i > 3 ? 0.009 : 0), -0.03 + i * 0.004], [u + Math.sin(a) * 0.02, y + (i > 3 ? 0.012 : 0), 0.012 + i * 0.003], 0.009, c(0xe2b04a, 0.9 + (i % 3) * 0.08));
    }
    for (const [u, v] of [[-0.03, -0.045], [-0.012, -0.052], [0.006, -0.046]] as const) o.turned(u, v, [[0.012, y + 0.004, c(0x33622a)], [0, y + 0.019, c(0x6aa04a)]], 6);
  } else if (what === 'fish') {
    o.turned(-0.005, 0.01, [[0.062, y, c(0xb8a07c)], [0.052, y + 0.013, c(0xe8d8b8)], [0, y + 0.02, c(0xf4e8cc)]], 10, 1.1, 0.42);
    for (const u of [-0.036, -0.014, 0.008, 0.03]) o.stick([u, y + 0.0165, -0.008], [u + 0.01, y + 0.0165, 0.026], 0.0035, c(0xa87c44));
    // A quarter of a lemon.
    o.turned(0.045, -0.036, [[0.019, y, c(0xe8c020)], [0.016, y + 0.013, c(0xf6e070)], [0, y + 0.014, c(0xfaf0a0)]], 7);
    for (let i = 0; i < 5; i++) o.stick([-0.055 + i * 0.005, y, -0.03 - i * 0.008], [0.018 + i * 0.004, y, -0.036 - i * 0.007], 0.006, c(0x4a8030, 0.85 + (i % 2) * 0.25));
  } else if (what === 'salad') {
    const GREENS = [0x4a8a2c, 0x7ab044, 0x386e26, 0x98c25a] as const;
    for (let i = 0; i < 16; i++) {
      const [a, r] = [i * 2.4, 0.012 + (i % 8) * 0.0062];
      const [u, v, h] = [Math.cos(a) * r, Math.sin(a) * r, y + 0.03 - r * 0.32];
      const g = c(GREENS[i % 4]!);
      o.tri([u, h - 0.012, v], [u + Math.cos(a + 0.8) * 0.034, h + 0.004, v + Math.sin(a + 0.8) * 0.034], [u + Math.cos(a) * 0.026, h + 0.012, v + Math.sin(a) * 0.026], g.clone().multiplyScalar(0.7), g, g.clone().multiplyScalar(1.15));
      o.tri([u, h - 0.012, v], [u + Math.cos(a) * 0.026, h + 0.012, v + Math.sin(a) * 0.026], [u + Math.cos(a - 0.8) * 0.034, h + 0.002, v + Math.sin(a - 0.8) * 0.034], g.clone().multiplyScalar(0.6), g.clone().multiplyScalar(1.15), g);
    }
    for (const [u, v] of [[0.03, 0.02], [-0.036, 0.008], [0.004, -0.04]] as const) o.turned(u, v, [[0.012, y + 0.012, c(0xa01c14)], [0.011, y + 0.024, c(0xd83a28)], [0, y + 0.029, c(0xf07058)]], 6);
  } else if (what === 'pie') {
    o.turned(-0.022, 0.012, [[0.038, y, c(0xa8682a)], [0.046, y + 0.026, c(0xd09040)], [0.047, y + 0.031, c(0xe8b45a)], [0, y + 0.036, c(0xd09a44)]], 11);
    o.turned(0.04, 0.026, [[0.026, y, c(0xd8c48c)], [0.02, y + 0.018, c(0xf0e2b0)], [0, y + 0.025, c(0xf8eec4)]], 7);
    for (let i = 0; i < 8; i++) o.turned(0.022 + (i % 3) * 0.013 + (i % 2) * 0.004, -0.04 + Math.floor(i / 3) * 0.011, [[0.0065, y, c(0x3f7a26)], [0, y + 0.01, c(0x7ab848)]], 4);
  } else {
    // In a bowl of its own, cream drawn round it.
    o.turned(0, 0, [[0.036, y, c(CHINA, 0.7)], [0.074, y + 0.038, c(CHINA)], [0.063, y + 0.031, c(CHINA, 0.8)], [0.0625, y + 0.031, c(0xb85a1c)], [0, y + 0.032, c(0xe08434)]], 11);
    for (let i = 0; i < 5; i++) {
      const [a, b] = [i * 0.75, (i + 1) * 0.75];
      const [r, s] = [0.012 + i * 0.0045, 0.012 + (i + 1) * 0.0045];
      o.stick([Math.cos(a) * r, y + 0.029, Math.sin(a) * r], [Math.cos(b) * s, y + 0.029, Math.sin(b) * s], 0.004, c(0xf6e8cc));
    }
  }
}

/** Step 607: whether there is wine at the n-th place, or water. */
export const hasWine = (n: number): boolean => n % 4 === 0 || n % 4 === 3;

export function laid(k: Kit, shade: Shade, p: { dish: number | null; n: number; napkin: number }): void {
  // (All of a place in the light of where its plate is.)
  const by = shade(new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.fine(() => {
    const o = new Faces();
    o.turned(0, 0, [[0.122, 0.012, c(CHINA, 0.94)], [0.118, 0.013, c(p.napkin, 0.95)], [0.112, 0.0125, c(CHINA)], [0.082, 0.006, c(CHINA, 0.82)], [0, 0.007, c(CHINA, 0.95)]], 14);
    if (p.dish === null) {
      // The napkin, folded to stand.
      const [l, r, f, b, t] = [[-0.05, 0.007, 0.01], [0.05, 0.007, 0.01], [0, 0.007, -0.035], [0, 0.007, 0.03], [0, 0.1, 0.004]] as const;
      for (const [u, v, s] of [[l, f, 0.75], [f, r, 1], [r, b, 0.6], [b, l, 0.6]] as const) o.tri(u, v, t, c(p.napkin, s), c(p.napkin, s), c(p.napkin, s * 1.35));
    } else dish(o, DISHES[p.dish]!, c);
    // Knife on one side, fork on the other.
    const flat = (l: readonly (readonly [number, number])[], hex: number): void => {
      for (let i = 1; i < l.length - 1; i++) o.tri([l[0]![0], 0.004, l[0]![1]], [l[i]![0], 0.004, l[i]![1]], [l[i + 1]![0], 0.004, l[i + 1]![1]], c(hex));
    };
    flat([[-0.147, -0.09], [-0.141, -0.09], [-0.139, -0.01], [-0.138, 0.07], [-0.143, 0.09], [-0.15, 0.06], [-0.148, -0.01]], STEEL);
    flat([[0.141, -0.09], [0.147, -0.09], [0.146, 0.02], [0.142, 0.02]], STEEL);
    flat([[0.142, 0.02], [0.146, 0.02], [0.154, 0.04], [0.134, 0.04]], STEEL);
    for (const x of [0.136, 0.144, 0.152]) flat([[x - 0.0022, 0.04], [x + 0.0022, 0.04], [x + 0.0012, 0.09], [x - 0.0012, 0.09]], STEEL);
    // The glass, a third full.
    const [gx, gz] = [-0.1, 0.135];
    if (hasWine(p.n)) {
      const wine = p.n % 4 ? 0x6a1020 : 0xe2d690;
      o.turned(gx, gz, [[0.03, 0.001, c(0xc4d0d4)], [0.004, 0.005, c(0xe6eef2)], [0.004, 0.07, c(0xd0dade)], [0.02, 0.079, c(wine, 0.8)], [0.032, 0.097, c(wine)], [0.0315, 0.106, c(wine, 1.1)], [0, 0.106, c(wine, 1.5)]], 8);
      k.add('glassware', new THREE.CylinderGeometry(0.026, 0.0315, 0.044, 8, 1, true).translate(gx, 0.128, gz), 0xffffff);
    } else {
      // A tumbler of water, a slice of lemon in it.
      const water = 0xc4dce2;
      o.turned(gx, gz, [[0.027, 0.001, c(water, 0.6)], [0.03, 0.062, c(water, 0.95)], [0, 0.062, c(0xe4f2f4)]], 8);
      o.turned(gx + 0.006, gz + 0.004, [[0.017, 0.064, c(0xf0d040)], [0.013, 0.0645, c(0xf8f0b0)], [0, 0.0645, c(0xf4e070)]], 7);
      k.add('glassware', new THREE.CylinderGeometry(0.034, 0.028, 0.092, 8, 1, true).translate(gx, 0.047, gz), 0xffffff);
    }
    o.put(k);
  });
}

/** A light in an amber glass. (Its flame is the caller's.) */
export function candle(k: Kit, shade: Shade, x: number, y: number, z: number): void {
  const by = shade(new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
  k.fine(() => {
    const o = new Faces();
    o.turned(x, z, [[0.03, y, col(0x8a4a20, by)], [0.037, y + 0.022, col(0xf0a048, by)], [0.034, y + 0.066, col(0xb87838, by)], [0.029, y + 0.066, col(0x7a4418, by)], [0.027, y + 0.03, col(0xffc070, by)], [0, y + 0.026, col(0xfff0c8, by)]], 9);
    o.put(k);
  });
}

/** Three small flowers in a little bottle. */
export function posy(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  const by = shade(new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
  k.fine(() => {
    const o = new Faces();
    o.turned(x, z, [[0.026, y, col(0x6a8a84, by)], [0.029, y + 0.04, col(0xa8c4bc, by)], [0.011, y + 0.07, col(0x7a9a92, by)], [0.013, y + 0.09, col(0xc4d8d2, by)]], 8);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + n;
      const [fx, fy, fz] = [x + Math.cos(a) * 0.028, y + 0.15 + i * 0.022, z + Math.sin(a) * 0.028];
      o.stick([x, y + 0.08, z], [fx, fy, fz], 0.003, col(0x3f6a30, by));
      const petal = [0xd84a5a, 0xf2e6c8, 0xe8a23a, 0xc86a9a][(n + i) % 4]!;
      for (let j = 0; j < 6; j++) {
        const [t, u] = [(j / 6) * Math.PI * 2, ((j + 1) / 6) * Math.PI * 2];
        o.tri([fx, fy, fz], [fx + Math.cos(t) * 0.022, fy + (j % 2 ? 0.014 : 0.004), fz + Math.sin(t) * 0.022], [fx + Math.cos(u) * 0.022, fy + (j % 2 ? 0.004 : 0.014), fz + Math.sin(u) * 0.022], col(0x8a5a1c, by), col(petal, by), col(petal, by * 0.8));
      }
    }
    o.put(k);
  });
}
