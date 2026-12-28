import * as THREE from 'three';
import { WINDOWS } from '../config';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 509: a slatted blind: one sheet, its slats drawn by the unlit material all such things share (`merge.ts`;
 * `aSurf.y` 1), and gone into plain cloth where they are too fine to be seen. Its uv.y counts slats.
 */
const S = WINDOWS.slats;
const f = (n: number): string => n.toFixed(4);
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** What one slat comes to over all. */
const MEAN = (S.head + S.foot) / 2 * (1 - S.gap) + S.dark * S.gap;

/** How light it is `v` slats up, with `wide` slats to a pixel (the same sums as the shader's). */
export function slatAt(v: number, wide: number): number {
  const t = v - Math.floor(v);
  const own = t < S.gap ? S.dark : S.foot + ((S.head - S.foot) * (t - S.gap)) / (1 - S.gap);
  return own + (MEAN - own) * smooth(0.3, 0.6, wide);
}

export const SLATS_GLSL = /* glsl */ `
float slatAt(float v) {
  float wide = fwidth(v);
  float t = fract(v);
  float own = mix(${f(S.dark)}, mix(${f(S.foot)}, ${f(S.head)}, (t - ${f(S.gap)}) / ${f(1 - S.gap)}), smoothstep(${f(S.gap)} - wide, ${f(S.gap)} + wide, t) * (1.0 - smoothstep(1.0 - wide, 1.0, t) * 0.5));
  return mix(own, ${f(MEAN)}, smoothstep(0.3, 0.6, wide));
}`;

/** One hung before a window, from x0 to x1 and y0 to y1. */
export function slatted(k: Kit, lit: boolean, x0: number, x1: number, y0: number, y1: number, z: number, color: number, shade?: (p: THREE.Vector3) => number): void {
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i++) uv.setY(i, (p.getY(i) - y0) / S.each);
  k.add(lit ? 'slatsLit' : 'slats', g, color, shade);
  // The bar at its foot.
  k.fine(() => k.box(lit ? 'drapeLit' : 'drape', (x0 + x1) / 2, y0 - 0.012, z + 0.004, x1 - x0, 0.022, 0.02, color));
}
