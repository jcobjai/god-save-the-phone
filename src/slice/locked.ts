import * as THREE from 'three';
import type { Kit, V3 } from './kit';

/**
 * GFX-MAP, step 332: what is locked to a bicycle rack (`src/map/lockedBikes.ts` says which), in the rack's own frame: along
 * x, leaning on it from +z. The near model and the far one (`lockedFar` in `Dressing.ts`) are made from these same numbers.
 */
export interface LockedPlan {
  /** Wheels: where, how big, the tyre's thickness. */
  wheels: { x: number; r: number; t: number }[];
  /** Tubes: from, to, how thick, colour, material. */
  tubes: [V3, V3, number, number, string][];
  /** Boxes: middle of the foot, size, colour, material. */
  boxes: [V3, V3, number, string][];
  guards: boolean;
  basket: boolean;
}

/** How it stands against the rack: out from it (m) and leaning (rad). */
export const LEAN = { off: 0.135, turn: -0.1 } as const;

export const STEEL = 0xa9adb1;
export const DARK = 0x17181a;

export function whole(o: { paint: number; r: number; t: number; low?: boolean; bars: 'flat' | 'up' | 'drop'; saddle: number; guards?: boolean; basket?: boolean }): LockedPlan {
  const { r, paint: c } = o;
  const [back, front]: V3[] = [[-0.52, r, 0], [0.54, r, 0]];
  const crank: V3 = [-0.08, r - 0.05, 0];
  const seat: V3 = [-0.22, 0.8, 0];
  const head: V3 = [0.33, 0.86, 0];
  const neck: V3 = [0.37, 0.7, 0];
  const tubes: LockedPlan['tubes'] = [
    [crank, seat, 0.016, c, 'paint'],
    [o.low ? [-0.12, 0.44, 0] : [-0.215, 0.76, 0], o.low ? [0.34, 0.8, 0] : head, 0.015, c, 'paint'],
    [crank, neck, 0.019, c, 'paint'],
    [head, neck, 0.02, c, 'paint'],
    [seat, [-0.235, 0.93, 0], 0.013, STEEL, 'chrome'],
    [head, [0.32, 0.98, 0], 0.013, STEEL, 'chrome'],
  ];
  for (const s of [-1, 1]) {
    tubes.push([[crank[0], crank[1], s * 0.03], [back![0], r, s * 0.05], 0.009, c, 'paint']);
    tubes.push([[seat[0], 0.76, s * 0.02], [back![0], r, s * 0.05], 0.008, c, 'paint']);
    tubes.push([[neck[0], neck[1], s * 0.045], [front![0], r, s * 0.05], 0.011, c, 'paint']);
    // The bars: straight, swept back, or a racer's.
    const [x, y] = [0.33, 0.98];
    if (o.bars === 'flat') tubes.push([[x, y, 0], [x - 0.03, y + 0.01, s * 0.29], 0.012, DARK, 'trim']);
    else if (o.bars === 'up') tubes.push([[x, y, 0], [x + 0.02, y + 0.07, s * 0.17], 0.011, STEEL, 'chrome'], [[x + 0.02, y + 0.07, s * 0.17], [x - 0.16, y + 0.07, s * 0.27], 0.014, 0x3a2618, 'trim']);
    else tubes.push([[x, y, 0], [x + 0.03, y, s * 0.2], 0.013, DARK, 'trim'], [[x + 0.03, y, s * 0.2], [x + 0.13, y - 0.03, s * 0.2], 0.014, DARK, 'trim'], [[x + 0.13, y - 0.03, s * 0.2], [x + 0.02, y - 0.14, s * 0.2], 0.014, DARK, 'trim']);
    // Cranks and pedals.
    const foot: V3 = [crank[0] + s * 0.12, crank[1] - s * 0.11, s * 0.06];
    tubes.push([[crank[0], crank[1], s * 0.05], foot, 0.009, STEEL, 'chrome']);
  }
  const boxes: LockedPlan['boxes'] = [[[-0.25, 0.925, 0], [0.26, 0.055, 0.13], o.saddle, 'trim']];
  for (const s of [-1, 1]) boxes.push([[crank[0] + s * 0.12, crank[1] - s * 0.11 - 0.01, s * 0.1], [0.09, 0.02, 0.07], DARK, 'trim']);
  return { wheels: [{ x: back![0], r, t: o.t }, { x: front![0], r, t: o.t }], tubes, boxes, guards: !!o.guards, basket: !!o.basket };
}

