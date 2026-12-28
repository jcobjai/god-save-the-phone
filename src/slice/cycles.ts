import * as THREE from 'three';
import type { Kit } from './kit';
import { LOCKED } from './locked';
import { finery, saddle } from './newBike';
import { type Room, spots } from './taproom';
import { tools } from './trades';
import { bench } from './workbench';

/**
 * GFX-MAP, step 427: a bicycle shop. Real bicycles, of the kinds that are locked up in the street (`locked.ts`), new;
 * one up on the stand with its wheel going round and somebody at it; more hung along the wall; and in the window, roped
 * off as an ancestor, a penny-farthing.
 */
const PAINTS = [0xc8402f, 0x2f7f86, 0xe9c24a, 0x2f4a66, 0xf2efe6, 0x4f7a4a, 0xd87a5a] as const;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.72 + 0.2 * n.y + 0.2 * Math.max(0, n.z);

/** Step 572: a tyre, its two sides and its tread. What is within, against the rim, is not made: so it may have nearly twice the corners. */
const tyre = (R: number, t: number, seg: number): THREE.BufferGeometry =>
  new THREE.LatheGeometry([[R - t, t * 0.55], [R + t, t * 0.6], [R + t, -t * 0.6], [R - t, -t * 0.55]].map(([a, b]) => new THREE.Vector2(a!, b!)), seg).rotateX(Math.PI / 2);

function wheel(k: Kit, x: number, y: number, R: number, t: number, spokes: number, spin = false): void {
  const seg = Math.round((k.lean ? 28 : 36) * (R > 0.5 ? 1.4 : R < 0.25 ? 0.7 : 1));
  k.add('shop', tyre(R, t, seg).translate(x, y, 0), 0x18181a, lit);
  k.add('shop', new THREE.RingGeometry(R - t - 0.016, R - t + 0.003, seg, 1).translate(x, y, 0), 0xb8bcc0, lit);
  const rays = (mat: string): void => {
    for (let i = 0; i < spokes; i++) k.add(mat, new THREE.PlaneGeometry(R - t - 0.01, 0.0045).translate((R - t) / 2, 0, 0).rotateZ((i * Math.PI * 2) / spokes).translate(x, y, 0.004), 0xd0d4d8);
    // (Something on it, to see it go round by.)
    if (spin) k.add(mat, new THREE.PlaneGeometry(0.06, 0.035).translate(R * 0.62, 0, 0).translate(x, y, 0.008), 0xff8a2a);
  };
  if (spin) k.turning(x, y, () => rays('turn'), true);
  else k.fine(() => rays('shop'));
  k.rod('shop', [x, y, -0.05], [x, y, 0.05], 0.016, 0x8a8e92, 7);
}

/** One of the kinds in `LOCKED`, painted `paint`, along x, its wheels on y 0. */
function cycle(k: Kit, kind: number, paint: number, spin = false, far = false): void {
  const P = LOCKED[kind]!;
  for (const [i, { x, r, t }] of P.wheels.entries()) wheel(k, x, r, r - t, t, 14, spin && i === 0);
  // (Open: every end of them is within another, a hub or a grip.)
  for (const [a, b, r, c, m] of P.tubes) k.rod('shop', a, b, r, m === 'paint' ? paint : c, 5, true);
  // (The first of its boxes is its saddle.)
  saddle(k, P.boxes[0]![0][0], P.boxes[0]![0][1], P.boxes[0]![2] === 0x17181a ? 0x34363a : P.boxes[0]![2]);
  for (const [[x, y, z], [w, h, d], c] of P.boxes.slice(1)) k.box('shop', x, y, z, w, h, d, c);
  finery(k, kind, paint, far);
  k.add('shop', new THREE.TorusGeometry(0.085, 0.009, 3, 14).translate(-0.08, P.wheels[0]!.r - 0.05, 0.045), 0x77797c);
  for (const s of [-1, 1]) k.rod('shop', [-0.08, P.wheels[0]!.r - 0.05 + s * 0.085, 0.045], [-0.52, P.wheels[0]!.r + s * 0.035, 0.045], 0.005, 0x1a1a1a, 3, true);
}

function ancestor(k: Kit): void {
  const black = 0x202226;
  wheel(k, 0.25, 0.68, 0.665, 0.014, 26);
  wheel(k, -0.6, 0.2, 0.19, 0.012, 10);
  const spine = [[0.2, 1.42], [0.02, 1.36], [-0.18, 1.12], [-0.38, 0.72], [-0.52, 0.38], [-0.6, 0.2]] as const;
  spine.slice(1).forEach((p, i) => k.rod('shop', [spine[i]![0], spine[i]![1], 0], [p[0], p[1], 0], 0.017, black, 6));
  for (const s of [-1, 1]) {
    k.rod('shop', [0.25, 0.68, s * 0.06], [0.2, 1.44, s * 0.03], 0.011, black, 5);
    k.rod('shop', [0.2, 1.46, 0], [0.12, 1.4, s * 0.27], 0.01, 0xb8bcc0, 5);
    k.rod('shop', [0.25, 0.68, s * 0.07], [0.25 + s * 0.08, 0.68 - s * 0.11, s * 0.08], 0.009, 0xb8bcc0, 5);
  }
  k.box('shop', -0.02, 1.42, 0, 0.26, 0.05, 0.14, 0x6a3a20, 0.018);
}

