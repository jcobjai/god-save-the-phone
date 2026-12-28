import * as THREE from 'three';
import { lookOf } from './dining';
import { CLOTH, bookRow } from './bookcase';
import { Faces } from './faces';
import type { Kit } from './kit';
import { packets } from './packets';
import { roaster } from './roaster';
import { coolingPan } from './sacks';
import type { Room } from './taproom';
import { tools } from './trades';

/**
 * GFX-MAP, step 426: what is behind the counter of a coffee shop beside its menu, by its name: books, jars and nothing
 * else, a tiled wall with a crowned cup in lights, a roaster going round, or clocks, no two of which agree.
 */
export const CAFE_WALLS = ['books', 'jars', 'cup', 'roaster', 'clocks', 'portraits'] as const;
let hall: number | undefined;
/** Step 440: Hall & Filter has its hall of filters; the others have one of the rest. */
export const cafeWallOf = (look: number): number => (look === (hall ??= lookOf('sg:HALL & FILTER')) ? 5 : (look >>> 24) % 5);
/** The counter that goes with each: front, its boards, its top. */
export const COUNTERS: readonly (readonly [number, number, number])[] = [
  [0x3a4a3c, 0x4c5f4e, 0xb98a54], [0x5a3c28, 0x6f4c32, 0xd8c8ac], [0xd8dcd6, 0xeef0ea, 0x8a5a34], [0x26282b, 0x34383c, 0xb5683a], [0xc9b48e, 0xdcc9a4, 0x3a2a1e], [0x4a1c22, 0x5e262c, 0xd8c8ac],
];
/** And the paint of the walls. */
export const CAFE_PAINT = [0xc4b08a, 0xd8c4a0, 0xe4cfc4, 0xaeaaa2, 0x9db4b0, 0xc8b496] as const;

