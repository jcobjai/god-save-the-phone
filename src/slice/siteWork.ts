import * as THREE from 'three';
import { GFX } from '../config';
import type { Rng } from '../core/rng';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 455: what is under way on a building site's frame (`site.ts`): bays being walled in brick, block and board
 * or hung with netting, fewer the higher one looks; bricks, blocks and bags on pallets; shutters round the next columns;
 * tube lamps on a wire under every floor. The first thing in, before there is a roof, is the throne.
 */
export interface Frame {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  floors: number;
  /** The side with the scaffolding: 1 is z1, -1 z0. */
  front: 1 | -1;
}
const S = GFX.site;
const W = S.work;
const BRICK = ['brickStock', 'brickRed'] as const;
const BLOCK = 0xa9a9a4;
const NET = 0x2f6b4a;
const SILVER = 0xc9ccc8;
const PLY = 0xc79a55;
const GILT = 0xe2b64e;
const CRIMSON = 0x8c1626;
const SHIRT = 0x33405a;

const mul = (c: number, by: number): number => new THREE.Color(c).multiplyScalar(by).getHex();

/** A bay `w` by `h` from x = 0, its face at z = 0, walled round a window. */
function walled(k: Kit, mat: string, w: number, h: number, color: number): void {
  const [a, b] = [w * 0.27, w * 0.73];
  const t = W.thick;
  const [sill, head] = [0.95, 2.5];
  k.box(mat, w / 2, 0, -t / 2, w, sill, t, color);
  k.box(mat, w / 2, head, -t / 2, w, h - head, t, color);
  k.box(mat, a / 2, sill, -t / 2, a, head - sill, t, color);
  k.box(mat, (b + w) / 2, sill, -t / 2, w - b, head - sill, t, color);
  k.box('concrete', w / 2, head, -t / 2 + 0.01, b - a + 0.3, 0.2, t, 0xcfcbc0);
}

/** One being laid: racked back a course at a time, the line still up, and a board of mortar. */
function laying(k: Kit, mat: string, w: number, color: number, r: Rng): void {
  const steps = 7;
  const [low, high] = [0.45 + r.next() * 0.3, 1.7 + r.next() * 0.9];
  const way = r.next() < 0.5;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const y = Math.round((low + (high - low) * (way ? t : 1 - t) ** 1.5) / 0.075) * 0.075;
    k.box(mat, ((i + 0.5) * w) / steps, 0, -W.thick / 2, w / steps, y, W.thick, color);
  }
  k.rod('canvas', [0, low + 0.08, 0.005], [w, low + 0.08, 0.005], 0.006, 0xe85a2a, 4);
}

/** Boards of insulation, taped at the joints. */
function boarded(k: Kit, w: number, h: number): void {
  const n = 4;
  for (let i = 0; i < n; i++) k.box('paint', ((i + 0.5) * w) / n, 0, -0.09, w / n - 0.015, h, 0.07, mul(SILVER, 0.92 + 0.08 * (i % 2)));
  for (const y of [h * 0.33, h * 0.67]) k.box('paint', w / 2, y, -0.05, w, 0.07, 0.012, 0x9ea4a4);
}

/** Netting over the bay, tied at the top and slack below. */
function netted(k: Kit, w: number, h: number, r: Rng): void {
  const n = 5;
  const x = (i: number): number => (i * w) / n;
  const z = Array.from({ length: n + 1 }, (_, i) => (i % 2 ? -0.13 : -0.03) - r.next() * 0.04);
  for (let i = 0; i < n; i++) {
    const quad = [[x(i), 0.1, z[i]! - 0.02], [x(i + 1), 0.1, z[i + 1]! - 0.02], [x(i + 1), h, -0.05], [x(i), h, -0.05]] as const;
    const tone = mul(NET, 0.85 + r.next() * 0.3);
    k.poly('canvas', quad, tone);
    k.poly('canvas', [...quad].reverse().map(([a, b, c]) => [a, b, c - 0.004] as const), mul(tone, 0.7));
  }
}

