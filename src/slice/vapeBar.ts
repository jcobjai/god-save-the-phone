import type { Vector3 } from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { till } from './till';

/**
 * GFX-MAP, step 716: the counter of a vape shop: ribbed and black, a line of light at its foot and under its edge, a cloud
 * with a crown on it in bent tube on its front, a lit case let into the top; the stands in its window; and the steps the
 * telephones stand on in the shops that mend them. (A black box with a glaring white lid; white blocks.)
 */
type Shade = (p: Vector3, n: Vector3) => number;
type P2 = readonly [number, number];
const BLACK = 0x26262e;

/** Bent tube, as a flat ribbon of light: `l` in m about its middle. */
function tubeOf(k: Kit, x: number, y: number, z: number, l: readonly P2[], t: number, c: number): void {
  const o = new Faces();
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1]!, l[i]!];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [px, py] = [(-(b[1] - a[1]) / d) * t, ((b[0] - a[0]) / d) * t];
    const at = (p: P2, s: number): number[] => [x + p[0] + px * s, y + p[1] + py * s, z];
    o.tri(at(a, -1), at(b, -1), at(b, 1), col(c));
    o.tri(at(a, -1), at(b, 1), at(a, 1), col(c));
  }
  o.put(k, 'bulb');
}
const arc = (cx: number, cy: number, r: number, from: number, to: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i) => {
  const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
});
const CLOUD: readonly P2[] = [...arc(-0.2, -0.05, 0.09, 270, 90, 6), ...arc(-0.08, 0.05, 0.12, 170, 50, 6), ...arc(0.09, 0.05, 0.095, 120, 10, 5), ...arc(0.2, -0.055, 0.085, 80, -90, 6), [-0.2, -0.14]];
const CROWN: readonly P2[] = [[-0.085, 0.2], [-0.1, 0.32], [-0.045, 0.26], [0, 0.345], [0.045, 0.26], [0.1, 0.32], [0.085, 0.2], [-0.085, 0.2]];

/** Its middle at (m, z), `L` long. */
export function vapeBar(k: Kit, shade: Shade, m: number, z: number, L: number, c: number, c2: number): void {
  const [a, b, f] = [m - L / 2, m + L / 2, z + 0.25];
  k.box('shop', m, 0, z, L, 0.95, 0.5, 0x1a1a20, 0, shade);
  // The top, dark, and a case let into it from the one end to the till.
  k.box('shop', m, 0.95, z, L + 0.05, 0.035, 0.56, 0x34343e, 0, shade);
  k.box('bulb', m, 0.936, f + 0.012, L - 0.04, 0.012, 0.012, c2);
  k.box('bulb', m, 0.03, f + 0.012, L - 0.04, 0.012, 0.012, c);
  k.fine(() => {
    const o = new Faces();
    // Ribs, each lit from below in the one colour and from above in the other.
    const n = Math.max(6, Math.round(L / 0.09));
    for (let i = 0; i < n; i++) {
      const [x0, x1] = [a + 0.02 + ((L - 0.04) * i) / n, a + 0.02 + ((L - 0.04) * (i + 1)) / n];
      const mid = (x0 + x1) / 2;
      for (const [u, z0, v, z1, t] of [[x0, f + 0.002, mid, f + 0.016, 1.25], [mid, f + 0.016, x1, f + 0.002, 0.6]] as const) {
        const low = col(BLACK, t).lerp(col(c), 0.13);
        const high = col(BLACK, t).lerp(col(c2), 0.11);
        const half = col(BLACK, t);
        for (const [y0, y1, q0, q1] of [[0.05, 0.42, low, half], [0.42, 0.93, half, high]] as const) {
          o.tri([u, y0, z0], [v, y0, z1], [v, y1, z1], q0, q0, q1);
          o.tri([u, y0, z0], [v, y1, z1], [u, y1, z0], q0, q1, q1);
        }
      }
    }
    const [c0, c1] = [a + 0.08, Math.max(a + 0.4, b - 0.75)];
    // What is under the glass: rows of them on velvet, light round the edge.
    o.tri([c0, 0.9865, z + 0.2], [c1, 0.9865, z + 0.2], [c1, 0.9865, z - 0.2], col(0x14141a), col(0x14141a), col(0x2c2c3a));
    o.tri([c0, 0.9865, z + 0.2], [c1, 0.9865, z - 0.2], [c0, 0.9865, z - 0.2], col(0x14141a), col(0x2c2c3a), col(0x2c2c3a));
    const HUES = [c, 0xd8b45a, c2, 0xc8ced4, 0x7a5cff, 0xe0603a];
    for (let x = c0 + 0.07, i = 0; x < c1 - 0.05; x += 0.085, i++) for (const [r, d] of [-0.1, 0.09].entries()) {
      const hue = HUES[(i * 2 + r * 3) % HUES.length]!;
      o.stick([x, 0.987, z + d + 0.055], [x + 0.0005, 0.987, z + d - 0.03], 0.024, col(hue));
      o.stick([x, 0.99, z + d - 0.03], [x + 0.0005, 0.99, z + d - 0.065], 0.012, col(0x1a1a1e, 2));
    }
    o.put(k);
    for (const d of [-0.205, 0.205]) k.box('bulb', (c0 + c1) / 2, 0.985, z + d, c1 - c0, 0.005, 0.007, 0xdfe8ff);
    tubeOf(k, m, 0.46, f + 0.03, CLOUD, 0.0075, c2);
    tubeOf(k, m, 0.44, f + 0.03, CROWN, 0.007, c);
  });
  if (L > 1.7) till(k, shade, b - 0.36, 0.985, z, 6);
}