export function cycleShop(k: Kit, q: Room): void {
  const { m, w, back, r, box, pick } = tools(k, q);
  const at = (x: number, y: number, z: number, build: () => void, yaw = 0): void => k.move(x, y, z, build, yaw);
  // The window.
  const places = spots(q, 1.9, 0.92);
  if (q.depth > 1.1)
    places.forEach((x, i) => {
      const old = i === (q.look % 2) && places.length > 1;
      k.box('shop', x, 0, -0.52, 1.42, old ? 0.16 : 0.07, 0.5, old ? 0x7a1c2a : 0xcdb48c);
      at(x, old ? 0.16 : 0.07, -0.52, () => (old ? at(-0.07, 0, 0, () => ancestor(k)) : k.move(0, 0, 0, () => cycle(k, i % 4, pick(PAINTS)), 0)));
      if (!old) return;
      for (const e of [-0.66, 0.66]) {
        k.tube('shop', x + e, 0.16, -0.31, 0.014, 0.014, 0.6, 0xd6b060, 7);
        k.ball('shop', x + e, 0.78, -0.31, 0.03, 0xd6b060, 1, 7);
      }
      for (let j = 0; j < 8; j++) {
        const rope = (t: number): number => 0.7 - 0.2 * (1 - (2 * t - 1) ** 2);
        k.rod('shop', [x - 0.66 + j * 0.165, rope(j / 8), -0.31], [x - 0.66 + (j + 1) * 0.165, rope((j + 1) / 8), -0.31], 0.013, 0xa8283a, 5);
      }
    });
  // Along the back wall: bicycles on hooks over a bench of drawers, helmets between, tyres over all.
  if (q.depth > 1.3) {
    box(m, 0, back + 0.24, w - 0.2, 0.86, 0.42, 0x3a4a52);
    box(m, 0.86, back + 0.25, w - 0.16, 0.05, 0.46, 0xb98a54);
    const n = Math.max(1, Math.round((w - 0.3) / 0.5));
    for (let i = 0; i < n; i++) for (const y of [0.1, 0.35, 0.6]) {
      const x = q.x0 + 0.15 + ((w - 0.3) * (i + 0.5)) / n;
      box(x, y, back + 0.452, (w - 0.3) / n - 0.04, 0.21, 0.008, 0x4c6069);
      k.fine(() => box(x, y + 0.1, back + 0.46, 0.09, 0.016, 0.014, 0xd0d4d8));
    }
    const places = Math.max(1, Math.floor((w - 0.6) / 0.62));
    for (let i = 0; i < places; i++) bench(k, q.x0 + 0.3 + ((w - 0.6) * (i + 0.5)) / places, 0.91, back + 0.25, i + q.look % 6);
    const h = Math.floor((w - 0.3) / 1.95);
    for (let i = 0; i < h; i++) {
      const x = m + (i - (h - 1) / 2) * 1.95;
      at(x, 1.24, back + 0.32, () => cycle(k, (i + 1) % 4, PAINTS[(i * 3 + q.look) % PAINTS.length]!, false, true));
      for (const e of [-0.2, 0.3]) k.rod('shop', [x + e, 2.02, back + 0.02], [x + e, 2.02, back + 0.36], 0.014, 0x2a2c2e, 5);
    }
    const nT = Math.floor((w - 0.4) / 0.62);
    for (let i = 0; i < nT; i++) k.add('shop', tyre(0.26, 0.028, 26).translate(m + (i - (nT - 1) / 2) * 0.62, 2.62, back + 0.06), 0x1c1c1e, lit);
  }
  // The stand, a wheel going round, and whoever made it.
  if (q.depth > 3 && w > 3.6) {
    const x = q.d0 - q.x0 > q.x1 - q.d1 ? Math.max(q.x0 + 1, q.d0 - 1.5) : Math.min(q.x1 - 1.2, q.d1 + 1.5);
    const z = -1.75;
    for (const [dx, dz] of [[-0.3, 0.25], [0.3, 0.25], [0, -0.3]] as const) k.rod('shop', [x, 0.12, z], [x + dx, 0.02, z + dz], 0.018, 0xc8402f, 6);
    k.rod('shop', [x, 0.1, z], [x, 1.24, z], 0.022, 0xc8402f, 7);
    at(x + 0.2, 0.5, z + 0.12, () => cycle(k, 2, pick(PAINTS), true));
    k.somebody(x - 0.35, 0.02, z - 0.55, 0.25, 0x22262a, 0x20463a);
    if (w > 5.5) k.somebody(m + (x > m ? -0.9 : 0.9), 0.02, z - 0.1, r.next() * 2 - 1, pick([0x8a3a2f, 0x2f4f6a, 0xd6c9a8]));
  }
}
