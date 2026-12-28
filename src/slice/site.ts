import * as THREE from 'three';
import { BAKE, GFX } from '../config';
import { Rng } from '../core/rng';
import type { NavData, NavSite } from '../map/types';
import { hash01 } from '../map/geom2d';
import { lampsAlong, sheetsOf } from '../map/siteLamps';
import { Kit, type Standing } from './kit';
import { PICTURES, print } from './prints';
import type { Piece } from './signature';
import type { MergePlan } from './merge';
import { type Frame, hands, underWay } from './siteWork';

/**
 * GFX-MAP, step 164: a building site inside its hoarding (`nav.sites`): a concrete frame three floors up, scaffolding and
 * netting on the side with the gate, site cabins, stacks of what it is made of, and on a big one a tower crane that turns.
 * Built round the middle of the plot, x along its longer side, y = 0 the pavement.
 */

type V3 = [number, number, number];
type SignMaker = (text: string, board: number, ink: number, serif: boolean) => string;
const S = GFX.site;
const C = S.crane;
const HIGH = BAKE.sites.hoarding;
const POLE = 0x9aa0a2;
const YELLOW = 0xe0a820;
const GILT = 0xe2b64e;
const POUR = 0xd8d4ca;

export interface SitePlan {
  /** Along x, and w >= d. */
  w: number;
  d: number;
  /** Which side the gate is on: 0 is +z, 1 +x, 2 -z, 3 -x. */
  gate: number;
  crane: boolean;
  seed: number;
}

/** Where the crane's mast stands. */
export const mastAt = (p: { w: number; d: number }): [number, number] => [-p.w / 2 + 3.4, -p.d / 2 + 3.4];

