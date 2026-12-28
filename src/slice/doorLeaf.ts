import * as THREE from 'three';
import { brassOf, doorPanel, knocker } from './doorPanel';
import type { Kit } from './kit';

type P = readonly [number, number];
interface Leaf {
  /** From where to where up the door each row of two panels is; the rest is rails. */
  rows: readonly P[];
  /** Whether its top row is glass. */
  glazed: boolean;
  /** How high the letter flap, the number and the knocker are, their middles. */
  flap: number;
  number: number;
  knocker: number;
}
/** GFX-MAP, step 373: six panels, four, and two under two lights. */
export const LEAVES: readonly Leaf[] = [
  { rows: [[0.2, 0.74], [0.9, 1.45], [1.6, 2.02]], glazed: false, flap: 0.82, number: 1.525, knocker: 1.27 },
  { rows: [[0.2, 0.8], [0.98, 2.02]], glazed: false, flap: 0.89, number: 1.78, knocker: 1.5 },
  { rows: [[0.2, 0.78], [1.0, 2.02]], glazed: true, flap: 0.89, number: 1.78, knocker: 1.5 },
];

const arc = (x: number, y: number, rx: number, ry: number, from: number, to: number): P[] => {
  const n = Math.max(3, Math.round(Math.abs(to - from) / 32));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
  });
};
/** Each figure as lines through points, 1 high and about 0.6 wide. */
const FIGURES: readonly (readonly P[])[] = [
  arc(0.3, 0.5, 0.27, 0.5, 90, 450),
  [[0.12, 0.8], [0.34, 1], [0.34, 0]],
  [...arc(0.3, 0.73, 0.26, 0.27, 165, -30), [0.05, 0], [0.58, 0]],
  [...arc(0.29, 0.76, 0.23, 0.24, 150, -80), ...arc(0.29, 0.28, 0.27, 0.27, 75, -155)],
  [[0.44, 0], [0.44, 1], [0.03, 0.3], [0.6, 0.3]],
  [[0.54, 1], [0.12, 1], [0.08, 0.55], ...arc(0.29, 0.32, 0.27, 0.32, 115, -150)],
  [[0.46, 1], [0.2, 0.7], ...arc(0.3, 0.3, 0.26, 0.3, 150, 510)],
  [[0.04, 1], [0.57, 1], [0.2, 0]],
  [...arc(0.3, 0.76, 0.21, 0.24, 270, -90), ...arc(0.3, 0.27, 0.26, 0.27, 90, -270)],
  [[0.14, 0], [0.4, 0.3], ...arc(0.3, 0.7, 0.26, 0.3, -30, 330)],
];

/** How the hall's lamp falls on what is behind the glass, `y` up the door: over the head, and little of it by the floor. */
export const hall = (y: number): number => 0.34 + 0.66 * Math.min(1, Math.max(0, (y - 0.95) / 1.05)) ** 1.5;
const STAINED = [0xa8362a, 0x2f5a9a, 0xd08a2a, 0x2f7a4e] as const;
/** Step 449: one light of a door: 0 frosted with a star cut in it, 1 a border of coloured glass, 2 plain with a net halfway up. */
function light(k: Kit, mat: string, x: number, y0: number, y1: number, w: number, way: number): void {
  const Z = 0.0255;
  const shade = (p: THREE.Vector3): number => hall(p.y);
  const sheet = (a: number, b: number, c: number, d: number, z: number, color: number, n = 1): void =>
    k.add(mat, new THREE.PlaneGeometry(b - a, d - c, 1, n).translate((a + b) / 2, (c + d) / 2, z), color, shade);
  const [l, r] = [x - w / 2, x + w / 2];
  if (way === 1) {
    const m = 0.034;
    sheet(l + m, r - m, y0 + m, y1 - m, Z, 0xd9b98a, 7);
    let i = 0;
    for (const [a, b] of [[l, l + m], [r - m, r]] as const) for (let q = 0; q < 6; q++) {
      const [c, d] = [y0 + m + ((y1 - y0 - 2 * m) * q) / 6, y0 + m + ((y1 - y0 - 2 * m) * (q + 1)) / 6];
      sheet(a, b, c, d, Z, STAINED[i++ % 2]!);
    }
    for (const [c, d] of [[y0, y0 + m], [y1 - m, y1]] as const) {
      sheet(l + m, r - m, c, d, Z, STAINED[2]);
      for (const [a, b] of [[l, l + m], [r - m, r]] as const) sheet(a, b, c, d, Z, STAINED[3]);
    }
    return;
  }
  sheet(l, r, y0, y1, Z, way ? 0xb8935f : 0xc9ad84, 7);
  if (way === 2) {
    // The net: to just over halfway, in folds.
    const top = y0 + (y1 - y0) * 0.6;
    for (let i = 0; i < 6; i++) sheet(l + (w * i) / 6, l + (w * (i + 1)) / 6, y0, top, Z + 0.0012, i % 2 ? 0xc9b084 : 0xb2976a, 3);
    return;
  }
  // The clear line round the frosting, and the star.
  const [m, t] = [0.026, 0.008];
  for (const [a, b, c, d] of [[l + m, l + m + t, y0 + m, y1 - m], [r - m - t, r - m, y0 + m, y1 - m], [l + m + t, r - m - t, y0 + m, y0 + m + t], [l + m + t, r - m - t, y1 - m - t, y1 - m]] as const) sheet(a, b, c, d, Z + 0.0012, 0x6a5236, 2);
  const mid = (y0 + y1) / 2 + 0.06;
  k.fine(() => {
    const star = new THREE.Shape(Array.from({ length: 16 }, (_, i) => {
      const R = i % 2 ? 0.022 : i % 4 ? 0.055 : 0.085;
      return new THREE.Vector2(Math.sin((i / 16) * Math.PI * 2) * R, Math.cos((i / 16) * Math.PI * 2) * R * 1.35);
    }));
    k.add(mat, new THREE.ShapeGeometry(star).translate(x, mid, Z + 0.0014), 0xffecc8, shade);
    for (const s of [-1, 1]) k.add(mat, new THREE.CircleGeometry(0.017, 4).scale(1, 1.6, 1).translate(x, mid + s * 0.2, Z + 0.0014), 0xffecc8, shade);
  });
}

