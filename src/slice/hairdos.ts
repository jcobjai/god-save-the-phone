import * as THREE from 'three';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 557: the pictures of hair to choose from on a barber's walls (295 of them on the two maps). Each was a disc
 * with a square on it. Now cut paper, layer on layer: hair behind, shoulders, neck, ears, a face at peace, and one of
 * eight cuts. The last is a crown, which is hair. Any cut comes with any hair and any face.
 */
type P = readonly [number, number];
export const HAIRS = [0x1a1512, 0x3a2416, 0x6a4326, 0xb58a4a, 0x8a3a1e, 0x7d7873, 0x2a2a30] as const;
export const SKINS = [0xe8bf9c, 0xc98f68, 0x8a5a3c, 0x5a3826, 0xd9a67e] as const;

/** Where a head is: half as wide and as high as this, its middle so high (m). */
const [RX, RY, MID] = [0.088, 0.116, 0.035];
/** Points along the head's outline, `grown` m out from it, from `from` to `to` in twelfths of a turn: 0 at the right ear, 3 on top. */
const round = (from: number, to: number, grown: number, up = grown, n = 8): P[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 6;
    return [Math.cos(a) * (RX + grown), MID + Math.sin(a) * (RY + up)];
  });

/** A cut: what is behind the head, and what is on it. */
const CUTS: readonly { back?: readonly P[]; on: readonly (readonly P[])[] }[] = [
  // Short at the sides, brushed over.
  { on: [[...round(0.2, 5.8, 0.012, 0.034, 12), [-0.084, 0.085], [-0.05, 0.112], [0.02, 0.098], [0.074, 0.118], [0.086, 0.085]]] },
  // A quiff.
  { on: [[...round(0.4, 2, 0.008, 0.02, 4), [0.085, 0.215], [0.03, 0.232], [-0.045, 0.222], [-0.1, 0.18], ...round(5.1, 5.8, 0.012, 0.012, 2), [-0.078, 0.1], [-0.03, 0.128], [0.05, 0.12], [0.08, 0.09]]] },
  // Curls, wide.
  { back: Array.from({ length: 28 }, (_, i): P => [Math.cos((i / 28) * Math.PI * 2) * (i % 2 ? 0.148 : 0.134), 0.082 + Math.sin((i / 28) * Math.PI * 2) * (i % 2 ? 0.142 : 0.128)]), on: [[...round(0.6, 5.4, 0.006, 0.006, 10), [-0.06, 0.1], [-0.03, 0.116], [0, 0.104], [0.03, 0.116], [0.06, 0.1]]] },
  // To the shoulders, parted in the middle.
  { back: [...round(0, 6, 0.032, 0.034, 12), [-0.132, -0.13], [-0.08, -0.15], [0.08, -0.15], [0.132, -0.13]], on: [[...round(0, 3, 0.012, 0.022, 7), [0.03, 0.128], [0.068, 0.09], [0.08, 0.02]], [...round(3, 6, 0.012, 0.022, 7), [-0.08, 0.02], [-0.068, 0.09], [-0.03, 0.128]]] },
  // A bob with a fringe.
  { back: [...round(0, 6, 0.034, 0.03, 12), [-0.128, -0.05], [-0.06, -0.066], [0.06, -0.066], [0.128, -0.05]], on: [[...round(0, 6, 0.02, 0.026, 12), [-0.094, 0.062], [0.094, 0.062]]] },
  // Up, in a bun.
  { back: Array.from({ length: 14 }, (_, i): P => [Math.cos((i / 14) * Math.PI * 2) * 0.052, 0.198 + Math.sin((i / 14) * Math.PI * 2) * 0.046]), on: [[...round(0.3, 5.7, 0.008, 0.014, 12), [-0.074, 0.09], [0, 0.136], [0.074, 0.09]]] },
  // A flat top.
  { on: [[[0.092, 0.07], [0.1, 0.2], [0.09, 0.212], [-0.09, 0.212], [-0.1, 0.2], [-0.092, 0.07], [-0.078, 0.112], [0.078, 0.112]]] },
  // By royal appointment.
  { on: [[[0.092, 0.07], [0.124, 0.236], [0.062, 0.176], [0, 0.262], [-0.062, 0.176], [-0.124, 0.236], [-0.092, 0.07], [-0.074, 0.108], [0, 0.122], [0.074, 0.108]]] },
];
export const HAIRDOS = CUTS.length;

