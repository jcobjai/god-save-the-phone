import * as THREE from 'three';
import { Rng } from '../core/rng';
import { highTable, litFloor, litPane, litRibs, mirrorBall, nightWalls } from './afterDark';
import { barTowel, eggs, tallStool } from './barTop';
import { barStool } from './friedChicken';
import { barGlass, CLIPS, handpull } from './handpull';
import type { Kit } from './kit';
import { spirit } from './packets';
import { cocktail, pint, publicTable, stool, tableLamp } from './poured';
import { dartboard, snug, wainscot } from './snug';
import { tavernOf } from './taverns';
import { till } from './till';
import { pictureAt, print } from './prints';

/**
 * GFX-MAP, step 104: pubs and bars. Both sill high, so what matters is what stands above a metre: the back of the bar, the
 * glasses over it, the walls, and who is at the counter. The frame is the front's: x along it, the glass at z 0.
 */
export interface Room {
  x0: number;
  x1: number;
  /** The door. */
  d0: number;
  d1: number;
  depth: number;
  shade: (p: THREE.Vector3, n: THREE.Vector3) => number;
  /** A number of its name's own, for what is picked by lot. */
  look: number;
  /** Step 352: ends without a wall, where nothing can hang. */
  open?: readonly [boolean, boolean];
}

/** Places along the window at least `step` apart, `half` m to each side of them clear of the walls and the door. */
export function spots(q: Pick<Room, 'x0' | 'x1' | 'd0' | 'd1'>, step: number, half: number): number[] {
  return ([[q.x0, q.d0], [q.d1, q.x1]] as const).flatMap(([a, b]) => {
    const room = b - a;
    const n = Math.floor((room - half * 2) / step + 1 + 1e-9);
    if (room < half * 2 || n < 1) return [];
    const gap = n > 1 ? (room - half * 2) / (n - 1) : 0;
    return Array.from({ length: n }, (_, i) => (n > 1 ? a + half + gap * i : (a + b) / 2));
  });
}

const SHIRTS = [0x2f4f6a, 0x8a3a2f, 0xe9e2d0, 0x3a3f46, 0x556a4a, 0xb08a4a] as const;
const BRASS = 0xd6b060;

export function bottle(k: Kit, mat: string, x: number, y: number, z: number, c: number, h = 0.2): void {
  k.tube(mat, x, y, z, 0.036, 0.036, h, c, 8);
  k.tube(mat, x, y + h, z, 0.03, 0.013, h * 0.45, c, 6, true);
}

