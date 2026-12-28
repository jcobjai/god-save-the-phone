import * as THREE from 'three';
import { Faces } from './faces';
import type { Kit } from './kit';
import { jars, sealer, teaCup, urn } from './pearlBar';
import { type Room, spots } from './taproom';
import { tools } from './trades';

const PEARL = 0xfaf2ea;
const GILT = 0xd8b060;
const ROSE = 0x8e2f52;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.7 + 0.24 * n.y + 0.22 * Math.max(0, n.z);
type P = readonly [number, number, number];

/** A white glove standing up from its wrist at (x, y, z), closed on a string of pearls; `s` times life. */
function clutch(k: Kit, x: number, y: number, z: number, s: number): void {
  const at = (p: P): THREE.Vector3 => new THREE.Vector3(x + p[0] * s, y + p[1] * s, z + p[2] * s);
  const GLOVE = 0xf6f2f4;
  const bend = (pts: readonly P[], r: number): void => k.add('shop', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(at)), 8, r * s, k.lean ? 6 : 9), GLOVE, lit);
  // The cuff, with its button, and the back of the hand.
  k.add('shop', new THREE.LatheGeometry([[0.045, 0], [0.036, 0.03], [0.031, 0.09], [0.04, 0.125]].map(([a, b]) => new THREE.Vector2(a! * s, b! * s)), 14).translate(x, y, z), GLOVE, lit);
  k.ball('shop', x, y + 0.05 * s, z + 0.036 * s, 0.006 * s, GILT, 1, 6);
  k.add('shop', new THREE.SphereGeometry(1, 14, 10).scale(0.046 * s, 0.055 * s, 0.026 * s).translate(x, y + 0.165 * s, z), GLOVE, lit);
  for (let i = 0; i < 4; i++) {
    const [fx, up] = [-0.034 + i * 0.0225, [0.2, 0.212, 0.21, 0.198][i]!];
    bend([[fx, up - 0.03, 0.004], [fx, up + 0.008, 0.018], [fx, up - 0.004, 0.05], [fx, up - 0.036, 0.056], [fx, up - 0.05, 0.034]], 0.0112);
  }
  bend([[0.036, 0.13, 0.006], [0.056, 0.155, 0.03], [0.036, 0.17, 0.056], [0.012, 0.172, 0.062]], 0.0125);
  // The string goes through the fist, and down both sides to where it lies.
  const string = new THREE.CatmullRomCurve3(([[-0.02, 0.006, 0.12], [-0.1, 0.006, 0.09], [-0.115, 0.02, 0.05], [-0.085, 0.1, 0.05], [-0.05, 0.172, 0.05], [0, 0.18, 0.045], [0.05, 0.172, 0.05], [0.085, 0.1, 0.05], [0.115, 0.02, 0.05], [0.1, 0.006, 0.09], [0.02, 0.006, 0.12]] as const).map(at));
  const n = k.lean ? 30 : 44;
  for (let i = 0; i <= n; i++) {
    const p = string.getPointAt(i / n);
    k.add('shop', new THREE.SphereGeometry(0.0085 * s, 7, 5).translate(p.x, p.y, p.z), PEARL, lit);
  }
}

/** Cups of it, close to; across the street a drum each. */
function cups(k: Kit, q: Room, at: readonly (readonly [x: number, y: number, z: number, tea: number])[]): void {
  if (!at.length) return;
  const by = q.shade(new THREE.Vector3(...(at[0]!.slice(0, 3) as [number, number, number])), new THREE.Vector3(0, 0, 1));
  k.fine(() => {
    const o = new Faces();
    for (const [i, [x, y, z, tea]] of at.entries()) teaCup(o, by, x, y, z, tea, i);
    o.put(k);
  });
  k.afar(() => {
    for (const [x, y, z, tea] of at) k.tube('shop', x, y, z, 0.046, 0.062, 0.19, tea, 6);
  });
}
const TEAS = [0xc98a5a, 0xf2a0c0, 0x9ac96a, 0xe9d9b8, 0x8a5ac0, 0xe8b04a] as const;