/** A pallet, and on it: 0 bricks, 1 blocks, 2 bags under a sheet, 3 boards. */
function pallet(k: Kit, kind: number, brick: string): void {
  for (const z of [-0.4, 0, 0.4]) k.box('timber', 0, 0, z, 1.15, 0.1, 0.1, 0x9a7a50);
  k.box('timber', 0, 0.1, 0, 1.2, 0.03, 0.98, 0xb09468);
  if (kind === 0) k.box(brick, 0, 0.13, 0, 1.02, 0.85, 0.9, 0xffffff);
  else if (kind === 1) for (let i = 0; i < 3; i++) k.box('concrete', (i % 2) * 0.03, 0.13 + i * 0.23, 0, 1.05, 0.215, 0.92, mul(BLOCK, 1 - i * 0.04));
  else if (kind === 2) {
    for (let i = 0; i < 4; i++) k.box('canvas', (i % 2) * 0.04 - 0.02, 0.13 + i * 0.13, 0, 1.08, 0.12, 0.84, 0xcac4b4, 0.03);
    k.box('canvas', 0, 0.62, 0, 1.14, 0.08, 0.92, 0x3a6ea5, 0.02);
  } else for (let i = 0; i < 5; i++) k.box('timber', 0, 0.13 + i * 0.05, (i % 2) * 0.03, 1.2, 0.04, 0.95, mul(PLY, 0.9 + (i % 2) * 0.1));
}

/** Under a dust sheet that has slipped. */
function throne(k: Kit): void {
  for (let i = 0; i < W.pallets; i++) k.move(0, i * 0.13, 0, () => {
    for (const z of [-0.45, 0, 0.45]) k.box('timber', 0, 0, z, 1.3, 0.1, 0.1, 0x9a7a50);
    k.box('timber', 0, 0.1, 0, 1.34, 0.03, 1.1, 0xb09468);
  }, i * 0.03);
  k.move(0, W.pallets * 0.13, 0, () => {
    k.box('canvas', 0, 0, 0.06, 1.24, 0.02, 1.06, CRIMSON);
    for (const x of [-0.38, 0.38]) for (const z of [-0.3, 0.32]) k.box('brass', x, 0.02, z, 0.1, z > 0 ? 0.72 : 0.5, 0.1, GILT, 0.01);
    k.box('brass', 0, 0.3, 0.01, 0.86, 0.09, 0.74, GILT, 0.01);
    k.box('canvas', 0, 0.39, 0.03, 0.7, 0.1, 0.62, CRIMSON, 0.03);
    for (const x of [-0.4, 0.4]) k.box('brass', x, 0.7, 0.02, 0.1, 0.07, 0.72, GILT, 0.01);
    k.box('brass', 0, 0.5, -0.33, 0.9, 1.2, 0.09, GILT, 0.01);
    k.box('canvas', 0, 0.66, -0.28, 0.66, 0.92, 0.04, CRIMSON, 0.01);
    for (const x of [-0.42, 0.42]) k.ball('brass', x, 1.78, -0.33, 0.075, GILT, 1, 10);
    k.add('brass', new THREE.CylinderGeometry(0.45, 0.45, 0.08, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, 1.7, -0.33), GILT);
    k.ball('brass', 0, 2.2, -0.33, 0.09, GILT, 1, 10);
    k.box('canvas', -0.3, 1.0, -0.4, 0.5, 0.74, 0.05, 0xe4dfd2, 0.02);
  });
}

/** Where on the top floor it is, and which way it looks. */
const throneAt = (f: Frame): { x: number; z: number; yaw: number } => ({ x: f.x1 - 1.5, z: f.front > 0 ? f.z1 - 1.5 : f.z0 + 1.5, yaw: f.front > 0 ? Math.PI / 5 : (Math.PI * 4) / 5 });

/** Step 461: who is up there: a few by the edge, at work or with their tea, and one trying the throne. */
export function hands(k: Kit, f: Frame, r: Rng): void {
  const top = f.floors * S.storey;
  const t = throneAt(f);
  k.somebody(t.x, top + W.pallets * 0.13, t.z, t.yaw, SHIRT, 0, true, 'cup');
  const n = Math.max(1, Math.round((f.x1 - f.x0) / S.bay));
  const step = (f.x1 - f.x0) / n;
  for (const side of [1, -1] as const) {
    // Not the bay the throne is in, nor two in one.
    const free = Array.from({ length: n - (side === f.front ? 1 : 0) }, (_, i) => i);
    for (let c = 0; c < W.hands && free.length; c++) {
      const i = free.splice(r.int(free.length), 1)[0]!;
      const tea = r.next() < 0.5;
      k.somebody(f.x0 + (i + 0.35 + r.next() * 0.3) * step, top, side > 0 ? f.z1 - 0.7 : f.z0 + 0.7, (side > 0 ? 0 : Math.PI) + (tea ? 0 : Math.PI * 0.5) + (r.next() - 0.5) * 1.2, SHIRT, tea ? 0 : 1, false, tea ? 'cup' : undefined);
    }
  }
}