export function pub(k: Kit, q: Room): void {
  const { x0, x1, depth } = q;
  const r = new Rng(q.look ^ Math.round((x1 - x0) * 977));
  const w = x1 - x0;
  const m = (x0 + x1) / 2;
  const box = (x: number, y: number, z: number, bw: number, h: number, d: number, c: number, round = 0): void => {
    if (bw > 0 && d > 0) k.box('shop', x, y, z, bw, h, d, c, round, q.shade);
  };
  const pick = (c: readonly number[]): number => c[r.int(c.length)]!;
  const DARK = 0x3a1c0e;
  const WOOD = 0x5a3018;
  const back = -depth;
  const seat = tavernOf(q.look)?.seat ?? 0x7a1c1c;

  // The back of the bar: posts and arches, a glass in every other bay, shelves of bottles in the rest, a cornice over all.
  const bays = Math.max(1, Math.round((w - 0.3) / 1.25));
  const bw = (w - 0.3) / bays;
  box(m, 2.46, back + 0.16, w - 0.2, 0.16, 0.3, DARK, 0.02);
  box(m, 2.62, back + 0.18, w - 0.1, 0.05, 0.36, WOOD, 0.01);
  for (let i = 0; i <= bays; i++) {
    const x = x0 + 0.15 + bw * i;
    k.tube('shop', x, 0.9, back + 0.22, 0.045, 0.055, 1.56, WOOD, 8);
    k.ball('shop', x, 2.72, back + 0.2, 0.045, BRASS, 1, 8);
  }
  for (let i = 0; i < bays; i++) {
    const x = x0 + 0.15 + bw * (i + 0.5);
    const glass = bays > 1 ? i % 2 === 1 : false;
    if (glass) {
      barGlass(k, q.shade, x, 1.25, back + 0.05, bw - 0.12, 1.2);
    }
    for (const y of glass ? [1.2] : [1.2, 1.62, 2.04]) {
      box(x, y, back + 0.16, bw - 0.1, 0.03, 0.22, WOOD);
      for (let p = x - bw / 2 + 0.13; p < x + bw / 2 - 0.1; p += 0.13) spirit(k, p, y + 0.03, back + 0.16, pick([0x3a6a3a, 0x8a5a1c, 0xe9e2c8, 0x5a1c1c, 0xb9772a, 0x2a3a2a]), 0.17 + r.next() * 0.05, r.int(28));
    }
  }
  // Lit from under the cornice, and by globes along the counter.
  k.box('bulb', m, 2.44, back + 0.3, w - 0.3, 0.02, 0.03, 0xffd9a0);
  if (depth >= 2.6) {
    // The counter: panelled, a brass rail at the foot, taps in threes, towels, glasses hung over it from a rack.
    const z = back + 1.25;
    box(m, 0, z, w - 0.5, 1.06, 0.5, DARK, 0.02);
    box(m, 1.06, z, w - 0.36, 0.06, 0.64, 0x7a4624, 0.02);
    // Step 668: its front in panels, as the walls are.
    k.move(x0 + 0.25, 0, z + 0.25, () => wainscot(k, w - 0.5, WOOD, 7));
    k.rod('brass', [x0 + 0.3, 0.16, z + 0.38], [x1 - 0.3, 0.16, z + 0.38], 0.02, BRASS, 6);
    const taps = Math.max(1, Math.round(w / 3.2));
    for (let i = 0; i < taps; i++) {
      const x = x0 + (w * (i + 0.5)) / taps;
      barTowel(k, q.shade, x, 1.12, z + 0.02, z + 0.32, 0.62, r.int(3) + (q.look % 2));
      // Step 626: each beer its own badge.
      for (const a of [-0.2, 0, 0.2]) handpull(k, q.shade, x + a, 1.134, z - 0.06, r.int(CLIPS * 4));
      pint(k, q.shade, x + 0.4, 1.12, z + 0.1, 0xc9852a, 1);
    }
    // A till at one end, eggs and mats at the other.
    if (w > 2.9) till(k, q.shade, x0 + 0.62, 1.12, z - 0.04, q.look % 89);
    if (w > 3.8) eggs(k, q.shade, x1 - 0.8, 1.12, z + 0.06, q.look % 83);
    box(m, 2.12, z, w - 0.5, 0.05, 0.42, DARK, 0.01);
    for (const a of [-1, 1]) k.rod('shop', [m + a * (w / 2 - 0.4), 2.17, z], [m + a * (w / 2 - 0.4), 3.08, z], 0.015, BRASS, 5);
    for (let i = 0, n = Math.max(2, Math.round(w / 1.3)); i < n; i++) k.ball('bulb', x0 + (w * (i + 0.5)) / n, 2.02, z - 0.08, 0.075, 0xffd9a0, 1, 10);
    for (let x = x0 + 0.4; x < x1 - 0.35; x += 0.17) k.tube('shop', x, 1.96, z + 0.1, 0.034, 0.022, 0.13, 0xdfe8ea, 8, true);
    // Stools, and those at the bar.
    const stools = Math.max(1, Math.floor((w - 0.8) / 0.95));
    const at = r.int(stools);
    for (let i = 0; i < stools; i++) {
      const x = x0 + 0.4 + ((w - 0.8) * (i + 0.5)) / stools;
      const here = i === at || (stools > 3 && i === (at + 2) % stools);
      if (here) k.somebody(x, 0.02, z + 0.62, Math.PI + (r.next() - 0.5) * 1.2, pick(SHIRTS), 0, false, 'pint');
      else {
        tallStool(k, q.shade, x, z + 0.6, seat);
      }
    }
    k.somebody(m + (r.next() - 0.5) * Math.max(0, w - 2), 0.02, back + 0.66, (r.next() - 0.5) * 0.8, 0xf2efe6, 0x222222);
  }
  // In the window: round tables, low stools, what has been drunk.
  let sitters = 2;
  if (depth >= 1.4)
    for (const x of spots(q, 1.45, 0.66)) {
      const z = -0.72;
      publicTable(k, q.shade, x, z);
      for (let i = 0; i < 3; i++) pint(k, q.shade, x + Math.cos(i * 2.1 + x) * 0.16, 0.755, z + Math.sin(i * 2.1 + x) * 0.16, pick([0xc9852a, 0x3a1c0e, 0xd9a13a]), [1, 0.62, 0.08][(i + Math.floor(Math.abs(x) * 7)) % 3]!);
      for (const a of [-1, 1]) stool(k, q.shade, x + a * 0.48, z, seat);
      if (sitters === 2 || (sitters > 0 && r.next() < 0.5)) {
        sitters--;
        const a = r.next() < 0.5 ? -1 : 1;
        k.somebody(x + a * 0.44, 0.02, z, (-a * Math.PI) / 2, pick(SHIRTS), 0, true, 'pint');
      }
    }
  // Step 667.
  snug(k, q);
  // On the side walls: a dartboard under its lamp, pictures, a board with what there is to eat. Beams across the ceiling.
  for (const e of [0, 1] as const) {
    if (q.open?.[e]) continue;
    const x = e ? x1 : x0;
    const s = e ? -1 : 1;
    for (let z = -0.55, i = 0; z > back + 0.75; z -= 0.8, i++) {
      if ((i + e) % 3 === 1) {
        k.move(x + s * 0.012, 1.73, z, () => dartboard(k, 0.95, (q.look % 100) + i + e), (s * Math.PI) / 2);
        k.box('bulb', x + s * 0.2, 2.12, z, 0.06, 0.03, 0.3, 0xffe0a0);
      } else if ((i + e) % 3 === 2) {
        box(x + s * 0.02, 1.35, z, 0.03, 0.78, 0.56, DARK, 0.005);
        print(k, 'chalk', pictureAt(q.look, i + e), x + s * 0.04, 1.74, z, 0.48, 0.7, (s * Math.PI) / 2, 0.92);
      } else {
        box(x + s * 0.02, 1.42, z, 0.03, 0.6, 0.5, BRASS, 0.005);
        print(k, 'old', pictureAt(q.look, i + e * 2), x + s * 0.038, 1.72, z, 0.41, 0.51, (s * Math.PI) / 2, 0.85);
      }
    }
  }
  for (let i = 0, n = Math.max(2, Math.round(w / 1.4)); i < n; i++) box(x0 + (w * (i + 0.5)) / n, 2.97, back / 2, 0.14, 0.13, depth - 0.1, 0x2a160c);
}

