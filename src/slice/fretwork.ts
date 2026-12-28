import { shopType } from '../map/shops';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 698: the lights over a Chinese shop's window. They were two bars, as a draper's. They are lattice: one of
 * three old joiners' patterns by the shop's name, in the colour its trim is painted, and black against the light by night.
 */
type P2 = readonly [number, number];
type Bar = readonly [P2, P2];
const line = (...p: P2[]): Bar[] => p.slice(1).map((b, i) => [p[i]!, b]);

/** Each on a field from -1 to 1 either way. */
export const FRETS: readonly (readonly Bar[])[] = [
  // A frame within the frame, tied to it at the thirds, and one in its middle.
  [...line([-0.62, -0.56], [0.62, -0.56], [0.62, 0.56], [-0.62, 0.56], [-0.62, -0.56]), ...line([-0.24, -0.56], [-0.24, 0.56]), ...line([0.24, 0.56], [0.24, -0.56]), ...line([-1, 0], [-0.62, 0]), ...line([0.62, 0], [1, 0]), ...line([-0.43, 1], [-0.43, 0.56]), ...line([0.43, 1], [0.43, 0.56]), ...line([-0.43, -1], [-0.43, -0.56]), ...line([0.43, -1], [0.43, -0.56]), ...line([-0.24, 0], [0.24, 0])],
  // Two lozenges, a small one inside each.
  [...line([-1, 0], [-0.5, 1], [0, 0], [-0.5, -1], [-1, 0]), ...line([1, 0], [0.5, 1], [0, 0], [0.5, -1], [1, 0]), ...line([-0.72, 0], [-0.5, 0.44], [-0.28, 0], [-0.5, -0.44], [-0.72, 0]), ...line([0.72, 0], [0.5, 0.44], [0.28, 0], [0.5, -0.44], [0.72, 0])],
  // Ice that has cracked.
  [...line([-1, 0.36], [-0.52, 0.12], [-0.2, 1]), ...line([-0.52, 0.12], [-0.64, -1]), ...line([-0.36, 0.56], [0.22, 0.34], [0.5, 1]), ...line([0.22, 0.34], [0.12, -0.3], [-0.58, -0.44]), ...line([0.12, -0.3], [0.3, -1]), ...line([0.17, 0.02], [0.66, -0.12], [1, 0.42]), ...line([0.66, -0.12], [0.74, -1]), ...line([0.58, 0.9], [1, 0.72])],
];
const NAMES = new Set([...shopType('chinese').names, ...shopType('moon').names]);

/** Which of them goes over the windows of a shop whose fascia is `sign`, if any. */
export function fretOf(sign: string, look: number): number | null {
  return NAMES.has(sign.replace(/^sg:/, '')) ? look % FRETS.length : null;
}

/** Over one light `w` wide from x, between y0 and y1, before its glass at z. */
export function fretwork(k: Kit, which: number, x: number, w: number, y0: number, y1: number, z: number, hex: number): void {
  // (A broad light has it twice, side by side; on one taller than it is wide it is turned.)
  const n = Math.max(1, Math.round(w / 1.15));
  const [cy, a, b, t] = [(y0 + y1) / 2, (w - 0.04) / n / 2, (y1 - y0) / 2, 0.012];
  const upright = a < b * 0.85;
  k.fine(() => {
    const o = new Faces();
    const [lit, dim] = [col(hex, 1.15), col(hex, 0.85)];
    for (let i = 0; i < n; i++) for (const bar of FRETS[which]!) {
      const cx = x + 0.02 + a * (2 * i + 1);
      const [p, q] = upright ? bar.map(([u, v]): P2 => [v, u]) as [P2, P2] : bar;
      const [px, py, qx, qy] = [cx + p[0] * a, cy + p[1] * b, cx + q[0] * a, cy + q[1] * b];
      const long = Math.hypot(qx - px, qy - py);
      const [ux, uy] = [((qx - px) / long) * t, ((qy - py) / long) * t];
      // (Its ends run on by half its width, so that corners close.)
      const e = [[px - ux - uy, py - uy + ux], [px - ux + uy, py - uy - ux], [qx + ux + uy, qy + uy - ux], [qx + ux - uy, qy + uy + ux]].map(([u, v]) => [u!, Math.max(y0, Math.min(y1, v!)), z]);
      const c = Math.abs(ux) > Math.abs(uy) ? lit : dim;
      o.tri(e[0]!, e[1]!, e[2]!, c);
      o.tri(e[0]!, e[2]!, e[3]!, c);
    }
    o.put(k, 'paint');
  });
  k.afar(() => { for (let q = 1; q < 3; q++) k.box('paint', x + w * (q / 3), y0, z - 0.03, 0.025, y1 - y0, 0.05, hex); });
}