/** The hoarding along one side: x along it, z = 0 its face, looking out along +z. */
function hoarding(k: Kit, L: number, gate: boolean, side: number, sign: SignMaker): void {
  const n = sheetsOf(L);
  const step = L / n;
  const mid = Math.floor(n / 2);
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (i + 0.5) * step;
    if (gate && (i === mid || i === mid - 1)) {
      // Two leaves of boarded timber, striped, on a chain.
      k.box('timber', x, 0.12, -0.06, step - 0.06, HIGH - 0.25, 0.05, 0x9a7a52);
      for (const y of [0.35, HIGH - 0.5]) k.box('paint', x, y, -0.02, step - 0.06, 0.16, 0.03, 0xc8322a);
      for (let q = 0; q < 4; q++) k.box('paint', x - step / 2 + ((q + 0.5) * step) / 4, HIGH - 0.5, -0.003, step / 8, 0.16, 0.012, 0xf0ece0);
      continue;
    }
    // Sheets of painted ply, no two quite the same.
    const tone = 0.9 + 0.14 * Math.abs(Math.sin(i * 7.3 + side * 2.1));
    k.box('paint', x, 0.1, -0.05, step - 0.012, HIGH - 0.16, 0.04, new THREE.Color(S.hoarding).multiplyScalar(tone).getHex());
    k.box('timber', x + step / 2, 0, -0.14, 0.09, HIGH - 0.05, 0.09, 0x8a7050);
  }
  k.box('concrete', 0, 0, -0.06, L, 0.1, 0.16, 0xb8b4aa);
  k.box('paint', 0, HIGH - 0.72, -0.022, L, 0.05, 0.02, GILT);
  k.box('paint', 0, HIGH - 0.06, -0.04, L, 0.06, 0.14, 0xe9e4d6);
  // Step 541: a bulkhead lamp on an arm over every other joint, its cable slung from one to the next.
  const lamps = lampsAlong(L);
  lamps.forEach((x, i) => {
    const out = S.lamps.out;
    k.rod('iron', [x, HIGH - 0.1, -0.05], [x, HIGH + 0.24, 0.02], 0.016, 0x2a2c2e, 3, true);
    k.rod('iron', [x, HIGH + 0.24, 0.02], [x, HIGH + 0.2, out], 0.016, 0x2a2c2e, 3, true);
    k.box('paint', x, HIGH + 0.12, out, 0.24, 0.1, 0.16, YELLOW);
    k.box('lamp', x, HIGH + 0.07, out, 0.19, 0.05, 0.12, 0xeaf2ff);
    const to = lamps[i + 1];
    if (to === undefined) return;
    for (let q = 0; q < 3; q++) {
      const at = (t: number): V3 => [x + (to - x) * t, HIGH + 0.22 - 0.5 * t * (1 - t), -0.04];
      k.rod('iron', at(q / 3), at((q + 1) / 3), 0.008, 0x1a1c1e, 3, true);
    }
  });
  // Step 536: and on the sheets between, bills by the dozen, edge to edge as they are pasted at night; a few have come down.
  const roll = (i: number, salt: number): number => hash01(Math.round(L * 10) * 31 + side * 1009 + i * 37, 536 + salt);
  // Step 542: a block begins and stops where the paste did, over the sheet with the hole too (under the hole), and one show's bills give way to another's.
  const [w, h] = S.bills.sheet;
  const bare = (i: number): boolean => i >= 0 && i < n && !(gate && Math.abs(i - mid + 0.5) < 1.6);
  for (let i = 0; i <= n; i += 4) {
    const [a, b] = [bare(i - 1) ? i - 1 : i, bare(i) ? i + 1 : i];
    if (a === b || roll(i, 0) > S.bills.share) continue;
    const room = Math.floor(((b - a) * step - 0.1) / w);
    const many = Math.min(room, S.bills.least + Math.floor(roll(i, 7) * (room - S.bills.least + 1)));
    const left = -L / 2 + a * step + 0.05 + roll(i, 8) * ((b - a) * step - 0.1 - many * w);
    const turn = 1 + Math.floor(roll(i, 9) * many);
    // The upper row is as long as the ladder let it be.
    const [up, to] = [Math.floor(roll(i, 10) * many * 0.5), many - Math.floor(roll(i, 11) * many * 0.4)];
    for (let q = 0; q < many; q++)
      for (let row = 0; row < 2; row++) {
        const own = i + (q * 2 + row + 1) * 1000;
        const x = left + (q + 0.5) * w;
        const holed = i > 0 && Math.abs(x + L / 2 - (i - 0.5) * step) < w / 2 + 0.24;
        if (roll(own, 3) < S.bills.gone || (row && (holed || q < up || q >= to))) continue;
        const show = Math.floor(roll(i, 1 + row + (q >= turn ? 20 : 0)) * PICTURES.gig.length);
        k.move(x, S.bills.foot + (row + 0.5) * h + roll(own, 4) * 0.02, -0.024 + ((q + row) % 2) * 0.002, () => print(k, 'gig', show, 0, 0, 0, w - 0.01, h - 0.01, 0, 0.72 + 0.26 * roll(own, 5), 'posted'), 0, 0, (roll(own, 6) - 0.5) * 0.045);
      }
  }
  // Notices, a panel or two apart, and round holes to look through.
  for (let i = 0; i < n; i++) {
    if (gate && Math.abs(i - mid + 0.5) < 1.6) continue;
    const x = -L / 2 + (i + 0.5) * step;
    // (A notice goes over two sheets, to be read from the road.)
    if (i % 4 === 1 && i + 1 < n && !(gate && i + 1 === mid - 1)) k.sheet(sign(S.notices[(side * 2 + (i >> 2)) % S.notices.length]!, S.hoarding, GILT, true), x + step / 2, 0.78, -0.012, step * 2 - 0.1, ((step * 2 - 0.1) * GFX.merge.signs.h) / GFX.merge.signs.w);
    else if (i % 4 === 3) k.move(x, 1.45, -0.02, () => {
      k.add('trim', new THREE.CircleGeometry(0.13, 16).translate(0, 0, 0.004), 0x14171a);
      k.add('paint', new THREE.RingGeometry(0.13, 0.18, 16).translate(0, 0, 0.006), GILT);
    });
  }
}

