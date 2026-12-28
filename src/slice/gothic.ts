import * as THREE from 'three';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 158: what a church's walls have in them (`landmarks.ts`): windows of leaded glass set back in stone, with a
 * pointed or a round head, and boarded doors in a stone arch. All in a wall facing +z, whose face is at z = 0.
 */

export type Head = 'point' | 'round';
const IRON = 0x1d2224;

/** How high the head of an opening `w` wide rises above its straight sides: two arcs, each struck from the other's foot, or half a round. */
export const headOf = (w: number, head: Head): number => (head === 'point' ? (w * Math.sqrt(3)) / 2 : w / 2);

/** An opening, its foot at y = 0 and in the middle of x, straight to `h` and then its head. */
export function archShape(w: number, h: number, head: Head): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  if (head === 'point') {
    s.absarc(-w / 2, h, w, 0, Math.PI / 3, false);
    s.absarc(w / 2, h, w, (Math.PI * 2) / 3, Math.PI, false);
  } else s.absarc(0, h, w / 2, 0, Math.PI, false);
  s.closePath();
  return s;
}

/** A band `b` wide round an opening's sides and head, `d` deep, its back at z = `z`. */
export function archBand(k: Kit, w: number, h: number, head: Head, b: number, z: number, d: number, color: number, mat = 'portland'): void {
  const outer = archShape(w + b * 2, h, head);
  outer.holes.push(new THREE.Path(archShape(w, h, head).getPoints(5)));
  k.add(mat, new THREE.ExtrudeGeometry(outer, { depth: d, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, z), color);
}

export interface WindowSpec {
  x: number;
  y: number;
  w: number;
  /** To where the head begins. */
  h: number;
  head: Head;
  /** Its glass (`leaded`). */
  glass: string;
  stone: number;
  /** Upright bars as well as the ones across. */
  uprights?: number;
}

export function archWindow(k: Kit, s: WindowSpec): void {
  const b = Math.min(0.2, s.w * 0.16);
  k.move(s.x, s.y, 0, () => {
    // The glass's picture is laid by the metre: a flat shape's own coordinates.
    k.add(s.glass, new THREE.ShapeGeometry(archShape(s.w, s.h, s.head), 6).translate(0, 0, 0.03));
    archBand(k, s.w, s.h, s.head, b, 0, 0.13, s.stone);
    k.box('portland', 0, -0.17, 0.09, s.w + b * 2 + 0.16, 0.17, 0.22, s.stone);
    const top = s.h + headOf(s.w, s.head) * 0.4;
    const n = Math.max(1, Math.round(top / 0.85));
    for (let i = 1; i < n + 1; i++) if ((i * top) / n <= s.h + 0.01) k.box('iron', 0, (i * top) / n - 0.015, 0.045, s.w, 0.03, 0.02, IRON);
    for (let i = 1; i <= (s.uprights ?? 0); i++) k.box('iron', -s.w / 2 + (i * s.w) / (s.uprights! + 1), 0, 0.045, 0.04, s.h + headOf(s.w, s.head) * 0.7, 0.02, IRON);
  });
}

export interface DoorSpec {
  w: number;
  h: number;
  /** How far its sill is above the pavement (m). */
  step: number;
  color: number;
  stone: number;
}

/** A pair of boarded doors with a pointed head, on strap hinges, in an arch of two orders, up two steps. */
export function archDoor(k: Kit, s: DoorSpec): void {
  const { w, h, step } = s;
  k.box('granite', 0, 0, 0.45, w + 1.1, step / 2, 0.9, 0xb9b4aa, 0.015);
  k.box('granite', 0, step / 2, 0.3, w + 0.7, step / 2, 0.6, 0xc4bfb4, 0.015);
  k.move(0, step, 0, () => {
    archBand(k, w + 0.36, h, 'point', 0.26, 0, 0.34, s.stone);
    archBand(k, w, h, 'point', 0.18, 0, 0.2, s.stone);
    k.add('paint', new THREE.ShapeGeometry(archShape(w, h, 'point'), 6).translate(0, 0, 0.05), s.color);
    // The gaps between the boards, and the one the leaves part at.
    const boards = Math.round(w / 0.2);
    for (let i = 1; i < boards; i++) {
      const x = -w / 2 + (i * w) / boards;
      const up = h + Math.sqrt(Math.max(0, w * w - (Math.abs(x) + w / 2) ** 2));
      const mid = Math.abs(x) < 0.02;
      k.box('iron', x, 0.02, 0.052, mid ? 0.022 : 0.01, up - 0.04, 0.006, 0x0c0e0f);
    }
    for (const side of [-1, 1]) {
      for (const y of [h * 0.18, h * 0.55, h * 0.92]) {
        k.box('iron', side * (w * 0.28), y, 0.065, w * 0.4, 0.06, 0.018, IRON);
        k.ball('iron', side * (w * 0.09), y + 0.03, 0.065, 0.055, IRON, 0.5, 8);
      }
      k.add('brass', new THREE.TorusGeometry(0.075, 0.013, 6, 16).translate(side * 0.16, h * 0.42, 0.085), 0xb08d45);
    }
  });
}

/** A pair of panelled doors `w` by `h` in a square opening, three panels to a leaf. */
export function panelDoor(k: Kit, s: { w: number; h: number; color: number }): void {
  const { w, h, color } = s;
  const dark = new THREE.Color(color).multiplyScalar(0.55).getHex();
  const leaf = w / 2;
  for (const side of [-1, 1]) {
    const x = (side * leaf) / 2;
    k.box('paint', x, 0, 0.02, leaf, h, 0.05, color);
    const pw = leaf * 0.68;
    for (const [y0, y1] of [[0.05, 0.3], [0.36, 0.67], [0.73, 0.95]] as const) {
      const [y, ph] = [y0 * h, (y1 - y0) * h];
      k.box('paint', x, y, 0.047, pw, ph, 0.012, dark);
      k.box('paint', x, y + 0.05, 0.056, pw - 0.1, ph - 0.1, 0.02, color, 0.006);
    }
    k.ball('brass', side * 0.09, h * 0.33, 0.085, 0.035, 0xb08d45, 1, 10);
  }
  k.box('iron', 0, 0.02, 0.046, 0.014, h - 0.04, 0.006, 0x0c0e0f);
}