/** Which picture hangs `i`th in the shop of this look: each cut once before any comes again, and one crown; `a`, `b` (0 to 1) say whose hair and face. */
export const pictured = (look: number, i: number, a: number, b: number): number => {
  const crown = 1 + (look % 3);
  const cut = i === crown ? HAIRDOS - 1 : ((look >>> 2) + i - (i > crown ? 1 : 0)) % (HAIRDOS - 1);
  return cut + HAIRDOS * (Math.floor(a * HAIRS.length) + HAIRS.length * Math.floor(b * SKINS.length));
};

const flat = (points: readonly P[], z: number): THREE.BufferGeometry => new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))).translate(0, 0, z);
const oval = (x: number, y: number, rx: number, ry: number, z: number, n: number): THREE.BufferGeometry => new THREE.CircleGeometry(1, n).scale(rx, ry, 1).translate(x, y, z);
/** How far one sheet lies before the next (m). */
const SHEET = 0.003;

/** The `n`th picture, its middle at (0, 0, 0) and looking +z, on paper 0.46 by 0.64 m; `shirt`: what is worn. */
export function hairdo(k: Kit, n: number, shirt: number): void {
  const cut = CUTS[n % HAIRDOS]!;
  const hair = HAIRS[Math.floor(n / HAIRDOS) % HAIRS.length]!;
  const skin = SKINS[Math.floor(n / (HAIRDOS * HAIRS.length)) % SKINS.length]!;
  const mul = (c: number, by: number): number => new THREE.Color(c).multiplyScalar(by).getHex();
  k.fine(() => {
    if (cut.back) k.add('shop', flat(cut.back, 0), mul(hair, 0.72));
    k.add('shop', flat([[0.2, -0.32], [0.186, -0.215], [0.14, -0.176], [0.045, -0.14], [-0.045, -0.14], [-0.14, -0.176], [-0.186, -0.215], [-0.2, -0.32]], SHEET), shirt);
    // The neck, darker under the chin, and as far as the collar.
    k.add('shop', flat([[0.04, -0.03], [0.046, -0.142], [0, -0.186], [-0.046, -0.142], [-0.04, -0.03]], SHEET * 2), mul(skin, 0.74));
    for (const s of [-1, 1]) k.add('shop', oval(s * 0.09, 0.03, 0.016, 0.028, SHEET * 2, 8), mul(skin, 0.84));
    k.add('shop', oval(0, MID, RX, RY, SHEET * 3, 20), skin);
    // A face at peace: brows, eyes shut, a nose, a mouth that has been told not to move.
    const line = (x: number, y: number, w: number, h: number, c: number): void => k.poly('shop', [[x - w / 2, y - h / 2, SHEET * 4], [x + w / 2, y - h / 2, SHEET * 4], [x + w / 2, y + h / 2, SHEET * 4], [x - w / 2, y + h / 2, SHEET * 4]], c);
    for (const s of [-1, 1]) {
      line(s * 0.037, 0.056, 0.036, 0.007, mul(hair, 0.8));
      line(s * 0.037, 0.032, 0.026, 0.005, mul(skin, 0.4));
    }
    line(0.006, 0.006, 0.006, 0.036, mul(skin, 0.78));
    line(0, -0.036, 0.036, 0.008, mul(skin, 0.58));
    for (const p of cut.on) k.add('shop', flat(p, SHEET * 5), hair);
  });
  k.afar(() => {
    k.poly('shop', [[0.19, -0.32, SHEET], [0.15, -0.17, SHEET], [-0.15, -0.17, SHEET], [-0.19, -0.32, SHEET]], shirt);
    k.add('shop', oval(0, MID - 0.02, RX, RY + 0.02, SHEET * 3, 8), skin);
    for (const p of cut.on) k.add('shop', flat(p, SHEET * 5), hair);
  });
}