/** GFX-MAP, step 488: what pearl clutchers sells, and what it is called after. */
export function pearlParlour(k: Kit, q: Room): void {
  const { m, w, back, box, pick, across } = tools(k, q);
  // The window: the hand on its cushion, on the longer side of the door, and cups by threes either side.
  const places = spots(q, 0.42, 0.21);
  const far = Math.max(q.x1 - q.d1, q.d0 - q.x0);
  const hand = far < 0.8 ? undefined : q.x1 - q.d1 >= q.d0 - q.x0 ? q.d1 + Math.max(0.45, far * 0.3) : q.d0 - Math.max(0.45, far * 0.3);
  const inWindow: [number, number, number, number][] = [];
  for (const x of places) {
    box(x, 0, -0.32, 0.41, 0.5, 0.44, 0xb8587c);
    if (hand !== undefined && Math.abs(x - hand) < 0.5) continue;
    for (const [i, dx, dz] of [[0, -0.1, -0.24], [1, 0.1, -0.24], [2, 0, -0.42]] as const) {
      if (i === 2) box(x, 0.5, -0.42, 0.2, 0.12, 0.18, ROSE);
      inWindow.push([x + dx, i === 2 ? 0.62 : 0.5, dz, pick(TEAS)]);
    }
  }
  for (const left of [true, false]) cups(k, q, inWindow.filter(([x]) => x < q.d0 === left));
  if (hand !== undefined) {
    const side = Math.min(0.62, far - 0.16);
    box(hand, 0.5, -0.32, side, 0.16, 0.42, 0xf2e8ea);
    for (const y of [0.5, 0.645]) box(hand, y, -0.32, side + 0.02, 0.016, 0.44, GILT);
    box(hand, 0.66, -0.32, side - 0.08, 0.06, 0.36, ROSE, k.lean ? 0 : 0.025);
    // Dark velvet behind, for a white glove to be seen against.
    box(hand, 0.5, -0.575, side + 0.06, 1.02, 0.02, GILT);
    box(hand, 0.52, -0.56, side, 0.98, 0.02, 0x4a1428);
    clutch(k, hand, 0.715, -0.4, Math.min(2.3, side * 3.6));
  }
  if (q.depth < 1.8) return;
  // The necklace: lamps, the greatest in the middle, let down between hooks in the ceiling.
  const z = -1.05;
  const [a, b] = [q.x0 + 0.22, q.x1 - 0.22];
  const swags = Math.max(1, Math.round(w / 3));
  const each = (b - a) / swags;
  for (let s = 0; s < swags; s++) {
    const n = Math.max(8, Math.round(each / 0.15));
    for (let i = s ? 1 : 0; i <= n; i++) {
      const t = i / n;
      const mean = 1 - (2 * t - 1) ** 2;
      k.ball('bulb', a + each * (s + t), 2.93 - mean * 0.5, z, 0.04 + 0.04 * mean, 0xffeedd, 1, k.lean ? 7 : 12);
    }
    k.tube('shop', a + each * (s + 1), 2.94, z, 0.03, 0.05, 0.15, GILT, 8);
  }
  k.tube('shop', a, 2.94, z, 0.03, 0.05, 0.15, GILT, 8);
  // The counter: a rose front in scallops, and what is shaken, sealed and drawn off on it.
  const cz = Math.max(back + 0.75, -2.3);
  if (cz > -1.35) return;
  box(m, 0, cz, w - 1.2, 1, 0.5, 0xc4688c);
  box(m, 1, cz, w - 1.1, 0.05, 0.58, 0xf6eef0);
  const n = Math.round((w - 1.2) / 0.3);
  const step = (w - 1.2) / n;
  for (let row = 0; row < 3; row++) for (let i = 0; i < n; i++) {
    k.add('shop', new THREE.CircleGeometry(step * 0.47, k.lean ? 8 : 12, Math.PI, Math.PI).translate(m - (w - 1.2) / 2 + step * (i + 0.5), 0.92 - row * 0.28, cz + 0.262 + 0.006 * (2 - row)), row % 2 ? 0xe6a4bc : 0xf4d4de);
  }
  const top = across(0.42, 0.85);
  // (Step 693: `pearlBar.ts`: urns, a sealer, cups one can see into.)
  const served: [number, number, number, number][] = [];
  top.forEach((x, i) => {
    if (i % 4 === 0) urn(k, q.shade, x, 1.05, cz, TEAS[(i >> 2) % TEAS.length]!);
    else if (i % 4 === 2) sealer(k, q.shade, x, 1.05, cz, TEAS[(i + 1) % TEAS.length]!, i);
    else for (const e of [-0.09, 0.09]) served.push([x + e, 1.05, cz + 0.12, pick(TEAS)]);
  });
  cups(k, q, served);
  // Behind it, two shelves of pearls in glass by colour, and over them the boards, lit.
  for (const y of [1.3, 1.72]) {
    box(m, y, back + 0.16, w - 0.5, 0.035, 0.28, 0xf6eef0);
    jars(k, q.shade, across(0.285, 0.35), y + 0.035, back + 0.16, y > 1.5 ? 2 : 0);
  }
  for (const x of across(1.25, 0.4)) {
    box(x, 2.18, back + 0.04, 1.08, 0.66, 0.05, GILT);
    k.box('bulb', x, 2.21, back + 0.07, 1.02, 0.6, 0.01, 0x7a2444);
    for (let i = 0; i < 3; i++) {
      const cx = x - 0.34 + i * 0.34;
      k.poly('bulb', [[cx - 0.055, 2.42, back + 0.084], [cx + 0.055, 2.42, back + 0.084], [cx + 0.075, 2.68, back + 0.084], [cx - 0.075, 2.68, back + 0.084]], TEAS[(i * 2 + Math.abs(Math.round(x * 3))) % TEAS.length]!);
      for (const dx of [-0.03, 0, 0.03]) k.add('bulb', new THREE.CircleGeometry(0.016, 6).translate(cx + dx, 2.442, back + 0.088), 0x2a1810);
      k.box('bulb', cx, 2.3, back + 0.08, 0.2, 0.025, 0.006, PEARL);
      k.box('bulb', cx, 2.25, back + 0.08, 0.12, 0.02, 0.006, 0xe0a8b8);
    }
  }
}
