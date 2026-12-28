import * as THREE from 'three';
import { PEDICABS } from '../config';
import type { Kit, V3 } from './kit';

/**
 * GFX-MAP, step 471: a pedicab (`src/map/pedicabs.ts` says where): a bicycle's front half, a fur bench for two over two more
 * wheels, a hood hung with lamps and paper flowers, and a crown on the hood, since any passenger may be somebody. It stands
 * along x, its front wheel at +x. The far one in `Dressing.ts` is made from the same numbers.
 */
export const CAB = { back: -0.7, side: 0.47, front: 0.92, r: 0.33 } as const;
/** The hood from behind the bench over to its front edge: (x, y). */
export const HOOD = [[-1.12, 0.95], [-1.17, 1.4], [-1.08, 1.72], [-0.84, 1.88], [-0.5, 1.92], [-0.12, 1.85]] as const;
const STEEL = 0xb9bdc1;
const shade = (_: THREE.Vector3, n: THREE.Vector3): number => 0.82 + 0.18 * n.y;

function wheel(k: Kit, x: number, z: number): void {
  const R = CAB.r;
  k.add('tyre', new THREE.TorusGeometry(R - 0.022, 0.022, 6, k.lean ? 16 : 28).translate(x, R, z), 0x17181a);
  k.add('chrome', new THREE.TorusGeometry(R - 0.052, 0.01, 4, k.lean ? 14 : 26).translate(x, R, z), STEEL);
  k.rod('chrome', [x, R, z - 0.05], [x, R, z + 0.05], 0.026, STEEL, 8);
  k.fine(() => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      k.rod('chrome', [x, R, z + (i % 2 ? 0.02 : -0.02)], [x + Math.cos(a) * (R - 0.05), R + Math.sin(a) * (R - 0.05), z], 0.0025, STEEL, 3);
    }
  });
}

