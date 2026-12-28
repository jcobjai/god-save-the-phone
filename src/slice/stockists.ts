import { amplifier, drumKit, pedals } from './backline';
import * as THREE from 'three';
import type { Rng } from '../core/rng';
import { hash01 } from '../map/geom2d';
import { emblemOf } from './emblems';
import { guitar } from './guitars';
import { BUNCHES, bunch, hanging } from './flowers';
import { GFX } from '../config';
import { spectacles } from './eyewear';
import { fittedCounter } from './fittings';
import { plinth } from './vitrine';
import type { Kit } from './kit';
import { printRound } from './prints';
import { type Room, spots } from './taproom';
import { SHIRTS, STEEL, tools } from './trades';

/** GFX-MAP, step 108: a flower shop, a guitar shop and an optician's. As in `trades.ts`: x along the front, the glass at z 0. */

/** Step 484: a plant in a pot whose foot is at `y`, on three cords `up` m long from one string (step 496: painted, `flowers.ts`). */
export function stringPlant(k: Kit, x: number, y: number, z: number, up: number): void {
  const at = (n: number): number => hash01(Math.round(x * 100) + n, 484);
  const pot = [0xf2ead6, 0xb8683a, 0x3a4a44, 0xc8bfae][Math.floor(at(1) * 4)]!;
  k.tube('shop', x, y, z, 0.075, 0.11, 0.15, pot, 14);
  k.tube('shop', x, y + 0.13, z, 0.1, 0.1, 0.005, 0x2a2018, 8);
  const top = y + 0.15 + Math.min(0.42, up * 0.6);
  k.rod('shop', [x, top, z], [x, y + 0.15 + up, z], 0.004, 0xd8c8a8, 4);
  for (let i = 0; i < 3; i++) k.rod('shop', [x + Math.cos(i * 2.1) * 0.108, y + 0.145, z + Math.sin(i * 2.1) * 0.108], [x, top, z], 0.003, 0xd8c8a8, 3);
  hanging(k, Math.floor(at(2) * 3), x, y + 0.14, z, 0.62 + at(3) * 0.2);
}

export function flowerShop(k: Kit, q: Room): void {
  const { w, m, back, r, box, pick, across } = tools(k, q);
  /** A pail with one kind of flower in it (step 493: painted). */
  const pail = (x: number, y: number, z: number, kind: number): void => {
    k.tube('shop', x, y, z, 0.08, 0.11, 0.24, pick([0x8d9096, 0x8d9096, 0x3a4a44, 0xc8bfae]), 12, true);
    k.tube('shop', x, y + 0.2, z, 0.1, 0.1, 0.005, 0x2a3a22, 6);
    // (Smaller by a wall, not to stand in it.)
    bunch(k, kind, x, y + 0.2, z, Math.min(0.54 + r.next() * 0.06, Math.min(x - q.x0, q.x1 - x) * 2.4));
  };
  let kind = r.int(BUNCHES);
  const row = (xs: readonly number[], y: number, z: number): void =>
    xs.forEach((x, i) => {
      if (i % 2 === 0) kind = (kind + 3 + r.int(5)) % BUNCHES;
      pail(x, y, z, kind);
    });
  // Stepped staging along the glass and up the back wall.
  if (q.depth >= 1.2) {
    const xs = spots(q, 0.37, 0.17);
    row(xs, 0.02, -0.28);
    for (const [a, b] of [[q.x0, q.d0], [q.d1, q.x1]] as const) box((a + b) / 2, 0, -0.62, b - a - 0.1, 0.3, 0.28, 0x7a6448);
    row(xs, 0.3, -0.62);
  }
  const steps = q.depth >= 2.6 ? [[0.35, 0.95], [0.75, 0.6], [1.15, 0.25]] as const : [[1.0, 0.2]] as const;
  for (const [y, z] of steps) {
    box(m, 0, back + z, w - 0.3, y, 0.33, 0x6a5a44);
    row(across(0.41, 0.15), y, back + z);
  }
  // A rail along the ceiling with trailing plants and dried bunches on it.
  const rail = Math.min(-1.17, Math.max(back + 0.28, -1.35));
  k.rod('shop', [q.x0 + 0.1, 2.86, rail], [q.x1 - 0.1, 2.86, rail], 0.014, 0x2a2622, 6);
  across(0.62, 0.3).forEach((x, i) => {
    if (rail > -1.25 && x > q.d0 - 0.35 && x < q.d1 + 0.35) return; // Not in the face of who comes in.
    if (i % 2) {
      hanging(k, 3, x, 2.8, rail, 0.62);
      return;
    }
    k.rod('shop', [x, 2.86, rail], [x, 2.52, rail], 0.005, 0x2a2622, 4);
    k.tube('shop', x, 2.36, rail, 0.08, 0.12, 0.16, pick([0xb8683a, 0xe8e2d6, 0x3a4a44]), 14);
    // (Its leaves clear of the glass and the walls.)
    hanging(k, r.int(3), x, 2.5, rail, Math.min(0.75, Math.min(-rail, rail - back) * 2.4, Math.min(x - q.x0, q.x1 - x) * 2.4));
  });
  if (q.depth < 2.6) return;
  // A bench where bunches are tied, paper on a roll, one being wrapped; somebody waiting for it.
  const left = q.d0 + q.d1 > q.x0 + q.x1 + 0.4;
  const tx = left ? q.x0 + 0.8 : q.x1 - 0.8;
  const z = back + 1.75;
  box(tx, 0, z, 1.3, 0.9, 0.5, 0x8a6a44, 0.01);
  box(tx, 0.9, z, 1.36, 0.04, 0.56, 0xd8c8a8);
  k.add('shop', new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8).rotateZ(Math.PI / 2).translate(tx - 0.35, 1.0, z - 0.1), 0xc8a070);
  k.add('shop', new THREE.ConeGeometry(0.13, 0.42, 8, 1, true).rotateZ(Math.PI / 2 + 0.2).translate(tx + 0.3, 1.04, z + 0.05), 0xe8dcc4);
  k.move(tx + 0.36, 1.05, z + 0.08, () => bunch(k, 12, 0, 0, 0, 0.5), 0, 0, Math.PI / 2 - 0.1);
  k.somebody(tx, 0.02, z - 0.55, 0, 0xf2efe6, 0x4f7a3a);
  if (z + 0.65 < -1.0) k.somebody(tx + (left ? 0.75 : -0.75), 0.02, z + 0.6, left ? Math.PI + 0.7 : Math.PI - 0.7, pick(SHIRTS));
  else k.somebody(tx + (left ? 1.1 : -1.1), 0.02, z, left ? -Math.PI / 2 : Math.PI / 2, pick(SHIRTS));
}

