import * as THREE from 'three';
import { lookOf } from './dining';
import type { Kit } from './kit';
import { type Room, spots } from './taproom';

/**
 * GFX-MAP, step 436: barbers by their names. Sharp Practice hangs up its scissors, two metres of them; Fade Away goes from
 * black to white, walls, chairs and all; at Short Back the chairs have half a back, and a comb hangs over them.
 */
export interface Barber { wall: number; leather: readonly number[]; short?: boolean; fade?: boolean; hang?: (k: Kit) => void }
const STEEL = 0xb8c0c8;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.72 + 0.2 * n.y + 0.28 * Math.max(0, n.z);

function scissors(k: Kit): void {
  for (const s of [-1, 1]) {
    k.rod('shop', [s * 0.3, 0.12, 0], [s * 0.3, 0.62, 0], 0.006, 0x4a4a50, 4);
    k.move(0, 0, s * 0.012, () => {
      // Blade one way of the screw, ring the other.
      k.poly('shop', [[-0.02, -0.055, 0.008], [0.66, -0.012, 0.008], [0.7, 0.004, 0.008], [-0.02, 0.05, 0.008]], s > 0 ? 0xe2e8ee : STEEL);
      k.poly('shop', [[-0.02, 0.012, 0.0095], [0.68, 0.0, 0.0095], [0.7, 0.004, 0.0095], [-0.02, 0.05, 0.0095]], 0x8a949e);
      k.rod('shop', [0, 0, 0], [-0.3, 0.0, 0], 0.028, STEEL, 6);
      k.add('shop', new THREE.TorusGeometry(0.115, 0.026, 6, k.lean ? 14 : 22).scale(1.25, 1, 1).translate(-0.43, s * 0.03, 0), 0xb8262a, lit);
    }, 0, 0, s * 0.34);
  }
  k.ball('shop', 0, 0, 0.03, 0.034, 0xd8ae4c, 0.8, 8);
}

function comb(k: Kit): void {
  const C = 0x9a4a24;
  for (const s of [-0.42, 0.42]) k.rod('shop', [s, 0.1, 0], [s, 0.62, 0], 0.006, 0x4a4a50, 4);
  k.box('shop', 0, 0.03, 0, 1.3, 0.1, 0.035, C, 0.01);
  for (const s of [-1, 1]) k.box('shop', s * 0.62, -0.23, 0, 0.06, 0.28, 0.035, C);
  for (let x = -0.55, i = 0; x < 0.56; x += x < 0 ? 0.05 : 0.036, i++) k.box('shop', x, -0.22, 0, x < 0 ? 0.022 : 0.014, 0.26, 0.02, 0xb8602e);
}

const BARBERS: Readonly<Record<string, Barber>> = {
  'SHARP PRACTICE': { wall: 0x3a3f48, leather: [0x8a1c1c], hang: scissors },
  'SHORT BACK': { wall: 0x9ccab8, leather: [0xe8dcc0, 0x3f7a68], short: true, hang: comb },
  'FADE AWAY': { wall: 0xe8e8e8, leather: [0x161618, 0x3c3c3f, 0x68686c, 0x98989c, 0xc6c6c8, 0xf0f0ee], fade: true },
};
let byLook: Map<number, Barber> | undefined;
export function barberOf(look: number): Barber | undefined {
  byLook ??= new Map(Object.entries(BARBERS).map(([n, b]) => [lookOf(`sg:${n}`), b]));
  return byLook.get(look);
}

/** What is over the window, or the walls going from black to white. */
export function barberDress(k: Kit, q: Room, b: Barber): void {
  if (b.hang && q.depth >= 1.6) for (const x of spots(q, 3.6, 0.72)) k.move(x, 2.3, -0.8, () => b.hang!(k));
  if (!b.fade) return;
  const N = 9;
  const [lo, hi] = [0.02, 3.08];
  for (let i = 0; i < N; i++) {
    const [y0, y1] = [lo + ((hi - lo) * i) / N, lo + ((hi - lo) * (i + 1)) / N];
    const g = Math.round(20 + (225 * i) / (N - 1));
    const c = (g << 16) | (g << 8) | g;
    const z = -q.depth + 0.004;
    k.poly('shop', [[q.x0, y0, z], [q.x1, y0, z], [q.x1, y1, z], [q.x0, y1, z]], c);
    for (const e of [0, 1] as const) {
      if (q.open?.[e]) continue;
      const x = e ? q.x1 - 0.004 : q.x0 + 0.004;
      k.poly('shop', [[x, y0, -0.05], [x, y0, z], [x, y1, z], [x, y1, -0.05]], c);
    }
  }
}
