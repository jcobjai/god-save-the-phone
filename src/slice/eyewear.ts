import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 652: spectacles. Every pair in every optician's was two three-sided rings with a pin between them, and all
 * were round. They come in seven shapes now, with lenses that catch the light, and cost half as much.
 */
export type P3 = readonly [number, number, number];
/** One lens as seen from the front, the nose at its left: corners as shares of half its width and of half its height. */
const FORMS: readonly { readonly w: number; readonly h: number; readonly at: readonly (readonly [number, number])[]; readonly brow?: number }[] = [
  // Round; square; a cat's, up at the corner; half a moon, for looking over; a drop; six sides; and with a heavy brow.
  { w: 0.2, h: 0.2, at: [[-1, 0], [-0.71, -0.71], [0, -1], [0.71, -0.71], [1, 0], [0.71, 0.71], [0, 1], [-0.71, 0.71]] },
  { w: 0.215, h: 0.155, at: [[-0.95, 0.2], [-0.8, -0.85], [-0.4, -1], [0.55, -1], [0.9, -0.8], [1, 0.75], [0.8, 1], [-0.8, 1]] },
  { w: 0.22, h: 0.16, at: [[-0.95, 0.1], [-0.7, -0.75], [0, -1], [0.7, -0.75], [1, 0.3], [1.22, 1.25], [0.3, 0.85], [-0.75, 0.8]] },
  { w: 0.2, h: 0.12, at: [[-1, 0.8], [-0.85, -0.2], [-0.4, -0.9], [0.4, -0.9], [0.85, -0.2], [1, 0.8], [0.5, 0.86], [-0.5, 0.86]] },
  { w: 0.215, h: 0.19, at: [[-0.8, 0.45], [-0.7, -0.3], [-0.1, -0.95], [0.6, -0.95], [1, -0.2], [1, 0.6], [0.6, 0.95], [-0.5, 0.95]] },
  { w: 0.21, h: 0.185, at: [[-1, 0], [-0.6, -0.8], [-0.1, -0.95], [0.5, -0.9], [1, 0], [0.55, 0.9], [0, 0.95], [-0.55, 0.9]] },
  { w: 0.21, h: 0.17, at: [[-0.95, 0.4], [-0.75, -0.6], [-0.2, -1], [0.4, -0.95], [0.9, -0.4], [1.05, 0.8], [0.7, 1], [-0.8, 0.95]], brow: 2.3 },
];
export const EYEWEAR = FORMS.length;

/**
 * A pair `size` across. `place`: where a point `u` along, `v` up and `out` towards who looks is, from the middle of the bridge.
 * `deep`: with the edge of the rim (what is near the glass).
 */
export function pair(o: Faces, place: (u: number, v: number, out: number) => P3, size: number, form: number, rim: number, lens: number, by = 1, deep = false): void {
  const { w, h, at, brow = 1 } = FORMS[((form % EYEWEAR) + EYEWEAR) % EYEWEAR]!;
  const t = size * 0.034;
  for (const s of [-1, 1]) {
    const mid = s * size * 0.265;
    const p = (i: number, grow: number, out: number): P3 => {
      const [a, b] = at[(i + at.length) % at.length]!;
      const up = b > 0.5 && grow > 0 ? grow * brow : grow;
      const l = Math.hypot(a, b) || 1;
      return place(mid + s * (a * w * size + (a / l) * grow), b * h * size + (b / l) * up, out);
    };
    // (Mirrored on one side: turned round so that both face the street.)
    const tri = (a: P3, b: P3, c: P3, ...cols: THREE.Color[]): void => (s > 0 ? o.tri(a, b, c, ...cols) : o.tri(a, c, b, ...(cols.length === 3 ? [cols[0]!, cols[2]!, cols[1]!] : cols)));
    const n = at.length;
    for (let i = 0; i < n; i++) {
      const light = at[i]![1] > 0.3 ? 1.25 : at[i]![1] < -0.3 ? 0.75 : 1;
      const c = col(rim, by * light);
      tri(p(i, t, 0), p(i + 1, t, 0), p(i + 1, -t * 0.4, 0), c);
      tri(p(i, t, 0), p(i + 1, -t * 0.4, 0), p(i, -t * 0.4, 0), c);
      if (deep) {
        const d = col(rim, by * light * 0.55);
        tri(p(i, t, -t * 1.6), p(i + 1, t, -t * 1.6), p(i + 1, t, 0), d);
        tri(p(i, t, -t * 1.6), p(i + 1, t, 0), p(i, t, 0), d);
      }
    }
    // The glass: paler at the top, where the street is in it.
    const tone = (i: number): THREE.Color => col(lens, by * (0.72 + 0.34 * at[i]![1]));
    for (let i = 1; i + 1 < n; i++) tri(p(0, -t * 0.3, -t * 0.4), p(i, -t * 0.3, -t * 0.4), p(i + 1, -t * 0.3, -t * 0.4), tone(0), tone(i), tone(i + 1));
  }
  // The bridge.
  const [b, y] = [size * 0.075, size * 0.05];
  const c = col(rim, by * 1.15);
  o.tri(place(-b, y - t, 0), place(b, y - t, 0), place(b, y + t * 0.6, 0), c);
  o.tri(place(-b, y - t, 0), place(b, y + t * 0.6, 0), place(-b, y + t * 0.6, 0), c);
}

/** One to be picked up: on its own, facing +z, with its arms folded back behind it (`arms`). */
export function spectacles(k: Kit, x: number, y: number, z: number, size: number, c: number, arms = false, form = 0, lens = 0xbfd4d8): void {
  const o = new Faces();
  pair(o, (u, v, out) => [x + u, y + v, z + out], size, form, c, lens, 1, arms);
  o.put(k);
  if (arms) for (const s of [-1, 1]) k.rod('shop', [x + s * size * 0.47, y + size * 0.07, z], [x + s * size * 0.5, y + size * 0.05, z - size * 0.45], size * 0.028, c, size > 0.4 ? 6 : 4);
}
