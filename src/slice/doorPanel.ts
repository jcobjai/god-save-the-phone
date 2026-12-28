import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 679: a front door's panels were a flat box each in a dark border, and every door had the same ring to knock with.
 * Now each panel has a moulding that stands proud of the frame, a sunk ground and a field with sloping edges; and doors differ in their brass.
 */
/** How far in from the panel's edge, how far out from the door's middle, how clean: from the frame to the field. */
const MOULD = [[0, 0.0435, 0.8], [0.006, 0.052, 1.06], [0.014, 0.0525, 1.04], [0.024, 0.033, 0.74], [0.036, 0.031, 0.8], [0.062, 0.041, 1]] as const;
export function doorPanel(k: Kit, x: number, y0: number, y1: number, w: number, color: number): void {
  k.afar(() => k.box('gloss', x, y0 + 0.035, 0.027, w - 0.07, y1 - y0 - 0.07, 0.018, color));
  k.fine(() => {
    const o = new Faces();
    const ring = (i: number): number[][] => {
      const [d, z] = MOULD[i]!;
      const [l, r, b, t] = [x - w / 2 + d, x + w / 2 - d, y0 + d, y1 - d];
      return [[l, b, z], [r, b, z], [r, t, z], [l, t, z]];
    };
    for (let i = 1; i < MOULD.length; i++) {
      const [p, q, c, e] = [ring(i - 1), ring(i), col(color, MOULD[i - 1]![2]), col(color, MOULD[i]![2])];
      for (let s = 0; s < 4; s++) {
        const n = (s + 1) % 4;
        o.tri(p[s]!, p[n]!, q[n]!, c, c, e);
        o.tri(p[s]!, q[n]!, q[s]!, c, e, e);
      }
    }
    const f = ring(MOULD.length - 1);
    o.tri(f[0]!, f[1]!, f[2]!, col(color));
    o.tri(f[0]!, f[2]!, f[3]!, col(color));
    o.put(k, 'gloss');
  });
}

export const KNOCKERS = 3;
/** Which brass a door has: its knocker, whether its knob is in the middle, whether it has a plate at the foot. */
export const brassOf = (number: number, color: number): { knocker: number; middle: boolean; plate: boolean } => {
  const h = (salt: number): number => hash01(number * 7 + (color % 97), salt);
  return { knocker: Math.floor(h(6791) * KNOCKERS), middle: h(6792) < 0.35, plate: h(6793) < 0.3 };
};
/** At (0, y) on the door's face: 0 a ring in a boss, 1 a bar hung from an urn, 2 a long drop with a scroll at its foot. */
export function knocker(k: Kit, kind: number, y: number, brass: number): void {
  if (kind === 0) {
    k.ball('brass', 0, y + 0.055, 0.05, 0.022, brass, 1, 10);
    k.add('brass', new THREE.TorusGeometry(0.042, 0.007, 6, 16).translate(0, y + 0.012, 0.062), brass);
    k.ball('brass', 0, y - 0.032, 0.046, 0.011, brass, 1, 8);
    return;
  }
  const o = new Faces();
  const plate = (r: readonly (readonly [number, number])[], z: number): void => {
    // Half its outline from the top down: the other half is the same.
    for (let i = 1; i < r.length; i++) {
      const [[a, p], [b, q]] = [r[i - 1]!, r[i]!];
      o.tri([-a, p, z], [-b, q, z], [b, q, z], col(brass, 0.9));
      if (a > 0) o.tri([-a, p, z], [b, q, z], [a, p, z], col(brass, 0.9));
    }
  };
  if (kind === 1) {
    plate([[0, y + 0.085], [0.012, y + 0.07], [0.008, y + 0.062], [0.026, y + 0.045], [0.022, y + 0.02], [0.01, y + 0.008], [0.016, y - 0.002]], 0.0475);
    o.put(k, 'brass');
    // Two arms and the bar between them.
    for (const s of [-1, 1]) k.rod('brass', [s * 0.012, y + 0.045, 0.056], [s * 0.034, y - 0.028, 0.062], 0.0055, brass, 6);
    k.rod('brass', [-0.042, y - 0.03, 0.062], [0.042, y - 0.03, 0.062], 0.0085, brass, 8);
    k.ball('brass', 0, y + 0.047, 0.055, 0.014, brass, 1, 8);
    return;
  }
  plate([[0, y + 0.09], [0.02, y + 0.075], [0.022, y + 0.05], [0.01, y + 0.035]], 0.0475);
  o.put(k, 'brass');
  k.ball('brass', 0, y + 0.062, 0.054, 0.016, brass, 1, 8);
  k.rod('brass', [0, y + 0.055, 0.062], [0, y - 0.02, 0.07], 0.009, brass, 8);
  k.add('brass', new THREE.TorusGeometry(0.017, 0.006, 5, 12, Math.PI * 1.5).rotateY(Math.PI / 2).translate(0, y - 0.034, 0.064), brass);
}