/** What has been poured: floors on columns, a shaft that is always a storey ahead, starter bars, rails. */
function concrete(k: Kit, x0: number, x1: number, z0: number, z1: number, floors: number, r: Rng): void {
  const [w, d] = [x1 - x0, z1 - z0];
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const nx = Math.max(1, Math.round(w / S.bay));
  const nz = Math.max(1, Math.round(d / S.bay));
  const xs = Array.from({ length: nx + 1 }, (_, i) => x0 + 0.3 + (i * (w - 0.6)) / nx);
  const zs = Array.from({ length: nz + 1 }, (_, i) => z0 + 0.3 + (i * (d - 0.6)) / nz);
  for (let f = 0; f < floors; f++) {
    const y = f * S.storey;
    for (const x of xs) for (const z of zs) k.box('concrete', x, y, z, 0.42, S.storey - 0.28, 0.42, POUR);
    k.box('concrete', cx, y + S.storey - 0.28, cz, w, 0.28, d, POUR);
    // Props under the newest floor.
    if (f === floors - 1) for (let i = 0; i < nx * 3; i++) for (const z of [zs[0]! + 0.7, zs[nz]! - 0.7]) k.rod('iron', [xs[0]! + 0.8 + (i * (w - 2.2)) / (nx * 3 - 1), y, z], [xs[0]! + 0.8 + (i * (w - 2.2)) / (nx * 3 - 1), y + S.storey - 0.28, z], 0.035, 0xb5442c, 8, true);
  }
  const top = floors * S.storey;
  for (const x of xs) for (const z of zs) for (const [a, b] of [[-0.13, -0.13], [0.13, -0.13], [0.13, 0.13], [-0.13, 0.13]] as const) k.rod('iron', [x + a, top, z + b], [x + a + (r.next() - 0.5) * 0.06, top + 0.9 + r.next() * 0.3, z + b], 0.014, 0x7a4a32, 8, true);
  const [sx, sz] = [Math.min(3.2, w * 0.3), Math.min(3.2, d * 0.45)];
  k.box('concrete', cx + w * 0.12, 0, cz, sx, top + S.storey * 0.8, sz, 0xc9c5bb);
  // Rails round every open edge.
  for (let f = 1; f <= floors; f++) {
    const y = f * S.storey;
    for (const h of [0.55, 1.1]) {
      for (const z of [z0 + 0.06, z1 - 0.06]) k.rod('iron', [x0, y + h, z], [x1, y + h, z], 0.022, YELLOW, 8);
      for (const x of [x0 + 0.06, x1 - 0.06]) k.rod('iron', [x, y + h, z0], [x, y + h, z1], 0.022, YELLOW, 8);
    }
    for (let i = 0; i <= nx * 2; i++) for (const z of [z0 + 0.06, z1 - 0.06]) k.rod('iron', [x0 + (i * w) / (nx * 2), y, z], [x0 + (i * w) / (nx * 2), y + 1.1, z], 0.022, YELLOW, 8);
  }
}

/** Scaffolding on a face `L` long, its inner poles at z = 0 and its outer at 1.1: boarded lifts, some bays netted. */
function scaffold(k: Kit, L: number, high: number, r: Rng): void {
  const n = Math.max(2, Math.round(L / 2.2));
  const lifts = Math.ceil(high / 2);
  const deep = 1.1;
  for (let i = 0; i <= n; i++) {
    const x = -L / 2 + (i * L) / n;
    for (const z of [0, deep]) k.rod('chrome', [x, 0, z], [x, lifts * 2 + 0.6 + r.next() * 0.7, z], 0.026, POLE, 8);
    for (let j = 1; j <= lifts; j++) k.rod('chrome', [x, j * 2 - 0.06, -0.2], [x, j * 2 - 0.06, deep + 0.15 + r.next() * 0.2], 0.026, POLE, 8);
    if (i < n && i % 2 === 0) for (let j = 0; j < lifts; j++) k.rod('chrome', [x, j * 2, deep + 0.03], [x + L / n, j * 2 + 2, deep + 0.03], 0.024, POLE, 8);
  }
  for (let j = 1; j <= lifts; j++) {
    for (const z of [0, deep]) k.rod('chrome', [-L / 2 - 0.2, j * 2 - 0.1, z], [L / 2 + 0.2, j * 2 - 0.1, z], 0.026, POLE, 8);
    k.rod('chrome', [-L / 2 - 0.2, j * 2 + 0.95, deep], [L / 2 + 0.2, j * 2 + 0.95, deep], 0.026, POLE, 8);
    for (let b = 0; b < 4; b++) k.box('timber', (r.next() - 0.5) * 0.1, j * 2, 0.14 + b * 0.27, L + 0.1, 0.04, 0.24, 0xb09468);
    k.box('timber', 0, j * 2 + 0.04, deep - 0.04, L, 0.2, 0.03, 0xc0a476);
  }
  // Netting, tied to the outside, sagging a little between the poles; a bay here and there is open.
  for (let j = 0; j < lifts; j++)
    for (let i = 0; i < n; i++) {
      if (r.next() < 0.3) continue;
      const [a, b] = [-L / 2 + (i * L) / n, -L / 2 + ((i + 1) * L) / n];
      const y = j * 2 + 0.2;
      const z = deep + 0.05;
      const sag = 0.05 + r.next() * 0.08;
      const m: V3 = [(a + b) / 2, y + 0.9, z + sag];
      const c: V3[] = [[a, y, z], [b, y, z], [b, y + 1.8, z], [a, y + 1.8, z]];
      const tone = new THREE.Color(0x2f6b4a).multiplyScalar(0.85 + r.next() * 0.3).getHex();
      for (let q = 0; q < 4; q++) k.poly('canvas', [c[q]!, c[(q + 1) % 4]!, m], tone);
    }
}