const WOODS = [0xb5763a, 0x8a4a22, 0xd9a441, 0x6a3a1c, 0xc8924a] as const;
const PAINTS = [0xc8202c, 0x1c1c1e, 0xf2efe6, 0x2f6a9a, 0x7ac0b0, 0xe8a23a] as const;

/** Step 594: which of `GUITARS` hangs at x, y; one electric in nine is a crown, in gold or black. */
function strung(k: Kit, x: number, y: number, electric: boolean, c: number): void {
  const at = hash01(Math.round(x * 100), Math.round(y * 100) + 594);
  if (!electric) return guitar(k, at < 0.6 ? 0 : 1, c);
  if (at > 0.89) return guitar(k, 5, at > 0.94 ? 0xd9a441 : 0x1c1c1e);
  guitar(k, 2 + Math.floor((at / 0.89) * 3), c);
}

/** One on a cord from above, facing the street. */
export function hungGuitar(k: Kit, x: number, y: number, z: number, r: Rng): void {
  const electric = r.next() < 0.5;
  const l = electric ? PAINTS : WOODS;
  k.move(x, y, z, () => strung(k, x, y, electric, l[r.int(l.length)]!), (r.next() - 0.5) * 0.5);
  k.rod('shop', [x, y + 1.0, z], [x, 3.0, z], 0.005, 0x1c1c1e, 4);
}