export function pedicab(k: Kit, d: { paint: number; cloth: number; fur: number; spots?: number; tube: number }): void {
  const { back, side, front, r } = CAB;
  for (const z of [-side, side]) wheel(k, back, z);
  wheel(k, front, 0);
  const rod = (a: V3, b: V3, t: number, c = d.paint, mat = 'gloss'): void => k.rod(mat, a, b, t, c, 8);
  // The bicycle: fork, frame, saddle, bars, cranks and the long chain.
  for (const s of [-1, 1]) {
    rod([0.74, 0.8, s * 0.035], [front, r, s * 0.05], 0.013);
    rod([0.69, 1.03, 0], [0.62, 1.07, s * 0.28], 0.012, STEEL, 'chrome');
    rod([0.62, 1.07, s * 0.28], [0.5, 1.06, s * 0.31], 0.017, 0x1c1a1a, 'trim');
    rod([0.14 + s * 0.12, 0.3 - s * 0.1, s * 0.09], [0.14, 0.3, s * 0.05], 0.009, STEEL, 'chrome');
    k.box('trim', 0.14 + s * 0.12, 0.29 - s * 0.1, s * 0.13, 0.09, 0.02, 0.07, 0x17181a);
    rod([0.14, 0.3, s * 0.05], [back + 0.2, 0.4, s * 0.16], 0.014);
  }
  rod([0.69, 1.03, 0], [0.75, 0.76, 0], 0.02);
  rod([0.74, 0.78, 0], [0.14, 0.3, 0], 0.024);
  rod([0.72, 0.88, 0], [0.02, 0.76, 0], 0.02);
  rod([0.14, 0.3, 0], [-0.03, 0.95, 0], 0.018);
  k.box('trim', -0.05, 0.94, 0, 0.27, 0.07, 0.17, 0x1c1a1a, 0.025);
  k.fine(() => {
    k.add('chrome', new THREE.TorusGeometry(0.085, 0.009, 4, 18).translate(0.14, 0.3, 0.045), STEEL);
    for (const y of [0.245, 0.375]) rod([0.14, y - 0.01, 0.045], [back, 0.33 + (y - 0.3) * 0.4, 0.045], 0.004, 0x2a2a2a, 'iron');
    // A bell, and a lamp that has never been seen to work.
    k.ball('brass', 0.6, 1.1, 0.12, 0.032, 0xd2a548, 0.8, 10);
  });
  k.tube('chrome', 0.8, 0.86, 0, 0.05, 0.05, 0.09, STEEL, 12);
  // The body: floor, sides that come up over the wheels, the bench in its fur.
  k.box('gloss', -0.55, 0.37, 0, 0.98, 0.045, 0.78, d.paint, 0.01);
  for (const s of [-1, 1]) {
    k.move(-0.76, 0, s * 0.415, () => {
      const p = new THREE.Shape(([[-0.33, 0.4], [0.3, 0.4], [0.36, 0.52], [0.3, 0.86], [0.1, 0.93], [-0.34, 1.0]] as const).map(([a, b]) => new THREE.Vector2(a, b)));
      k.add('gloss', new THREE.ExtrudeGeometry(p, { depth: 0.025, bevelEnabled: false }).translate(0, 0, -0.0125), d.paint, shade);
      k.box('brass', 0.0, 0.905, 0, 0.62, 0.03, 0.045, 0xd2a548, 0.008);
    });
    const guard = new THREE.TorusGeometry(r + 0.035, 0.05, 4, k.lean ? 9 : 16, Math.PI).scale(1, 1, 0.8).translate(back, r + 0.02, s * (side - 0.005));
    k.add('gloss', guard, d.paint, shade);
  }
  k.box('canvas', -0.72, 0.415, 0, 0.5, 0.2, 0.78, d.cloth);
  const fur = (x: number, y: number, z: number, i: number, big: number): void => k.add('sack', new THREE.SphereGeometry(big, k.lean ? 6 : 7, k.lean ? 4 : 5).scale(1, 0.72, 1).translate(x, y, z), d.spots !== undefined && i % 3 === 1 ? d.spots : d.fur, (_, n) => 0.74 + 0.26 * n.y);
  let i = 0;
  for (let a = 0; a < 3; a++) for (let b = 0; b < 5; b++) fur(-0.88 + a * 0.16, 0.63 + (a === 2 ? -0.012 : 0), -0.3 + b * 0.15, i++, 0.115);
  for (let a = 0; a < 3; a++) for (let b = 0; b < 5; b++) fur(-0.98 - a * 0.008, 0.8 + a * 0.15, -0.3 + b * 0.15, i++, 0.105);
  // The hood on its two hoops, with a scalloped edge.
  const W = 0.47;
  for (let q = 0; q + 1 < HOOD.length; q++) {
    const [[ax, ay], [bx, by]] = [HOOD[q]!, HOOD[q + 1]!];
    const [m, a] = [Math.hypot(bx - ax, by - ay), Math.atan2(by - ay, bx - ax)];
    k.move((ax + bx) / 2, (ay + by) / 2, 0, () => k.box('canvas', 0, -0.008, 0, m + 0.012, 0.016, W * 2, d.cloth), 0, 0, a);
  }
  for (const s of [-1, 1]) {
    const pts = HOOD.map(([x, y]): V3 => [x, y, s * W]);
    pts.slice(1).forEach((p, q) => k.rod('chrome', pts[q]!, p, 0.011, STEEL, 6));
    rod([-0.16, 1.84, s * W], [-0.44, 0.93, s * 0.43], 0.011, STEEL, 'chrome');
    k.fine(() => {
      for (let q = 0; q < 7; q++) k.poly('canvas', [[-1.0 + q * 0.12, 1.86 - Math.abs(q - 4) * 0.012, s * (W + 0.004)], [-0.88 + q * 0.12, 1.86 - Math.abs(q - 4) * 0.012, s * (W + 0.004)], [-0.94 + q * 0.12, 1.76 - Math.abs(q - 4) * 0.012, s * (W + 0.004)]] as V3[], q % 2 ? 0xd2a548 : d.cloth);
      // Lamps along both hoops, and a neon tube under the floor.
      for (let q = 0; q < 9; q++) {
        const t = (q / 8) * (HOOD.length - 1);
        const j = Math.min(HOOD.length - 2, Math.floor(t));
        const f = t - j;
        k.ball('lamp', HOOD[j]![0] * (1 - f) + HOOD[j + 1]![0] * f, HOOD[j]![1] * (1 - f) + HOOD[j + 1]![1] * f + 0.012, s * (W + 0.018), 0.02, [0xfff0c0, 0xffb0c8, 0xb8e0ff][q % 3]!, 1, 6);
      }
    });
    k.box('lamp', -0.6, 0.33, s * 0.33, 0.8, 0.02, 0.02, d.tube);
  }
  for (let q = 0; q < 7; q++) k.ball('lamp', -0.11, 1.835, -W + (q * W) / 3, 0.02, [0xfff0c0, 0xffb0c8, 0xb8e0ff][q % 3]!, 1, 6);
  // Paper flowers up the front of the hoops, and round the bars.
  const petals = [0xf4a0b8, 0xfff2e0, 0xf2c84a, 0xd84a6a];
  k.fine(() => {
    for (const s of [-1, 1]) for (let q = 0; q < 6; q++) {
      const t = (q + 0.5) / 6;
      k.add('sack', new THREE.IcosahedronGeometry(0.045, 0).translate(-0.16 - 0.28 * t, 1.84 - 0.91 * t, s * (W - 0.03 * t)), petals[(q + (s > 0 ? 1 : 0)) % 4]!, shade);
    }
    for (const z of [-0.14, -0.05, 0.05, 0.14]) k.add('sack', new THREE.IcosahedronGeometry(0.036, 0).translate(0.72, 1.06, z), petals[Math.round((z + 0.14) * 11) % 4]!, shade);
  });
  k.move(-0.56, 1.93, 0, () => {
    k.tube('brass', 0, 0, 0, 0.11, 0.12, 0.055, 0xd2a548, 14);
    for (let q = 0; q < 6; q++) {
      const a = (q / 6) * Math.PI * 2;
      k.add('brass', new THREE.ConeGeometry(0.034, 0.1, 5).translate(Math.cos(a) * 0.1, 0.1, Math.sin(a) * 0.1), 0xd2a548);
      k.ball('brass', Math.cos(a) * 0.1, 0.16, Math.sin(a) * 0.1, 0.014, 0xf4e2a8, 1, 6);
    }
  });
}

export const PEDICAB_MODELS: Record<string, (k: Kit) => void> = Object.fromEntries(Object.entries(PEDICABS.dress).map(([t, d]) => [t, (k: Kit) => pedicab(k, d)]));
