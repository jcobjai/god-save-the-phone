import * as THREE from 'three';
import { GFX } from '../config';
import { GROUND, KERB } from '../map/frontGrid';
import { cornice, mul } from './facade';
import type { Building } from './front';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 505: a building of brick or stone too low for a floor of windows over its shop: one storey behind a high
 * parapet, as such shops are, with piers and sunk panels under a cornice.
 */
export const isSquat = (b: Pick<Building, 'h' | 'office' | 'podium' | 'low' | 'above'>): boolean => !b.office && !b.podium && !b.low && b.above === undefined && b.h - KERB - GROUND < GFX.squat.under;

/** Its wall over the ground floor, from x0 to x1, in so many panels. The plain wall behind and the coping are the caller's. */
export function squat(k: Kit, x0: number, x1: number, b: Building, panels: number, color: number): void {
  const S = GFX.squat;
  const top = b.h - KERB;
  const tall = top - GROUND;
  const size = Math.min(1, tall / 1.6) * S.cornice;
  const eaves = top - 0.46 * size - 0.12;
  if (b.top !== 'none') cornice(k, b.trim, x0, x1, eaves, b.trimColor, b.top, size);
  else for (let i = 0; i < 2; i++) k.box(b.wall, (x0 + x1) / 2, eaves - 0.05 + i * 0.12, 0.03 + i * 0.015, x1 - x0, 0.075, 0.06, color);
  // (Clear of the brackets.)
  const [low, high] = [GROUND + S.foot, eaves - (b.top === 'bracket' ? 0.3 : 0.12) * size];
  if (high - low < S.least) return;
  const w = x1 - x0;
  const n = Math.max(1, panels);
  k.box(b.wall, x0 + w / 2, low, S.out / 2, w, S.rail, S.out, color);
  k.box(b.wall, x0 + w / 2, high - S.rail, S.out / 2, w, S.rail, S.out, color);
  for (let i = 0; i <= n; i++) k.box(b.wall, x0 + S.pier / 2 + ((w - S.pier) * i) / n, low, S.out / 2 + 0.002, S.pier, high - low, S.out + 0.004, color);
  // Step 532: brick on brick was one blank band from across the street. A course of stone under it, and in each panel a stone: a lozenge, or a slab.
  k.box(b.trim, x0 + w / 2, low - 0.1, 0.035, w, 0.1, 0.07, b.trimColor);
  const [pw, ph] = [(w - S.pier) / n - S.pier, high - low - S.rail * 2];
  const y = (low + high) / 2;
  if (pw < 0.4 || ph < 0.25) return;
  const lozenge = b.top === 'dentil' || ph > 1.1;
  for (let i = 0; i < n; i++) {
    const x = x0 + S.pier / 2 + ((w - S.pier) * (i + 0.5)) / n;
    // The brick in the sunk part lies in the shade of its frame.
    k.box(b.wall, x, y - ph / 2, 0.004, pw, ph, 0.008, mul(color, 0.78));
    if (lozenge) {
      const [rx, ry] = [Math.min(pw * 0.36, ph * 0.8), ph * 0.36];
      const g = new THREE.CylinderGeometry(0.86, 1, 0.035, 4, 1).rotateX(Math.PI / 2).scale(rx, ry, 1).translate(x, y, 0.024);
      k.add(b.trim, g, b.trimColor);
    } else k.box(b.trim, x, y - ph * 0.3, 0.02, pw * 0.8, ph * 0.6, 0.03, b.trimColor);
  }
}