/** A site cabin, its door to +z. */
function cabin(k: Kit, y: number, color: number): void {
  k.box('paint', 0, y, 0, 5.4, 2.5, 2.3, color);
  for (let i = 0; i < 18; i++) k.box('paint', -2.6 + (i * 5.2) / 17, y + 0.1, 0, 0.05, 2.3, 2.36, new THREE.Color(color).multiplyScalar(0.8).getHex());
  k.box('trim', 0, y + 2.42, 0, 5.5, 0.1, 2.4, 0xd8d8d2);
  k.box('paint', -1.8, y + 0.08, 1.17, 0.85, 2.05, 0.05, 0xe6e2d6);
  for (const x of [0.1, 1.6]) {
    k.box('trim', x, y + 1.05, 1.17, 1.1, 0.95, 0.05, 0xe6e2d6);
    k.box('gloss', x, y + 1.12, 1.19, 0.96, 0.8, 0.03, 0x1c262c);
  }
}

/** From this width (m) one end of a site is the crane's and the cabins'. */
const YARD = 22;
/** Its building; the scaffolding is on the gate's long side. */
function frameOf({ w, d, gate }: SitePlan): Frame {
  const front = gate === 2 ? -1 : 1;
  const [near, back] = [d / 2 - 2.4, d / 2 - 1];
  return { x0: -w / 2 + (w >= YARD ? 7.4 : 1), x1: w / 2 - 1, z0: front > 0 ? -back : -near, z1: front > 0 ? near : back, floors: d < 14 ? 2 : S.floors, front };
}

export function siteWorks(k: Kit, p: SitePlan, sign: SignMaker): void {
  const r = new Rng(1640 + p.seed);
  k.lean = true;
  const { w, d } = p;
  k.poly('canvas', [[-w / 2, 0.03, d / 2], [w / 2, 0.03, d / 2], [w / 2, 0.03, -d / 2], [-w / 2, 0.03, -d / 2]], 0x6d5b45);
  for (let s = 0; s < 4; s++) k.move(s === 1 ? w / 2 : s === 3 ? -w / 2 : 0, 0, s === 0 ? d / 2 : s === 2 ? -d / 2 : 0, () => hoarding(k, s % 2 ? d : w, s === p.gate, s, sign), (s * Math.PI) / 2);

  const { x0, x1, z0, z1, floors, front: face } = frameOf(p);
  concrete(k, x0, x1, z0, z1, floors, r);
  // (From a stream of its own, so that the rest is as it was.)
  underWay(k, frameOf(p), new Rng(4550 + p.seed));
  k.move((x0 + x1) / 2, 0, face * (d / 2 - 2.15), () => scaffold(k, x1 - x0, floors * S.storey, r), face > 0 ? 0 : Math.PI);
  if (w >= YARD) {
    k.move(-w / 2 + 4.2, 0, d / 2 - 2.2, () => {
      cabin(k, 0.1, 0x3d6d8a);
      cabin(k, 2.72, 0xd2cfc4);
    }, Math.PI);
    if (!p.crane) return;
    const [mx, mz] = mastAt(p);
    k.move(mx, 0, mz, () => mast(k));
  }
}

/** A lattice from y = 0 to `h`: four legs, and on each face a tie and a slant to every bay. */
function lattice(k: Kit, h: number, wide: number, bay: number, color: number): void {
  const e = wide / 2;
  const c: [number, number][] = [[-e, -e], [e, -e], [e, e], [-e, e]];
  for (const [x, z] of c) k.rod('paint', [x, 0, z], [x, h, z], 0.075, color, 8);
  const n = Math.round(h / bay);
  for (let j = 0; j < n; j++)
    for (let q = 0; q < 4; q++) {
      const [a, b] = [c[q]!, c[(q + 1) % 4]!];
      const [y0, y1] = [(j * h) / n, ((j + 1) * h) / n];
      k.rod('paint', [a[0], y1, a[1]], [b[0], y1, b[1]], 0.04, color, 8);
      k.rod('paint', j % 2 ? [a[0], y0, a[1]] : [b[0], y0, b[1]], j % 2 ? [b[0], y1, b[1]] : [a[0], y1, a[1]], 0.04, color, 8);
    }
}

