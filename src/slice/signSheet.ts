import * as THREE from 'three';
import { GFX } from '../config';
import { marked } from './boardLight';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 247: a shop's name on its board, w by h (m), standing at (x, y, z) as `Kit.sheet` does. The picture is one shape
 * and shops are of all widths: it was pulled out to fit, so every name on a wide front was fat and every one on a narrow front
 * thin. The letters now keep their shape: past them a wide board is its own plain end drawn out, and a narrow one is cut
 * shorter; only a name longer than its shop is squeezed. `span`: the share of the picture's width that has letters on it.
 * Step 519: `lamps`: over it, the first at `at` along x and so far `apart`.
 */
export function signSheet(k: Kit, mat: string, x: number, y: number, z: number, w: number, h: number, span = 1, lamps?: { at: number; apart: number; shuts?: boolean }): void {
  const S = GFX.merge.signs;
  const whole = (h * S.w) / S.h;
  const natural = whole * (1 - GFX.signs.end * 2);
  // Where the picture is cut, across the board from its middle (m) and across the picture.
  let cuts: readonly (readonly [number, number])[];
  if (w <= natural) {
    const seen = Math.min(1, Math.max(w / whole, span + GFX.signs.margin));
    cuts = [[-w / 2, 0.5 - seen / 2], [w / 2, 0.5 + seen / 2]];
  } else cuts = [[-w / 2, 0], [-natural / 2, GFX.signs.end], [natural / 2, 1 - GFX.signs.end], [w / 2, 1]];
  const g = new THREE.PlaneGeometry(w, h, cuts.length - 1, 1);
  const [at, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < at.count; i++) {
    const [cx, u] = cuts[i % cuts.length]!;
    at.setX(i, cx);
    uv.setX(i, u);
  }
  // (Only the book's own material reads them: `signBook.ts`.)
  if (lamps && mat.startsWith('sg:')) g.userData.marks = Array.from({ length: at.count }, (_, i) => marked((x + at.getX(i) - lamps.at) / lamps.apart, at.getY(i) + h / 2, lamps.apart, lamps.shuts)).flat();
  k.add(mat, g.translate(x, y + h / 2, z));
}
