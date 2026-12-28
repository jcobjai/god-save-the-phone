import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { panel } from './vitrine';

/**
 * GFX-MAP, step 658: a beauty shop was lit mirrors on a bare wall, over a board on sticks, behind a row of black boxes. Each
 * mirror has its own arch now, with a lamp to either side and a glass shelf over it, and a dressing table with drawers.
 */
const [GILT, IVORY, ROSE] = [0xd6b060, 0xf6eee4, 0xc87a8a];
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;

/** The arch round one mirror, `w` wide, its middle at x, on the wall at `back`; `tone` is what the wall within it is papered with. */
export function arch(k: Kit, x: number, back: number, w: number, tone: number): void {
  k.fine(() => {
    const o = new Faces();
    const [r, y0, y1] = [w / 2 - 0.05, 0.9, 1.72];
    const n = 14;
    // Up one side, round, and down the other: (out from the middle, up).
    const line: [number, number][] = [[-1, y0], ...Array.from({ length: n + 1 }, (_, i): [number, number] => [-Math.cos((i / n) * Math.PI), y1 + Math.sin((i / n) * Math.PI) * r]), [1, y0]];
    const at = (p: [number, number], g: number, z: number): number[] => {
      const up = p[1] > y1 ? p[1] + ((p[1] - y1) / r) * g : p[1];
      return [x + p[0] * (r + g), up, back + z];
    };
    for (let i = 0; i + 1 < line.length; i++) {
      const [p, q] = [line[i]!, line[i + 1]!];
      const [a, b] = [col(tone, 0.72 + 0.12 * (p[1] - y0)), col(tone, 0.72 + 0.12 * (q[1] - y0))];
      o.tri([x, y0, back + 0.012], at(q, 0, 0.012), at(p, 0, 0.012), col(tone, 0.8), b, a);
      // The moulding: ivory, with a gilt line within.
      for (const [g0, g1, z, c, by] of [[0, 0.045, 0.03, IVORY, 0.94], [-0.022, 0, 0.032, GILT, 1]] as const) {
        o.tri(at(p, g0, z), at(q, g0, z), at(q, g1, z), col(c, by));
        o.tri(at(p, g0, z), at(q, g1, z), at(p, g1, z), col(c, by));
      }
    }
    o.put(k);
  });
}

/** What is over and beside one mirror: a glass shelf on gilt brackets, `put` standing what is sold on it; a lamp on the pier at x - w / 2. */
export function overMirror(k: Kit, x: number, back: number, w: number, put: (x: number, y: number, z: number, i: number) => void): void {
  const y = 2.2;
  k.box('shop', x, y, back + 0.13, w * 0.62, 0.016, 0.2, 0xcfe4e0);
  for (const s of [-1, 1]) k.box('shop', x + s * w * 0.25, y - 0.07, back + 0.1, 0.014, 0.07, 0.14, GILT);
  for (let i = -1; i <= 1; i++) put(x + i * w * 0.2, y + 0.016, back + 0.13, i + 1);
  k.fine(() => {
    k.box('shop', x - w / 2, 1.58, back + 0.03, 0.05, 0.2, 0.03, GILT);
    k.rod('shop', [x - w / 2, 1.66, back + 0.04], [x - w / 2, 1.7, back + 0.12], 0.009, GILT, 4);
  });
  k.ball('bulb', x - w / 2, 1.77, back + 0.12, 0.062, 0xfff0dc, 1, 8);
}

/** Under the board, from x - w / 2 to x + w / 2: two pedestals of drawers with room for knees between. */
export function vanity(k: Kit, shade: Shade, x: number, back: number, w: number, look: number): void {
  const pw = Math.min(0.3, w * 0.28);
  for (const s of [-1, 1]) {
    const px = x + (s * (w - pw)) / 2;
    k.box('shop', px, 0.06, back + 0.27, pw, 0.76, 0.4, IVORY, 0, shade);
    k.fine(() => {
      const o = new Faces();
      const z = back + 0.472;
      const n = 2 + (look % 2);
      for (let i = 0; i < n; i++) {
        const [a, b] = [0.1 + (i * 0.7) / n, 0.1 + ((i + 1) * 0.7) / n - 0.025];
        panel(o, px - pw / 2 + 0.025, a, px + pw / 2 - 0.025, b, z, IVORY, 0.94);
        o.quad(px - 0.03, (a + b) / 2 - 0.008, px + 0.03, (a + b) / 2 + 0.008, z + 0.018, col(GILT));
      }
      o.put(k);
    });
  }
  k.box('shop', x, 0.76, back + 0.42, w - pw * 2, 0.06, 0.03, IVORY, 0, shade);
}

/** A stool: a gilt foot like a trumpet, a padded seat with a gilt band. */
export function powderStool(k: Kit, x: number, z: number): void {
  const o = new Faces();
  o.turned(x, z, [[0.2, 0.02, col(GILT, 0.6)], [0.19, 0.035, col(GILT)], [0.07, 0.06, col(GILT, 0.85)], [0.024, 0.14, col(GILT, 0.7)], [0.024, 0.46, col(GILT, 0.95)], [0.17, 0.5, col(GILT, 0.6)]], 12);
  o.turned(x, z, [[0.19, 0.5, col(GILT, 0.8)], [0.2, 0.53, col(GILT, 1.05)], [0.21, 0.535, col(ROSE, 0.7)], [0.225, 0.575, col(ROSE, 0.95)], [0.2, 0.62, col(ROSE, 1.12)], [0.03, 0.63, col(ROSE, 0.95)], [0, 0.622, col(ROSE, 0.6)]], 14);
  o.put(k);
}

/** A step in the window, its front to the street at z + d / 2: lacquer of `tone`, a gilt edge, a panel. */
export function lacquerStep(k: Kit, shade: Shade, x: number, z: number, w: number, h: number, d: number, tone: number): void {
  k.box('shop', x, 0, z, w, h - 0.03, d, tone, 0, (p, n) => shade(p, n) * (0.7 + 0.3 * (p.y / h)));
  k.box('shop', x, h - 0.03, z, w + 0.012, 0.03, d + 0.012, IVORY, 0, shade);
  k.fine(() => {
    const o = new Faces();
    panel(o, x - w / 2 + 0.05, 0.07, x + w / 2 - 0.05, h - 0.09, z + d / 2, tone, 1.02, 0.03);
    o.quad(x - w / 2, h - 0.044, x + w / 2, h - 0.03, z + d / 2 + 0.008, col(GILT));
    o.put(k);
  });
}
