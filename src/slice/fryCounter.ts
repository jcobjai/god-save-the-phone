import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import { chips } from './friedChicken';
import type { Kit } from './kit';
import { till } from './till';

/** GFX-MAP, step 628: the wall behind a fryer's counter, the counter's front, and what stands on it. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const OUT = new THREE.Vector3(0, 0, 1);
const [WHITE, CREAM] = [0xf4f2ea, 0xf2e6c8];

/** Glazed tiles laid as bricks from x0 to x1, y0 to y1, on the wall at z; a course of `color` near the top, and one of it here and there. */
export function wallTiles(k: Kit, shade: Shade, x0: number, x1: number, y0: number, y1: number, z: number, color: number): void {
  k.box('shop', (x0 + x1) / 2, y0, z, x1 - x0, y1 - y0, 0.012, 0xb9b4a6, 0, shade);
  k.fine(() => {
    const rows = Math.max(1, Math.round((y1 - y0) / 0.125));
    const high = (y1 - y0) / rows;
    const many = Math.max(1, Math.round((x1 - x0) / 0.25));
    const wide = (x1 - x0) / many;
    const o = new Faces();
    for (let r = 0; r < rows; r++) for (let i = 0; i <= many; i++) {
      const off = r % 2 ? 0 : 0.5;
      const [a, b] = [Math.max(x0, x0 + (i - off) * wide) + 0.004, Math.min(x1, x0 + (i + 1 - off) * wide) - 0.004];
      if (b - a < 0.02) continue;
      const [ya, yb] = [y0 + r * high + 0.004, y0 + (r + 1) * high - 0.004];
      const by = shade(new THREE.Vector3((a + b) / 2, ya, z), OUT);
      const hex = r === rows - 2 || hash01(r * 131 + i, 628) < 0.05 ? color : WHITE;
      const tone = 0.9 + 0.14 * hash01(r * 57 + i, 629);
      // (Glazed: brighter towards its upper edge.)
      const [dark, bright] = [col(hex, by * tone * 0.9), col(hex, by * tone * 1.08)];
      o.tri([a, ya, z + 0.008], [b, ya, z + 0.008], [b, yb, z + 0.008], dark, dark, bright);
      o.tri([a, ya, z + 0.008], [b, yb, z + 0.008], [a, yb, z + 0.008], dark, bright, bright);
    }
    o.put(k);
  });
}

/** The counter's face striped as its paper boxes are, over a steel foot. */
export function counterFront(k: Kit, shade: Shade, x0: number, x1: number, y0: number, y1: number, z: number, color: number): void {
  k.fine(() => {
    const o = new Faces();
    const by = shade(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, z), OUT);
    const n = Math.max(3, Math.round((x1 - x0) / 0.36));
    const each = (x1 - x0) / n;
    const foot = y0 + 0.1;
    for (let i = 0; i < n; i++) o.quad(x0 + (i + 0.25) * each, foot, x0 + (i + 0.75) * each, y1 - 0.1, z, col(CREAM, by * 0.94));
    o.quad(x0, y0, x1, foot, z + 0.001, col(0x9a9ea0, by));
    o.quad(x0, y1 - 0.1, x1, y1, z + 0.001, col(color, by * 0.72));
    o.put(k);
  });
}

/** About x: a till with its back to the room, cups one in another with a tower of lids, and an order on a tray. */
export function cupsAndTill(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  const by = shade(new THREE.Vector3(x, y, z), OUT);
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.fine(() => {
    const o = new Faces();
    /** One cup: striped, a rim, and a lid with its straw. */
    const cup = (u: number, v: number, lid: boolean, foot = 0): void => {
      const [cx, cz, f] = [x + u, z + v, y + foot];
      const red = 0xc8281e;
      o.turned(cx, cz, [[0.027, f, c(red, 0.6)], [0.031, f + 0.045, c(red, 0.95)], [0.0311, f + 0.0451, c(WHITE, 0.95)], [0.0335, f + 0.075, c(WHITE, 1)], [0.0336, f + 0.0751, c(red, 0.95)], [0.037, f + 0.115, c(red, 1.05)], ...(lid ? [[0.041, f + 0.116, c(WHITE, 1.1)] as const, [0.04, f + 0.125, c(WHITE, 0.95)] as const, [0, f + 0.13, c(WHITE, 1.05)] as const] : [])], 8);
      if (lid) o.turned(cx + 0.008, cz, [[0.0035, f + 0.12, c(0x2f7ab8)], [0.0035, f + 0.18, c(0x2f7ab8, 1.2)], [0, f + 0.181, c(WHITE)]], 4);
    };
    // Three stacks: only the rims of those within show.
    for (const [i, u] of [0.04, 0.13].entries()) {
      cup(u, -0.12, false);
      for (let j = 1; j < 5 + ((n + i) % 3); j++) o.turned(x + u, z - 0.12, [[0.0345, y + 0.09 + j * 0.02, c(0xc8281e, 0.8)], [0.037, y + 0.115 + j * 0.02, c(j % 2 ? WHITE : 0xc8281e, 1.05)]], 8);
    }
    for (let j = 0; j < 5; j++) o.turned(x + 0.225, z - 0.12, [[0.042, y + j * 0.012, c(WHITE, 0.75)], [0.041, y + 0.009 + j * 0.012, c(WHITE, 1.05)], ...(j === 4 ? [[0, y + 0.062, c(WHITE)] as const] : [])], 8);
    cup(0.17, 0.09, true, 0.012);
    o.put(k);
    k.box('shop', x + 0.09, y, z + 0.1, 0.36, 0.012, 0.22, 0x6a4a2a, 0, shade);
  });
  till(k, shade, x - 0.25, y, z - 0.02, n);
  chips(k, shade, x + 0.03, y + 0.012, z + 0.1, n);
}