/** By kind, from 1: a black roadster, a shopping bicycle, a racer, a mountain bicycle, and what is left of somebody's. */
export const LOCKED: readonly LockedPlan[] = [
  whole({ paint: 0x1c2a26, r: 0.34, t: 0.018, bars: 'flat', saddle: 0x2a1c14, guards: true }),
  whole({ paint: 0x9cc4bd, r: 0.33, t: 0.019, low: true, bars: 'up', saddle: 0x6a4326, guards: true, basket: true }),
  whole({ paint: 0xb3271f, r: 0.34, t: 0.012, bars: 'drop', saddle: DARK }),
  whole({ paint: 0x2f5f9a, r: 0.335, t: 0.028, bars: 'flat', saddle: DARK }),
  { wheels: [{ x: 0.1, r: 0.34, t: 0.016 }], tubes: [[[0.1, 0.34, -0.055], [0.1, 0.34, 0.055], 0.012, STEEL, 'chrome']], boxes: [], guards: false, basket: false },
];

/** A bicycle in full, upright, along x. */
export function cycle(k: Kit, P: LockedPlan): void {
  for (const { x, r, t } of P.wheels) {
    const R = r - t;
    k.add('tyre', new THREE.TorusGeometry(R, t, 6, 28).translate(x, r, 0), 0x18181a);
    k.add('chrome', new THREE.TorusGeometry(R - t - 0.006, 0.009, 4, 28).translate(x, r, 0), 0xb8bcc0);
    const hub = R - t - 0.01;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      k.rod('chrome', [x + Math.cos(a) * 0.018, r + Math.sin(a) * 0.018, i % 2 ? 0.028 : -0.028], [x + Math.cos(a + 0.25) * hub, r + Math.sin(a + 0.25) * hub, 0], 0.0016, 0xc8ccd0, 3);
    }
    k.rod('chrome', [x, r, -0.055], [x, r, 0.055], 0.014, 0x888888, 8);
    if (P.guards) k.add('trim', new THREE.TorusGeometry(r + 0.018, 0.016, 5, 14, 2.3).rotateZ(x < 0 ? 0.75 : 0.35).scale(1, 1, 1.5).translate(x, r, 0), DARK);
  }
  for (const [a, b, r, c, mat] of P.tubes) k.rod(mat, a, b, r, c, 8);
  for (const [[x, y, z], [w, h, d], c, mat] of P.boxes) k.box(mat, x, y, z, w, h, d, c, Math.min(h, d) * 0.4);
  if (P.boxes.length) {
    // Chainring, the chain's two runs, and the back lamp.
    const { r } = P.wheels[0]!;
    k.add('chrome', new THREE.TorusGeometry(0.088, 0.008, 4, 20).translate(-0.08, r - 0.05, 0.045), 0x77797c);
    for (const s of [-1, 1]) k.rod('trim', [-0.08, r - 0.05 + s * 0.088, 0.045], [-0.52, r + s * 0.035, 0.045], 0.005, 0x1a1a1a, 4);
    k.box('gloss', -0.262, 0.84, 0, 0.03, 0.05, 0.035, 0x9a1a16, 0.008);
  }
  if (P.basket) {
    for (const y of [0.74, 0.84, 0.96]) for (const s of [-1, 1]) {
      k.rod('timber', [0.4, y, s * 0.14], [0.66, y, s * 0.15], 0.009, 0xa87a44, 5);
      k.rod('timber', [s < 0 ? 0.4 : 0.66, y, -0.15], [s < 0 ? 0.4 : 0.66, y, 0.15], 0.009, 0xa87a44, 5);
    }
    k.box('timber', 0.53, 0.75, 0, 0.24, 0.19, 0.27, 0xb98a52);
    k.box('trim', 0.53, 0.941, 0, 0.21, 0.002, 0.24, 0x2a1c10);
  }
}

/** The near one, with its lock. */
export function lockedBike(k: Kit, kind: number): void {
  const P = LOCKED[kind - 1]!;
  k.move(0, 0, LEAN.off, () => cycle(k, P), 0, LEAN.turn);
  // The lock: a shackle round the rack and the frame, or the wheel.
  const [x, y] = P.boxes.length ? [-0.3, 0.62] : [-0.3, 0.42];
  k.add('trim', new THREE.TorusGeometry(0.085, 0.012, 6, 18).rotateX(Math.PI / 2 - 0.5).translate(x, y, 0.055), 0x1f3f7a);
  k.box('trim', x, y - 0.06, 0.12, 0.17, 0.045, 0.04, DARK, 0.012);
}