function mast(k: Kit): void {
  k.box('concrete', 0, 0, 0, 4.4, 0.7, 4.4, 0xc4c0b6);
  for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) k.box('concrete', x, 0.7, z, 1, 0.9, 1, 0xb2aea4);
  k.move(0, 0.7, 0, () => lattice(k, C.high - 0.7, 1.7, 1.9, YELLOW));
}

/** What turns: at the top of the mast, the jib along +x. `lamp`: what its warning lights are made of. */
export function craneTop(k: Kit, lamp: string): void {
  k.lean = true;
  k.tube('iron', 0, 0, 0, 1.15, 1.15, 0.5, 0x3a3f43, 20);
  // The cab, hung beside the jib's foot.
  k.box('paint', 1.5, 0.3, 1.5, 1.7, 2, 1.3, 0xe9e4d6);
  k.box('gloss', 2.36, 0.75, 1.5, 0.03, 1.4, 1.16, 0x1c262c);
  k.box('gloss', 1.6, 1.1, 2.16, 1.3, 1, 0.03, 0x1c262c);
  k.move(0, 0.5, 0, () => lattice(k, 6.2, 1.4, 1.55, YELLOW));
  // The jib: two rails below and one above, laced; the shorter one behind carries the weights.
  const arm = (to: number, bays: number): void => {
    const [y, up, e] = [2.1, 1.25, 0.62];
    const x0 = Math.sign(to) * 0.7;
    const at = (i: number): number => x0 + ((to - x0) * i) / bays;
    for (const z of [-e, e]) k.rod('paint', [x0, y, z], [to, y, z], 0.06, YELLOW, 8);
    k.rod('paint', [x0, y + up, 0], [at(bays - 0.5), y + up, 0], 0.07, YELLOW, 8);
    for (let i = 0; i < bays; i++) {
      const m = at(i + 0.5);
      for (const z of [-e, e]) {
        k.rod('paint', [at(i), y, z], [m, y + up, 0], 0.032, YELLOW, 8);
        k.rod('paint', [m, y + up, 0], [at(i + 1), y, z], 0.032, YELLOW, 8);
      }
      k.rod('paint', [at(i + 1), y, -e], [at(i + 1), y, e], 0.032, YELLOW, 8);
    }
  };
  arm(C.jib, 14);
  arm(-C.back, 5);
  for (const x of [C.jib * 0.35, C.jib * 0.78, -C.back + 0.6]) k.rod('iron', [0, 6.6, 0], [x, 3.35, 0], 0.035, 0x2a2d30, 8);
  for (let i = 0; i < 3; i++) k.box('concrete', -C.back + 0.7 + i * 0.75, 0.5, 0, 0.62, 2, 1.7, 0xbab6ac);
  k.ball(lamp, 0, 7.1, 0, 0.32);
  k.ball(lamp, C.jib, 2.4, 0, 0.28);
  k.ball(lamp, -C.back, 2.4, 0, 0.28);
  // The trolley, its cable, and the top of the palace, which came first.
  const x = C.jib * 0.62;
  const low = -11;
  k.box('iron', x, 1.75, 0, 1.1, 0.25, 1.3, 0x33383c);
  for (const s of [-0.2, 0.2]) k.rod('iron', [x + s, 1.8, 0], [x + s, low + 3.1, 0], 0.02, 0x1c1e20, 8);
  k.box('paint', x, low + 2.7, 0, 0.6, 0.5, 0.35, YELLOW);
  k.move(x, low, 0, () => {
    k.rod('iron', [0, 2.8, 0], [0, 2.1, 0], 0.03, 0x1c1e20, 8);
    crown(k);
  });
}

