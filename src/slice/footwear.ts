import * as THREE from 'three';
import { lookOf } from './dining';
import type { Kit, V3 } from './kit';

/**
 * GFX-MAP, step 562: shoes. In the shoe shops, sports shops and boutiques each was three blocks. Now five makes, each an
 * upper drawn over a row of outlines from heel to toe, on a sole of its own.
 */
export const MAKES = ['lace', 'loafer', 'court', 'boot', 'trainer'] as const;
export type Make = (typeof MAKES)[number];

/** What a shop sells, by its name: the sports shops and the boutiques trainers only. */
const SOLD: Readonly<Record<string, readonly Make[]>> = {
  'SOLE TRADER': ['lace', 'loafer', 'lace', 'boot'], 'HEEL & TOE': ['court', 'boot', 'court', 'loafer'], 'STEP LIVELY': ['trainer', 'lace', 'court', 'boot'],
};
/** By the number its name is known by inside (`lookOf`). */
export const trainersOnly = (look: number): boolean => !Object.keys(SOLD).some((n) => lookOf(`sg:${n}`) === look);
export const makesOf = (sign: string): readonly Make[] => SOLD[sign.replace(/^sg:/, '')] ?? ['trainer'];

/** Along the foot from the heel to the toe: z, half the width, where the upper begins and how high it goes. */
type Slice = readonly [z: number, half: number, foot: number, top: number];
const UPPER: Readonly<Record<Make, readonly Slice[]>> = {
  lace: [[-0.135, 0.026, 0.024, 0.088], [-0.09, 0.037, 0.024, 0.098], [-0.01, 0.036, 0.022, 0.094], [0.05, 0.043, 0.016, 0.068], [0.105, 0.038, 0.014, 0.05], [0.138, 0.016, 0.016, 0.032]],
  loafer: [[-0.135, 0.026, 0.022, 0.074], [-0.09, 0.037, 0.022, 0.07], [0.0, 0.037, 0.02, 0.074], [0.05, 0.044, 0.014, 0.06], [0.105, 0.041, 0.012, 0.048], [0.138, 0.02, 0.014, 0.032]],
  court: [[-0.125, 0.021, 0.082, 0.132], [-0.09, 0.03, 0.078, 0.118], [-0.02, 0.028, 0.05, 0.078], [0.05, 0.039, 0.01, 0.046], [0.1, 0.034, 0.008, 0.038], [0.142, 0.007, 0.01, 0.02]],
  boot: [[-0.135, 0.028, 0.03, 0.128], [-0.09, 0.04, 0.03, 0.14], [-0.02, 0.04, 0.026, 0.128], [0.045, 0.045, 0.018, 0.08], [0.1, 0.041, 0.016, 0.06], [0.138, 0.018, 0.018, 0.036]],
  trainer: [[-0.135, 0.03, 0.034, 0.1], [-0.09, 0.042, 0.034, 0.108], [-0.01, 0.041, 0.032, 0.102], [0.05, 0.047, 0.03, 0.074], [0.105, 0.043, 0.028, 0.058], [0.138, 0.022, 0.032, 0.042]],
};
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.68 + 0.26 * n.y + 0.14 * Math.abs(n.z) + 0.08 * n.x;
const dim = (c: number, k: number): number => (Math.round((c >> 16) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k);

/** Triangles between corners that are shared, so that leather is round. */
function sheet(at: readonly V3[], index: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at.flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(at.length * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** One shoe standing at (x, y, z), its toe towards the street, turned by `yaw`. Close to only: too small to be seen from over the way. */
export function shoe(k: Kit, make: Make, x: number, y: number, z: number, color: number, yaw = 0): void {
  k.fine(() => k.move(x, y, z, () => {
    const cut = UPPER[make];
    const [at, index]: [V3[], number[]] = [[], []];
    for (const [sz, half, foot, top] of cut) at.push([half, foot, sz], [half * 0.94, foot + (top - foot) * 0.6, sz], [half * 0.45, top, sz], [-half * 0.45, top, sz], [-half * 0.94, foot + (top - foot) * 0.6, sz], [-half, foot, sz]);
    for (let i = 0; i + 1 < cut.length; i++) for (let j = 0; j < 5; j++) {
      const [a, b] = [i * 6 + j, i * 6 + 6 + j];
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
    // The heel behind, closed.
    index.push(0, 5, 1, 1, 5, 4, 1, 4, 2, 2, 4, 3);
    k.add('shop', sheet(at, index), color, lit);
    // Where the foot goes in.
    const [back, , mid] = cut as unknown as [Slice, Slice, Slice];
    const [w0, w1, up] = [back[1] * 0.42, mid[1] * 0.42, make === 'court' ? 0.052 : -0.004];
    k.poly('shop', [[-w0, back[3] + 0.003, back[0] + 0.01], [w0, back[3] + 0.003, back[0] + 0.01], [0.017, cut[1]![3] + 0.002, cut[1]![0]], [w1, mid[3] + 0.002, mid[0] - 0.004 + Math.max(0, up)], [-w1, mid[3] + 0.002, mid[0] - 0.004 + Math.max(0, up)], [-0.017, cut[1]![3] + 0.002, cut[1]![0]]], make === 'court' ? 0xd8b890 : 0x1c1512);
    const sole = make === 'trainer' ? 0xf2efe8 : dim(color, 0.4);
    if (make === 'court') {
      // The heel, thin; and the sole under the ball of the foot.
      k.add('shop', new THREE.CylinderGeometry(0.017, 0.006, 0.084, 4, 1, true).translate(0, 0.042, -0.108), sole, lit);
    } else {
      // Its edge all round, a little proud of the upper.
      const rim: V3[] = [];
      const ring = [...cut.map(([sz, half]) => [half + 0.005, sz] as const), ...[...cut].reverse().map(([sz, half]) => [-half - 0.005, sz] as const)];
      ring.forEach(([rx, rz]) => rim.push([rx, 0, rz * 1.02], [rx, cut[2]![2] + 0.003, rz * 1.02]));
      const n = ring.length;
      k.add('shop', sheet(rim, ring.flatMap((_, i) => { const [a, b] = [i * 2, ((i + 1) % n) * 2]; return [a, a + 1, b, a + 1, b + 1, b]; })), sole, lit);
    }
    if (make === 'trainer') {
      // Step 621: a saddle over the middle, a piece behind the heel, a line along the sole: in another colour.
      const other = [0xf2efe8, 0x1c1e24, 0xe0a83a, dim(color, 0.5)][Math.abs(Math.round(x * 7.3) + Math.round(y * 3)) % 4]!;
      const second = other === 0xf2efe8 && color > 0xd00000 ? 0x2a4a7a : other;
      const rib = (z0: number): V3[] => {
        const i = Math.max(1, cut.findIndex((c) => c[0] >= z0));
        const [p, q] = [cut[i - 1]!, cut[i]!];
        const t = (z0 - p[0]) / (q[0] - p[0]);
        const [half, foot, top] = [1, 2, 3].map((j) => p[j]! + (q[j]! - p[j]!) * t) as [number, number, number];
        return [[half + 0.0015, foot, z0], [half * 0.94 + 0.0015, foot + (top - foot) * 0.6, z0], [half * 0.5 + 0.001, top + 0.0005, z0]];
      };
      /** A piece laid over the upper from `z0` to `z1`, on both its sides; `lean` further forward at its foot. */
      const piece = (z0: number, z1: number, lean: number, c: number, upTo = 3): void => {
        const [at, index]: [V3[], number[]] = [[], []];
        for (const s of [-1, 1]) {
          const from = at.length;
          for (let j = 0; j < upTo; j++) for (const zz of [z0, z1]) {
            const p = rib(Math.min(0.137, Math.max(-0.134, zz + lean * (1 - j / 2))))[j]!;
            at.push([p[0] * s, p[1], p[2]]);
          }
          for (let j = 0; j + 1 < upTo; j++) index.push(from + j * 2, from + j * 2 + 1, from + j * 2 + 3, from + j * 2, from + j * 2 + 3, from + j * 2 + 2);
        }
        k.add('shop', sheet(at, index), c, lit);
      };
      piece(-0.034, 0.012, 0.034, second);
      piece(-0.134, -0.1, 0.012, second, 2);
      for (const s of [-1, 1]) k.poly('shop', [[s * 0.0478, 0.014, -0.09], [s * 0.0525, 0.014, 0.05], [s * 0.0525, 0.02, 0.05], [s * 0.0478, 0.02, -0.09]], second);
    }
    // Laces; a bar over the instep; a strap and its buckle.
    const over = (z0: number, h: number, half: number, long: number, c: number): void => k.poly('shop', [[-half, h - long * 0.42, z0 + long], [half, h - long * 0.42, z0 + long], [half, h, z0], [-half, h, z0]], c);
    if (make === 'lace' || make === 'trainer' || make === 'boot') {
      const [from, to] = [cut[2]!, cut[3]!];
      for (const t of [0.12, 0.42, 0.72]) over(from[0] + (to[0] - from[0]) * t, from[3] + (to[3] - from[3]) * t + 0.003, 0.02, 0.007, make === 'trainer' ? 0xffffff : dim(color, 0.45));
    } else if (make === 'loafer') over(0.004, 0.0765, 0.019, 0.02, dim(color, 0.55));
  }, yaw));
}

/** A shoe box, its end to the shop: the card, a lid that laps over it, and a label with what is inside. Close to only. */
export function shoeBox(k: Kit, x: number, y: number, z: number, card: number, inside: number): void {
  k.fine(() => {
    k.box('shop', x, y, z, 0.33, 0.152, 0.22, card, 0, lit);
    const f = z + 0.11;
    const flat = (x0: number, x1: number, y0: number, y1: number, d: number, c: number): void => k.poly('shop', [[x0, y0, f + d], [x1, y0, f + d], [x1, y1, f + d], [x0, y1, f + d]], c);
    flat(x - 0.168, x + 0.168, y + 0.108, y + 0.153, 0.006, dim(card, 0.78));
    flat(x - 0.165, x + 0.165, y + 0.099, y + 0.108, 0.002, dim(card, 0.45));
    flat(x + 0.045, x + 0.14, y + 0.028, y + 0.088, 0.003, 0xf6f4ee);
    // The shoe on it, and its size.
    k.poly('shop', [[x + 0.055, y + 0.04, f + 0.005], [x + 0.11, y + 0.04, f + 0.005], [x + 0.108, y + 0.052, f + 0.005], [x + 0.08, y + 0.062, f + 0.005], [x + 0.055, y + 0.07, f + 0.005]], inside);
  });
}