/** A stand in the window, 0.34 square and 0.918 high, ringed with light. */
export function stand(k: Kit, x: number, z: number, c: number): void {
  const o = new Faces();
  const [w, h] = [0.17, 0.9];
  for (const [ux, uz, t] of [[1, 0, 1], [0, 1, 0.7], [0, -1, 0.55]] as const) {
    // (Front, and the two sides; darker to the foot, tinged by its own light at the top.)
    const at = (u: number, y: number): number[] => (ux ? [x + u * w, y, z + w] : [x + uz * w, y, z - u * uz * w]);
    const [low, high] = [col(BLACK, 0.7 * t), col(BLACK, 1.3 * t).lerp(col(c), 0.06)];
    o.tri(at(-1, 0), at(1, 0), at(1, h), low, low, high);
    o.tri(at(-1, 0), at(1, h), at(-1, h), low, high, high);
  }
  o.tri([x - w, h, z + w], [x + w, h, z + w], [x + w, h, z - w], col(0x34343e));
  o.tri([x - w, h, z + w], [x + w, h, z - w], [x - w, h, z - w], col(0x34343e));
  o.put(k);
  for (const y of [0.06, 0.83]) for (const [px, pz, sx, sz] of [[0, w + 0.003, w * 2 + 0.01, 0.008], [w + 0.003, 0, 0.008, w * 2], [-w - 0.003, 0, 0.008, w * 2]] as const) k.box('bulb', x + px, y, z + pz, sx, 0.012, sz, c);
}

/** Three steps for telephones, 0.86 wide, at 0.5, 0.66 and 0.82 m: a coloured lip to each, light under it, a shadow to its foot. */
export function phoneSteps(k: Kit, shade: Shade, x: number, c: number): void {
  const o = new Faces();
  const w = 0.43;
  [0.5, 0.66, 0.82].forEach((h, s) => {
    const [z, foot] = [-0.3 - s * 0.16, s ? h - 0.16 : 0];
    k.box('shop', x, 0, z, 0.86, h, 0.16, 0xe4e6e8, 0, shade);
    const [low, high] = [col(0xd8dade, s ? 0.62 : 0.5), col(0xf6f7f8, 1)];
    o.tri([x - w, foot, z + 0.0815], [x + w, foot, z + 0.0815], [x + w, h - 0.02, z + 0.0815], low, low, high);
    o.tri([x - w, foot, z + 0.0815], [x + w, h - 0.02, z + 0.0815], [x - w, h - 0.02, z + 0.0815], low, high, high);
    o.quad(x - w, h - 0.022, x + w, h, z + 0.083, col(c));
  });
  o.put(k);
}