export function guitarShop(k: Kit, q: Room): void {
  const { w, m, back, r, box, pick, across } = tools(k, q);
  const put = (x: number, y: number, z: number, electric: boolean, tilt: number, lean = 0): void => k.move(x, y, z, () => strung(k, x, y, electric, electric ? pick(PAINTS) : pick(WOODS)), 0, lean, tilt);
  // The back wall, slatted, hung with them in two rows: one row strung, one electric.
  for (let y = 0.5; y < 3; y += 0.25) box(m, y, back + 0.02, w - 0.06, 0.018, 0.02, 0x2a1c14);
  const first = r.int(2);
  for (const [n, y] of [0.72, 1.86].entries()) for (const x of across(0.44, 0.12)) {
    put(x, y, back + 0.1, (n + first) % 2 === 0, (r.next() - 0.5) * 0.05);
    box(x, y + 1.02, back + 0.06, 0.05, 0.03, 0.08, 0x1c1c1e);
  }
  // On stands in the window.
  if (q.depth >= 1.2)
    spots(q, 0.62, 0.24).forEach((x, i) => {
      put(x, 0.16, -0.5, (i + first) % 2 === 1, (r.next() - 0.5) * 0.06, -0.14);
      for (const a of [-0.13, 0.13]) k.rod('shop', [x + a, 0.0, -0.38], [x + a * 0.6, 0.17, -0.5], 0.01, 0x1c1c1e, 4);
      k.rod('shop', [x, 0.0, -0.72], [x, 0.62, -0.62], 0.01, 0x1c1c1e, 4);
    });
  if (q.depth < 2.6) return;
  // Amplifiers stacked on the floor, a drum kit where there is room, a seat with somebody trying one out.
  const make = r.int(4);
  const amp = (x: number, y: number, z: number, aw: number, h: number): void => amplifier(k, q.shade, x, y, z, aw, h, make + (y || aw < 0.6 ? 1 : 0));
  const z = back + 1.15;
  const left = q.d0 + q.d1 > q.x0 + q.x1;
  const s = left ? 1 : -1;
  const end = left ? q.x0 : q.x1;
  amp(end + s * 0.5, 0, back + 0.55, 0.66, 0.62);
  amp(end + s * 0.5, 0.62, back + 0.55, 0.6, 0.46);
  if (w > 3.4) amp(end + s * 1.3, 0, back + 0.55, 0.56, 0.5);
  k.somebody(end + s * 1.35, 0.02, z + 0.1, 0.25 * s, pick(SHIRTS), 0, true);
  k.tube('shop', end + s * 1.35, 0, z + 0.05, 0.16, 0.16, 0.42, 0x2a1c14, 12);
  k.move(end + s * 1.35 - 0.02, 0.62, z + 0.34, () => k.move(-0.12, -0.12, 0, () => guitar(k, 2, pick(PAINTS)), 0, 0, -1.15), 0.25 * s);
  const till = left ? q.x1 - 0.75 : q.x0 + 0.75;
  if (w > 3.6) {
    box(till, 0, z, 1.1, 0.95, 0.45, 0x3a2418, 0.01);
    box(till, 0.95, z, 1.16, 0.035, 0.5, 0x8a5a34);
    pedals(k, q.shade, till - 0.42, 0.985, z + 0.1, 6, r.int(7));
    k.somebody(till, 0.02, z - 0.52, 0, 0x1c1c1e, 0x3a2418);
  } else k.somebody(till, 0.02, z - 0.3, 0, 0x1c1c1e, 0x3a2418);
  // (In the gap between the counter and who tries one out.)
  if (w > 5.2) drumKit(k, q.shade, (end + s * 1.75 + till - s * 0.62) / 2, back + 0.72, pick(PAINTS));
}