/** Builds it at the right of the room; gives back from where to where (along x) the wall is left for the shelves and the menu. */
export function cafeWall(k: Kit, q: Room, kind: number): readonly [number, number] {
  const { w, back, r, box } = tools(k, q);
  const whole = [q.x0 + 0.35, q.x1 - 0.35] as const;
  const name = CAFE_WALLS[kind];
  if (name === 'jars' || w < 3.6 || q.depth < 2.65) return whole;
  const W = name === 'portraits' ? Math.min(3.1, w * 0.46) : Math.min(2.3, w * 0.42);
  const x = q.x1 - 0.3 - W / 2;
  const z = back;
  const [a, b] = [x - W / 2, x + W / 2];
  if (name === 'books') {
    box(x, 1.02, z + 0.02, W, 1.66, 0.03, 0x2f3d31);
    for (const e of [a, x, b]) box(e, 1.02, z + 0.14, 0.04, 1.66, 0.25, 0x3a4a3c);
    for (let row = 0; row < 5; row++) {
      const y = 1.04 + row * 0.33;
      box(x, y - 0.03, z + 0.14, W, 0.03, 0.25, 0x4c5f4e);
      for (const [p, s] of [[a + 0.05, x - 0.05], [x + 0.05, b - 0.05]] as const) {
          k.fine(() => bookRow(k, 'shop', q.look + row * 37 + p * 5, s - p, 0.3, 0.2, [p, y, z + 0.035], q.shade));
          k.afar(() => box((p + s) / 2, y, z + 0.13, s - p, 0.23, 0.16, CLOTH[(row * 5 + Math.round(p * 3) + 40) % CLOTH.length]!));
        }
    }
    box(x, 2.67, z + 0.15, W + 0.08, 0.05, 0.3, 0x4c5f4e);
    k.box('bulb', x, 2.655, z + 0.29, W - 0.1, 0.012, 0.015, 0xffd9a0);
    // The ladder to them.
    const l = a + W * 0.3;
    for (const e of [-0.17, 0.17]) k.rod('shop', [l + e, 0.02, z + 0.56], [l + e, 2.5, z + 0.3], 0.018, 0xb98a54, 5);
    for (let i = 1; i < 8; i++) k.rod('shop', [l - 0.17, i * 0.3, z + 0.56 - i * 0.0315], [l + 0.17, i * 0.3, z + 0.56 - i * 0.0315], 0.013, 0xb98a54, 5);
  } else if (name === 'cup') {
    box(x, 1.02, z + 0.02, W, 1.7, 0.03, 0x1f5a48);
    k.fine(() => {
      for (let y = 1.12, row = 0; y < 2.7; y += 0.1, row++) {
        box(x, y, z + 0.036, W, 0.007, 0.003, 0x7fb09a);
        for (let px = a + (row % 2 ? 0.1 : 0.2); px < b; px += 0.2) box(px, y - 0.1, z + 0.036, 0.007, 0.1, 0.003, 0x5a937c);
      }
    });
    const light = (pts: readonly (readonly [number, number])[], c: number): void => pts.slice(1).forEach((p, i) => k.rod('bulb', [x + pts[i]![0], 1.9 + pts[i]![1], z + 0.08], [x + p[0], 1.9 + p[1], z + 0.08], 0.014, c, 5));
    light([[-0.32, 0.12], [0.3, 0.12], [0.26, -0.14], [0.16, -0.27], [-0.18, -0.27], [-0.28, -0.14], [-0.32, 0.12]], 0xffb0a0);
    light([[0.29, 0.06], [0.42, 0.04], [0.42, -0.1], [0.25, -0.14]], 0xffb0a0);
    light([[-0.42, -0.35], [0.4, -0.35]], 0xffb0a0);
    light([[-0.2, 0.26], [-0.24, 0.5], [-0.1, 0.38], [-0.01, 0.55], [0.08, 0.38], [0.22, 0.5], [0.18, 0.26], [-0.2, 0.26]], 0xffd86a);
    // Things in pots on a shelf under it.
    box(x, 1.18, z + 0.13, W - 0.2, 0.035, 0.2, 0x8a5a34);
    for (let i = 0, n = Math.floor((W - 0.3) / 0.3); i < n; i++) {
      const px = a + 0.25 + (i * (W - 0.5)) / Math.max(1, n - 1);
      k.tube('shop', px, 1.215, z + 0.13, 0.055, 0.04, 0.09, i % 2 ? 0xf2ead6 : 0xb5683a, 10);
      for (let j = 0; j < 5; j++) k.ball('shop', px + Math.cos(j * 1.26 + i) * 0.045, 1.35 + (j % 2) * 0.05, z + 0.13 + Math.sin(j * 1.26 + i) * 0.04, 0.042, j % 2 ? 0x5a8a46 : 0x477a3a, 1, 6);
    }
  } else if (name === 'roaster') {
    // On its iron stand: the drum, its face with the beans going round behind the glass, hopper, chimney, cooling pan.
    const y = 1.5;
    const front = z + 0.62;
    roaster(k, q.shade, x, z);
    k.turning(x, y, () => {
      for (let i = 0; i < 16; i++) {
        const [t, d] = [i * 2.4, 0.06 + (i % 5) * 0.034];
        k.add('turn', new THREE.CircleGeometry(0.026, 6).scale(1, 0.65, 1).rotateZ(t).translate(x + Math.cos(t) * d, y + Math.sin(t) * d, front + 0.003), i % 3 ? 0x7a4626 : 0x9a6236);
      }
      for (let i = 0; i < 3; i++) k.add('turn', new THREE.PlaneGeometry(0.42, 0.018).rotateZ((i * Math.PI) / 3).translate(x, y, front + 0.004), 0x4a4e52);
    });
    // Packets of what it has done on the wall either side (step 712), and before it what is cooling.
    const about = new Faces();
    coolingPan(about, x, 1.001, z + 0.455, 0.28);
    for (const s of [-1, 1]) {
      const px = x + s * (W / 2 - 0.22);
      if (W < 1.35) continue;
      for (const [i, sy] of [1.35, 1.75, 2.15].entries()) {
        box(px, sy - 0.03, z + 0.12, 0.4, 0.03, 0.2, 0x3a2a1e);
        packets(k, q.shade, (q.look >>> 5) + i * 3 + (s > 0 ? 1 : 0), px - 0.19, sy, z + 0.12, 0.115, 0.19, 0.085, 3, 0.128, 'bean');
      }
    }
    k.fine(() => about.put(k));
  } else if (name === 'portraits') {
    // Its forebears: filters, each used once, in gilt, with a plate and a light, on damask; the founder in the middle, crowned.
    const GILT = 0xd6b060;
    box(x, 1.02, z + 0.015, W, 1.74, 0.03, 0x5e1f28);
    for (const y of [1.02, 2.73]) box(x, y, z + 0.03, W + 0.06, 0.04, 0.05, GILT);
    k.fine(() => {
      for (let px = a + 0.12, i = 0; px < b - 0.06; px += 0.2, i++)
        for (let y = 1.16 + (i % 2) * 0.13; y < 2.7; y += 0.26) k.add('shop', new THREE.CircleGeometry(0.035, 4).scale(0.7, 1, 1).translate(px, y, z + 0.032), 0x742c34);
    });
    const portrait = (px: number, y: number, s: number, brown: number, full: number): void => {
      const [fw, fh] = [0.58 * s, 0.7 * s];
      box(px, y - fh / 2, z + 0.05, fw, fh, 0.05, GILT, 0.012);
      box(px, y - fh / 2 + 0.05 * s, z + 0.078, fw - 0.1 * s, fh - 0.1 * s, 0.003, 0x23301f);
      // The paper: a fan, its seam along the bottom; as far up as it was filled, coffee, and a paler ring above that.
      const cut = (t: number): number => (0.07 + 0.125 * t) * s;
      const foot = y - 0.24 * s;
      const band = (t0: number, t1: number, c: number, up: number): void => {
        const [y0, y1] = [foot + t0 * 0.4 * s, foot + t1 * 0.4 * s];
        k.poly('shop', [[px - cut(t0), y0, z + up], [px + cut(t0), y0, z + up], [px + cut(t1), y1, z + up], [px - cut(t1), y1, z + up]], c);
      };
      band(0, 1, 0xf4ecda, 0.084);
      k.add('shop', new THREE.CircleGeometry(cut(1), 12, 0, Math.PI).scale(1, 0.3, 1).translate(px, foot + 0.4 * s, z + 0.084), 0xf4ecda);
      band(0.06, full + 0.1, 0xc09a68, 0.087);
      band(0.06, full, brown, 0.09);
      box(px, y - fh / 2 - 0.055, z + 0.04, 0.2 * s, 0.035, 0.012, 0xe8c878);
      k.rod('shop', [px, y + fh / 2, z + 0.05], [px, y + fh / 2 + 0.05, z + 0.15], 0.008, GILT, 5);
      k.box('bulb', px, y + fh / 2 + 0.035, z + 0.15, 0.24 * s, 0.022, 0.03, 0xffe2a8);
    };
    const BROWN = [0x4a2816, 0x6e4224, 0x3a1e10, 0x84562e, 0x5a3218] as const;
    portrait(x, 1.88, 1.35, BROWN[0], 0.62);
    // Its crown, on the frame.
    const cy = 2.36;
    k.poly('shop', [[x - 0.11, cy, z + 0.09], [x + 0.11, cy, z + 0.09], [x + 0.14, cy + 0.15, z + 0.09], [x - 0.14, cy + 0.15, z + 0.09]], GILT);
    for (const e of [-0.13, 0, 0.13]) k.ball('shop', x + e, cy + 0.19, z + 0.09, 0.03, 0xf0d080, 1, 6);
    for (const [dx, y, i] of [[0.68, 2.25, 1], [0.68, 1.5, 2], [1.2, 2.25, 3], [1.2, 1.5, 4]] as const)
      for (const s of [-1, 1]) if (dx + 0.27 < W / 2) portrait(x + s * dx, y, 0.8, BROWN[(i + (s > 0 ? 1 : 0)) % 5]!, 0.3 + (((i * 3 + s) % 5) + 1) * 0.1);
  } else {
    // Clocks. The hands of the largest go round, at a pace of their own.
    const at = [[0, 1.95, 0.36], [-0.62, 2.28, 0.2], [0.62, 2.3, 0.18], [-0.64, 1.72, 0.17], [0.62, 1.74, 0.21], [-0.2, 1.36, 0.14], [0.26, 1.35, 0.12], [0.98, 2.02, 0.13], [-0.98, 2.0, 0.14]] as const;
    at.forEach(([dx, y, R], i) => {
      if (Math.abs(dx) + R > W / 2) return;
      const px = x + dx;
      const c = [0x22262a, 0xb8923e, 0x7a2430, 0x3a2a1e, 0x2f4a66][i % 5]!;
      k.add('shop', new THREE.CylinderGeometry(R, R, 0.06, k.lean ? 18 : 26).rotateX(Math.PI / 2).translate(px, y, z + 0.035), c, q.shade);
      k.add('shop', new THREE.CircleGeometry(R * 0.86, 24).translate(px, y, z + 0.067), 0xf4efe0);
      k.fine(() => { for (let h = 0; h < 12; h++) { const t = (h * Math.PI) / 6; k.add('shop', new THREE.PlaneGeometry(h % 3 ? 0.006 : 0.014, R * 0.13).rotateZ(-t).translate(px + Math.sin(t) * R * 0.74, y + Math.cos(t) * R * 0.74, z + 0.069), 0x22262a); } });
      const hand = (t: number, len: number, thick: number, mat = 'shop'): void => k.add(mat, new THREE.PlaneGeometry(thick, len).translate(0, len * 0.42, 0).rotateZ(-t).translate(px, y, z + 0.072), 0x17181a);
      const t = r.next() * 12;
      hand((t * Math.PI) / 6, R * 0.5, 0.022 * (R / 0.2));
      if (i) hand(t * Math.PI * 2, R * 0.74, 0.013 * (R / 0.2));
      else k.turning(px, y, () => hand(t * Math.PI * 2, R * 0.74, 0.02, 'turn'));
      k.add('shop', new THREE.CircleGeometry(R * 0.07, 8).translate(px, y, z + 0.075), 0xb8923e);
    });
  }
  return [whole[0], a - 0.15];
}