/** The colour a bar is lit in. */
export const barGlow = (look: number): number => [0xff5aa0, 0x5ac8ff, 0xffa040][look % 3]!;

/** Step 677: its floor, which goes to the street and so under the door: laid by itself, as `nightBar` keeps the way in free. */
export const barFloor = (k: Kit, q: Room): void => litFloor(k, q, q.depth >= 2.6 ? 1.53 - q.depth : null, q.depth >= 1.4 ? spots(q, 1.4, 0.6) : [], barGlow(q.look));

export function nightBar(k: Kit, q: Room): void {
  const { x0, x1, depth } = q;
  const r = new Rng(q.look ^ Math.round((x1 - x0) * 977));
  const w = x1 - x0;
  const m = (x0 + x1) / 2;
  const box = (x: number, y: number, z: number, bw: number, h: number, d: number, c: number, round = 0): void => {
    if (bw > 0 && d > 0) k.box('shop', x, y, z, bw, h, d, c, round, q.shade);
  };
  const pick = (c: readonly number[]): number => c[r.int(c.length)]!;
  const back = -depth;
  const GLOW = barGlow(q.look);
  const DARK = 0x1a1220;

  // A wall of bottles lit from behind, in a dark frame; a sign in tubes of light beside it where there is room for one.
  const sign = w > 5;
  const bw = sign ? w - 2.1 : w - 0.4;
  const bx = sign ? x0 + 0.2 + bw / 2 : m;
  // Step 669.
  nightWalls(k, q, 0x5a2a5a, GLOW, [bx - bw / 2, bx + bw / 2, 1.12, 2.72]);
  box(bx, 1.12, back + 0.05, bw, 1.6, 0.06, DARK);
  const cells = Math.max(2, Math.round(bw / 0.85));
  for (let i = 0; i < cells; i++)
    for (const [n, y] of [1.2, 1.7, 2.2].entries()) {
      const x = bx - bw / 2 + (bw * (i + 0.5)) / cells;
      litPane(k, x, y, back + 0.09, bw / cells - 0.07, 0.42, (i + n) % 2 ? 0x8a5a78 : new THREE.Color(GLOW).multiplyScalar(0.55).getHex());
      box(x, y - 0.035, back + 0.17, bw / cells - 0.03, 0.03, 0.18, 0x3a2a4a);
      for (let p = x - bw / cells / 2 + 0.1; p < x + bw / cells / 2 - 0.07; p += 0.125) spirit(k, p, y - 0.005, back + 0.18, pick([0x2a1a12, 0x143a24, 0xd8c8a0, 0x7a3a1c, 0x2a3a5a, 0xc8d8dc]), 0.17 + r.next() * 0.06, r.int(28));
    }
  if (sign) {
    // A glass with a stem, an olive in it: over the end of the counter.
    const x = x1 - 1;
    const z = back + 0.07;
    const tube = (l: readonly (readonly [number, number])[], c: number): void => {
      for (let i = 0; i + 1 < l.length; i++) k.rod('bulb', [x + l[i]![0], l[i]![1], z], [x + l[i + 1]![0], l[i + 1]![1], z], 0.014, c, 6);
    };
    tube([[-0.42, 2.45], [0.42, 2.45], [0, 1.95], [-0.42, 2.45]], GLOW);
    tube([[0, 1.95], [0, 1.45]], GLOW);
    tube([[-0.25, 1.45], [0.25, 1.45]], GLOW);
    tube([[-0.12, 2.12], [0.3, 2.62]], 0xfff0c0);
    k.ball('bulb', x - 0.02, 2.24, z + 0.01, 0.055, 0x9af06a, 1, 8);
  }
  if (depth >= 2.6) {
    const z = back + 1.25;
    box(m, 0, z, w - 0.5, 1.06, 0.5, DARK, 0.02);
    box(m, 1.06, z, w - 0.36, 0.05, 0.62, 0x2c2230, 0.02);
    k.box('bulb', m, 1.02, z + 0.285, w - 0.5, 0.025, 0.03, GLOW);
    litRibs(k, x0 + 0.25, x1 - 0.25, z + 0.252, 0x33263c, GLOW);
    // Lamps low over the counter, one to a stool, and drinks under them.
    const stools = Math.max(2, Math.floor((w - 0.8) / 0.9));
    const at = r.int(stools);
    for (let i = 0; i < stools; i++) {
      const x = x0 + 0.4 + ((w - 0.8) * (i + 0.5)) / stools;
      k.rod('shop', [x, 3.08, z], [x, 2.0, z], 0.006, 0x111111, 4);
      k.ball('bulb', x, 1.94, z, 0.07, 0xffc890, 1, 10);
      cocktail(k, q.shade, x + 0.12, 1.11, z + 0.12, r.int(4));
      if (i === at || (stools > 3 && i === (at + 1) % stools)) k.somebody(x, 0.02, z + 0.62, Math.PI + (i === at ? 0.5 : -0.5), pick(SHIRTS));
      else {
        barStool(k, q.shade, x, z + 0.6, 0x6a2a5a);
      }
    }
    k.somebody(bx + (r.next() - 0.5) * Math.max(0, bw - 1), 0.02, back + 0.66, (r.next() - 0.5) * 0.8, 0x18181c, 0x111111);
  }
  // High tables in the window, a light and two glasses on each; now and then somebody at one.
  let standing = 2;
  if (depth >= 1.4)
    for (const x of spots(q, 1.4, 0.6)) {
      const z = -0.62;
      highTable(k, q.shade, x, z, GLOW, Math.round(x * 10));
      tableLamp(k, x, 1.08, z, GLOW);
      for (const a of [-0.17, 0.15]) {
        cocktail(k, q.shade, x + a, 1.08, z + a * 0.6, r.int(4));
      }
      if (standing === 2 || (standing > 0 && r.next() < 0.5)) {
        standing--;
        const a = r.next() < 0.5 ? -1 : 1;
        k.somebody(x + a * 0.36, 0.02, z - 0.28, -a * 1.1, pick([0x22222a, 0x8a2f6a, 0x2f4f8a, 0xd6d6d6]));
      }
    }
  // Along the side walls a strip of light, and who has played here (step 403).
  for (const e of [0, 1] as const) {
    if (q.open?.[e]) continue;
    const x = e ? x1 : x0;
    const s = e ? -1 : 1;
    k.box('bulb', x + s * 0.02, 2.75, back / 2, 0.02, 0.03, depth - 0.2, GLOW);
    for (let z = -0.6, i = 0; z > back + 0.7; z -= 0.95, i++) {
      box(x + s * 0.02, 1.35, z, 0.03, 0.85, 0.62, 0x0e0a12, 0.005);
      print(k, 'gig', pictureAt(q.look, i + e * 3), x + s * 0.037, 1.775, z, 0.56, 0.79, (s * Math.PI) / 2, 0.85);
    }
  }
  // A ball of mirrors.
  k.rod('shop', [m, 3.08, Math.max(back + 0.4, -1.4)], [m, 2.86, Math.max(back + 0.4, -1.4)], 0.006, 0x9a9ea0, 4);
  mirrorBall(k, q, m, 2.68, Math.max(back + 0.4, -1.4), 0.18, 3.07, GLOW);
}