/** The door itself, 0.92 wide and 2.15 high, its foot at (0, 0, 0), facing +z: `lit`: whether there is light in the hall. */
export function doorLeaf(k: Kit, kind: number, color: number, number: number, lit: boolean): void {
  const L = LEAVES[kind]!;
  const [HIGH, WIDE, STILE, MID] = [2.15, 0.92, 0.11, 0.13];
  const dark = new THREE.Color(color).multiplyScalar(0.5).getHex();
  const w = (WIDE - STILE * 2 - MID) / 2;
  const at = (MID + w) / 2;
  k.box('paint', 0, 0, 0, WIDE, HIGH, 0.05, dark);
  // The frame: three stiles, and rails between them.
  for (const [x, s] of [[-(WIDE - STILE) / 2, STILE], [0, MID], [(WIDE - STILE) / 2, STILE]] as const) k.box('gloss', x, 0, 0.032, s, HIGH, 0.024, color, 0.004);
  const edges = [0, ...L.rows.flat(), HIGH];
  for (let i = 0; i < edges.length; i += 2) for (const s of [-1, 1]) k.box('gloss', s * at, edges[i]!, 0.0315, w + 0.004, edges[i + 1]! - edges[i]!, 0.023, color, 0.004);
  L.rows.forEach(([y0, y1], row) => {
    for (const s of [-1, 1]) {
      if (L.glazed && row === L.rows.length - 1) {
        light(k, lit ? 'roomLit' : 'room', s * at, y0, y1, w, number % 3);
        k.poly('glass', [[s * at - w / 2, y0, 0.029], [s * at + w / 2, y0, 0.029], [s * at + w / 2, y1, 0.029], [s * at - w / 2, y1, 0.029]]);
        if (number % 3 === 2) for (const y of [y0 + (y1 - y0) * 0.25, y0 + (y1 - y0) * 0.75]) k.box('gloss', s * at, y, 0.032, w, 0.012, 0.01, color);
        continue;
      }
      // Raised in the middle, with a sunk border round it.
      doorPanel(k, s * at, y0, y1, w, color);
    }
  });
  const BRASS = 0xd9b65a;
  const own = brassOf(number, color);
  k.box('brass', 0, L.flap - 0.03, 0.047, 0.25, 0.06, 0.008, BRASS, 0.003);
  k.fine(() => {
    k.box('brass', 0, L.flap - 0.019, 0.053, 0.19, 0.036, 0.006, 0xb8923f, 0.002);
    knocker(k, own.knocker, L.knocker, BRASS);
    // The knob, in the middle of some, and the locks on the side that opens.
    const [kx, ky] = own.middle ? [0, L.flap + 0.115] : [0.405, L.flap + 0.11];
    k.ball('brass', kx, ky, 0.08, own.middle ? 0.034 : 0.028, BRASS, 1, 12);
    k.rod('brass', [kx, ky, 0.04], [kx, ky, 0.075], 0.011, BRASS, 8);
    if (own.plate) k.box('brass', 0, 0.035, 0.0465, WIDE - 0.09, 0.13, 0.005, 0xb8923f, 0.001);
    k.add('brass', new THREE.CylinderGeometry(0.018, 0.018, 0.008, 12).rotateX(Math.PI / 2).translate(0.405, L.flap + 0.42, 0.047), BRASS);
  });
  const h = 0.082;
  const text = String(number);
  [...text].forEach((d, i) => {
    const left = (i - (text.length - 1) / 2) * h * 0.74 - h * 0.3;
    const p = FIGURES[Number(d)]!;
    for (let q = 0; q + 1 < p.length; q++) k.rod('brass', [left + p[q]![0] * h, L.number + (p[q]![1] - 0.5) * h, 0.047], [left + p[q + 1]![0] * h, L.number + (p[q + 1]![1] - 0.5) * h, 0.047], 0.0055, BRASS, 4);
  });
}