export function optician(k: Kit, q: Room): void {
  const { w, back, box, pick, across } = tools(k, q);
  const RIMS = [0x18181a, 0x6a3a22, 0xa01f2a, 0x1f3a5a, 0xc8a44a, 0x2a6a5a] as const;
  const WOOD = pick([0xc8a878, 0xf2efe8, 0x5a4a3a]);
  // Bays of lit shelves with frames on them, and between them faces that wear some.
  const bays = across(1.15, 0.1);
  const bw = (w - 0.2) / bays.length;
  bays.forEach((x, i) => {
    fittedCounter(k, q.shade, x, back + 0.175, bw - 0.05, 0.6, 0.26, WOOD, 0xf4f2ec, 2);
    if ((i + q.look) % 3 === 1) {
      const skin = pick([0xc89a78, 0x8a5a3c, 0xe8c4a4, 0x5a3a28]);
      const h = 1.72;
      box(x, 0.8, back + 0.03, bw - 0.16, h, 0.03, pick([0xe8c84a, 0x7ab0b8, 0xe08a6a, 0xb8c8a0]));
      const disc = (dx: number, y: number, R: number, sy: number, c: number, up: number): void => k.add('shop', new THREE.CircleGeometry(R, 18).scale(1, sy, 1).translate(x + dx, y, back + 0.046 + up * 0.003), c);
      const R = Math.min(0.3, bw * 0.26);
      disc(0, 1.86, R * 1.16, 1.15, pick([0x1c1410, 0x6a3a1c, 0xb08a4a, 0x2a2a2e]), 0);
      box(x, 0.8, back + 0.047, R * 0.8, 0.8, 0.002, skin);
      box(x, 0.8, back + 0.049, R * 3, 0.36, 0.004, pick(SHIRTS));
      disc(0, 1.76, R, 1.25, skin, 2);
      spectacles(k, x, 1.82, back + 0.09, R * 1.9, pick(RIMS), false, i + q.look);
      disc(0, 1.76 - R * 0.66, R * 0.26, 0.4, 0xa0483a, 3);
      return;
    }
    box(x, 0.72, back + 0.03, bw - 0.08, 1.86, 0.04, 0xf4f2ec);
    for (let row = 0; row < 6; row++) {
      const y = 0.9 + row * 0.28;
      box(x, y - 0.05, back + 0.13, bw - 0.14, 0.012, 0.15, 0xdfe8ea);
      k.box('bulb', x, y + 0.17, back + 0.055, bw - 0.14, 0.018, 0.006, 0xfff6e0);
      const n = Math.floor((bw - 0.2) / 0.2);
      const c = pick(RIMS);
      for (let j = 0; j < n; j++) spectacles(k, x + (j - (n - 1) / 2) * 0.2, y + 0.005, back + 0.16, 0.145, (row + j) % 4 ? c : pick(RIMS), false, row + i * 2 + (j % 5 === 2 ? 3 : 0), row % 3 === 1 ? 0x5a6a72 : 0xc4d8dc);
    }
  });
  // In the window: a table to each place with frames on little stands, a round glass to look in.
  if (q.depth >= 1.2)
    spots(q, 1.05, 0.45).forEach((x) => {
      plinth(k, q.shade, x, -0.45, 0.72, 0.4, 0.66, WOOD);
      box(x, 0.66, -0.45, 0.78, 0.03, 0.46, 0xf4f2ec);
      for (const a of [-0.24, 0, 0.24]) {
        const h = 0.08 + ((a * 4 + 1) % 2) * 0.05;
        k.tube('shop', x + a, 0.69, -0.36, 0.03, 0.012, h, 0xb8bcc0, 8);
        spectacles(k, x + a, 0.72 + h, -0.33, 0.2, pick(RIMS), true, Math.round(x * 7 + a * 12), a ? 0xc4d8dc : 0x4a5258);
      }
      k.rod('shop', [x + 0.02, 0.69, -0.58], [x + 0.02, 0.95, -0.58], 0.01, STEEL, 5);
      k.add('shop', new THREE.TorusGeometry(0.13, 0.012, 5, 16).translate(x + 0.02, 1.08, -0.58), STEEL);
      printRound(k, 'glass', Math.abs(Math.round(x * 10)), x + 0.02, 1.08, -0.576, 0.125);
    });
  // A great pair hung over them.
  const big = emblemOf(q.look) ? undefined : spots(q, 2.4, 0.75)[0];
  if (big !== undefined && q.depth >= 1.6) {
    const hung = -0.75;
    spectacles(k, big, 2.3, hung, 1.25, pick([0x18181a, 0xa01f2a, 0xc8a44a]), true, q.look);
    for (const s of [-1, 1]) k.rod('shop', [big + s * 0.33, 2.56, hung], [big + s * 0.33, 3.08, hung], 0.006, 0x2a2a2e, 4);
  }
  if (q.depth < 2.6) return;
  // Letters to read, lit; a table where somebody is fitted.
  const right = q.d0 + q.d1 < q.x0 + q.x1;
  const wall = right ? q.x1 : q.x0;
  const s = right ? -1 : 1;
  const hangs = !q.open?.[right ? 1 : 0];
  // (Step 624: a lit case, out past the front of the shelves on that wall.)
  const out = GFX.shelving.deep + 0.03;
  if (hangs) {
    box(wall + (s * out) / 2, 1.22, back / 2 - 0.3, out, 1.06, 0.68, 0x2a2e36);
    k.box('bulb', wall + s * (out + 0.004), 1.25, back / 2 - 0.3, 0.008, 1.0, 0.62, 0xfaf6e8);
  }
  for (let i = 0; hangs && i < 6; i++) {
    const n = i + 1;
    const h = 0.15 - i * 0.02;
    for (let j = 0; j < n; j++) box(wall + s * (out + 0.011), 2.05 - i * 0.145, back / 2 - 0.3 + (j - (n - 1) / 2) * h * 1.1, 0.004, h * 0.8, h * 0.7, 0x18181a);
  }
  const x = right ? q.x1 - 1.15 : q.x0 + 1.15;
  const z = back + 1.6;
  box(x, 0.7, z, 0.6, 0.04, 0.8, 0xf4f2ec, 0.01);
  box(x, 0, z, 0.08, 0.7, 0.4, STEEL);
  for (const e of [-1, 1]) {
    box(x + e * 0.62, 0.42, z, 0.44, 0.05, 0.44, 0x2a2e36, 0.02);
    k.rod('shop', [x + e * 0.62, 0, z], [x + e * 0.62, 0.42, z], 0.03, STEEL, 8);
  }
  k.somebody(x + 0.62, 0.02, z, -Math.PI / 2, 0xf4f4f2, 0xe8ecee, true);
  k.somebody(x - 0.62, 0.02, z, Math.PI / 2, pick(SHIRTS), 0, true);
  if (w > 6) k.somebody(bays[right ? 1 : bays.length - 2]!, 0.02, back + 0.95, Math.PI, pick(SHIRTS));
}