export function underWay(k: Kit, f: Frame, r: Rng): void {
  const [w, d] = [f.x1 - f.x0, f.z1 - f.z0];
  const [nx, nz] = [Math.max(1, Math.round(w / S.bay)), Math.max(1, Math.round(d / S.bay))];
  const brick = BRICK[r.int(BRICK.length)]!;
  const high = S.storey - 0.28;
  // Side by side, x along it and z out: the same bays as the columns make.
  const sides = [
    { n: nx, L: w, at: [f.x0, f.z1], yaw: 0 }, { n: nz, L: d, at: [f.x1, f.z1], yaw: Math.PI / 2 },
    { n: nx, L: w, at: [f.x1, f.z0], yaw: Math.PI }, { n: nz, L: d, at: [f.x0, f.z0], yaw: -Math.PI / 2 },
  ] as const;
  for (let y = 0; y < f.floors; y++)
    for (const s of sides)
      k.move(s.at[0], y * S.storey, s.at[1], () => {
        const step = (s.L - 0.6) / s.n;
        for (let i = 0; i < s.n; i++) {
          const kind = r.next();
          const [share, bay] = [W.done[Math.min(y, W.done.length - 1)]!, step - 0.42];
          if (kind > share) continue;
          k.move(0.3 + i * step + 0.21, 0, -0.12, () => {
            const t = kind / share;
            if (t < 0.34) walled(k, brick, bay, high, 0xffffff);
            else if (t < 0.55) laying(k, brick, bay, 0xffffff, r);
            else if (t < 0.7) walled(k, 'concrete', bay, high, BLOCK);
            else if (t < 0.84) boarded(k, bay, high);
            else netted(k, bay, high, r);
          });
        }
      }, s.yaw);
  // What it is made of, where the hoist left it: within sight of the edges.
  for (let y = 0; y <= f.floors; y++)
    for (let i = 0; i < W.stacks; i++) {
      const [along, side] = [r.next(), r.next() < 0.5];
      const x = f.x0 + 1.4 + along * (w - 2.8);
      if (y === f.floors && x > f.x1 - 5) continue;
      k.move(x, y * S.storey, side ? f.z1 - 1.5 : f.z0 + 1.5, () => pallet(k, r.int(4), brick), r.next() * 0.3 - 0.15);
    }
  // The next columns: shutters up round some of the bars.
  const top = f.floors * S.storey;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    if (r.next() > W.shutters || (i === nx && j === (f.front > 0 ? nz : 0))) continue;
    const [x, z] = [f.x0 + 0.3 + (i * (w - 0.6)) / nx, f.z0 + 0.3 + (j * (d - 0.6)) / nz];
    k.box('timber', x, top, z, 0.5, 2.6, 0.5, PLY);
    for (const h of [0.4, 1.2, 2]) k.box('paint', x, top + h, z, 0.58, 0.09, 0.58, 0xb5472c);
  }
  // Tubes on a wire.
  for (let y = 0; y < f.floors; y++)
    for (const z of [f.z0 + W.lamps.in, f.z1 - W.lamps.in]) {
      const h = y * S.storey + high - W.lamps.drop;
      const n = Math.max(2, Math.round(w / W.lamps.each));
      k.rod('iron', [f.x0 + 0.6, h + 0.1, z], [f.x1 - 0.6, h + 0.1, z], 0.012, 0x1c1e20, 4);
      for (let i = 0; i < n; i++) k.box('bulb', f.x0 + ((i + 0.5) * w) / n, h - 0.05, z, 1.2, 0.1, 0.12, 0xfff0d0);
    }
  const t = throneAt(f);
  k.move(t.x, top, t.z, () => throne(k), t.yaw);
}