/** A gilt crown two metres across. */
function crown(k: Kit): void {
  k.tube('brass', 0, 0, 0, 0.95, 1, 0.42, GILT, 40, true);
  for (const y of [0, 0.42]) k.add('brass', new THREE.TorusGeometry(0.98, 0.06, 6, 28).rotateX(Math.PI / 2).translate(0, y, 0), GILT);
  k.add('canvas', new THREE.SphereGeometry(0.88, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1).translate(0, 0.4, 0), 0x7c1626);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.ball('gloss', Math.cos(a) * 1, 0.21, Math.sin(a) * 1, 0.1, i % 2 ? 0xa81c2c : 0x2448a0, 1, 12);
    if (i % 2) k.ball('brass', Math.cos(a) * 1, 0.66, Math.sin(a) * 1, 0.13, GILT, 1.3, 12);
  }
  for (const yaw of [0, Math.PI / 2]) k.add('brass', new THREE.TorusGeometry(0.98, 0.075, 6, 20, Math.PI).scale(1, 1.2, 1).rotateY(yaw).translate(0, 0.42, 0), GILT);
  k.ball('brass', 0, 1.75, 0, 0.2, GILT, 1, 16);
  k.box('brass', 0, 1.9, 0, 0.09, 0.42, 0.09, GILT);
  k.box('brass', 0, 2.05, 0, 0.3, 0.09, 0.09, GILT);
}

/** The lights on a crane: red, and lit after dark. */
function warning(mats: Map<string, THREE.Material>): string {
  const key = 'site:lamp';
  if (!mats.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color: 0xc02018, roughness: 0.3, emissive: 0xff2a18, emissiveIntensity: 0, vertexColors: true });
    m.userData.glows = 16;
    mats.set(key, m);
  }
  return key;
}

/** What is built on the `seed`th of the map's plots, and where. */
function laidOut(nav: NavData, s: NavSite, seed: number): { plan: SitePlan; frame: THREE.Matrix4; u: readonly [number, number] } {
  const turned = s.d > s.w;
  const u = turned ? ([-s.u[1], s.u[0]] as const) : s.u;
  const [w, d] = turned ? [s.d, s.w] : [s.w, s.d];
  const frame = new THREE.Matrix4().makeBasis(new THREE.Vector3(u[0], 0, u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-u[1], 0, u[0])).setPosition(s.x, nav.kerbHeight, s.z);
  // The gate is on the side with a road nearest its middle.
  const middles = [[0, d / 2], [w / 2, 0], [0, -d / 2], [-w / 2, 0]].map(([a, b]) => [s.x + u[0] * a! - u[1] * b!, s.z + u[1] * a! + u[0] * b!] as const);
  const near = middles.map(([x, z]) => Math.min(...nav.roads.edges.flatMap((e) => e.points.map((q) => Math.hypot(q[0] - x, q[1] - z)))));
  return { plan: { w, d, gate: near.indexOf(Math.min(...near)), crane: w * d >= C.from, seed }, frame, u };
}

/** Step 461: who works on them, for `Keepers`. */
export const siteCrew = (nav: NavData): Standing[] =>
  (nav.sites ?? []).flatMap((s, seed) => {
    const { plan, frame } = laidOut(nav, s, seed);
    const k = new Kit();
    k.at(frame, () => hands(k, frameOf(plan), new Rng(4610 + seed)));
    return k.standing().map((q) => ({ ...q, out: true }));
  });

/** All the map's, each a piece, and each crane's turning part another. */
export function buildSites(nav: NavData, mats: Map<string, THREE.Material>, sign: SignMaker, merge?: MergePlan): Piece[] {
  const out: Piece[] = [];
  (nav.sites ?? []).forEach((s, seed) => {
    const { plan, frame, u } = laidOut(nav, s, seed);
    const k = new Kit();
    k.at(frame, () => siteWorks(k, plan, sign));
    const group = k.build(mats, merge);
    group.name = `site_${seed}`;
    out.push({ id: 'site', x: s.x, z: s.z, group, ...(plan.crane ? { see: C.see } : {}) });
    if (!plan.crane) return;
    const top = new Kit();
    craneTop(top, warning(mats));
    const turns = top.build(mats, merge);
    turns.name = `crane_${seed}`;
    const [mx, mz] = mastAt(plan);
    turns.position.set(mx, C.high, mz).applyMatrix4(frame);
    const from = Math.atan2(-u[1], u[0]) + 0.5 + seed;
    out.push({ id: 'crane', x: turns.position.x, z: turns.position.z, group: turns, see: C.see, tick: (t) => void (turns.rotation.y = from + Math.sin((t / C.takes) * Math.PI * 2 + seed) * C.turn) });
  });
  return out;
}
