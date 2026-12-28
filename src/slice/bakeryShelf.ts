import * as THREE from 'three';
import { Faces } from './faces';
import type { Kit } from './kit';
import { boxOf, packets } from './packets';
import { croissant, roll } from './pastries';

/**
 * GFX-MAP, step 560: what is on the shelves behind a baker's counter (331 bakeries on the two maps). A pastry shop and a
 * cake shop had four rows of one plain box, and nothing baked. Now, 0.62 m at a time: the shop's own boxes, croissants in
 * a basket, macarons in jars, loaves standing in a crate, a cake under glass on a stand. Step 587: and in the bread shop
 * round loaves propped on their edges with a cross cut in them, tin loaves shoulder to shoulder, long ones in a heap, rolls in a basket.
 */
export const BAKES = ['boxes', 'croissants', 'jars', 'loaves', 'cake', 'cobs', 'tins', 'bloomers', 'rolls'] as const;
export type Bake = (typeof BAKES)[number];
/** Which follow which along a shelf, in the shops that have them; the shelf above begins two further on. */
export const SHELVED = { pastry: ['croissants', 'jars', 'boxes', 'loaves', 'cake'], cake: ['cake', 'boxes', 'croissants', 'jars'], bread: ['tins', 'cobs', 'loaves', 'bloomers', 'rolls'] } as const satisfies Record<string, readonly Bake[]>;
/** How long one is (m). */
export const BAKE = 0.62;

type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.68 + 0.26 * n.y + 0.2 * Math.max(0, n.z);
const [CRUST, WICKER, GLASS, CHINA] = [[0xb5742f, 0xc98a42, 0xa8682c], 0x9a7440, 0xdfeae8, 0xf2f2ee] as const;
const MACARON = [0xe98aa8, 0xa8d0b8, 0xf0dca0, 0xb79ad0, 0xc98a5a] as const;
const ICED = [0xf6e3c6, 0x5a3018, 0xe98aa8, 0xf2efe6, 0xa8d0b8] as const;

/** One of them, its middle at x, standing on y, the shelf's middle at z; `n` picks among its kind. */
export function shelfOfBakes(k: Kit, shade: Shade, what: Bake, x: number, y: number, z: number, n: number): void {
  const round = (px: number, py: number, pz: number, r0: number, r1: number, h: number, c: number, sides = 7, open = false): void => k.add('shop', new THREE.CylinderGeometry(r0, r1, h, sides, 1, open).translate(px, py + h / 2, pz), c, lit);
  const block = (w: number, h: number, c: number, dx = 0): void => k.afar(() => k.box('shop', x + dx, y, z, w, h, 0.18, c, 0, shade));
  if (what === 'boxes') {
    k.fine(() => {
      packets(k, shade, n, x - 0.3, y, z, 0.17, 0.234, 0.17, 2, 0.18, 'cakebox');
      packets(k, shade, n + 1, x + 0.1, y, z - 0.01, 0.17, 0.234, 0.17, 1, 0.18, 'cakebox');
    });
    block(0.35, 0.234, boxOf('cakebox', n), -0.12);
    block(0.17, 0.234, boxOf('cakebox', n + 1), 0.185);
  } else if (what === 'croissants') {
    k.fine(() => {
      k.box('shop', x, y, z, 0.54, 0.05, 0.24, WICKER, 0, lit);
      k.poly('shop', [[x - 0.27, y + 0.032, z + 0.122], [x + 0.27, y + 0.032, z + 0.122], [x + 0.27, y + 0.058, z + 0.122], [x - 0.27, y + 0.058, z + 0.122]], 0xb88f54);
      // (Step 706: folded, and no two lying alike; three-sided rings, before.)
      const o = new Faces();
      for (let i = 0; i < 5; i++) croissant(o, x + (i < 3 ? (i - 1) * 0.165 : (i - 3.5) * 0.17), y + (i < 3 ? 0.042 : 0.088), z + (i < 3 ? 0.03 : -0.01), 0.168, (((n + i * 5) % 7) - 3) * 0.16, CRUST[(i + n) % 3]!);
      o.put(k);
    });
    block(0.54, 0.05, WICKER);
    k.afar(() => k.box('shop', x, y + 0.05, z, 0.46, 0.08, 0.16, CRUST[1], 0, shade));
  } else if (what === 'jars') {
    for (const e of [-1, 0, 1]) {
      const [jx, tall] = [x + e * 0.19, e ? 0.2 : 0.25];
      const colour = (i: number): number => MACARON[(n + e + 1 + i) % MACARON.length]!;
      k.fine(() => {
        const rows = 2;
        for (let i = 0; i < rows; i++) round(jx, y + 0.008 + (i * tall) / rows, z, 0.071, 0.071, tall / rows - 0.012, colour(i), 5, true);
        round(jx, y + tall, z, 0.02, 0.078, 0.034, GLASS, 5, true);
        // Light down one side of the glass.
        k.poly('shop', [[jx - 0.03, y + 0.02, z + 0.073], [jx - 0.02, y + 0.02, z + 0.073], [jx - 0.02, y + tall - 0.02, z + 0.073], [jx - 0.03, y + tall - 0.02, z + 0.073]], 0xffffff);
      });
      block(0.14, tall, colour(0), e * 0.19);
    }
  } else if (what === 'loaves') {
    k.fine(() => {
      k.box('shop', x, y, z, 0.5, 0.12, 0.2, 0x8a6238, 0, lit);
      k.poly('shop', [[x - 0.25, y + 0.055, z + 0.102], [x + 0.25, y + 0.055, z + 0.102], [x + 0.25, y + 0.065, z + 0.102], [x - 0.25, y + 0.065, z + 0.102]], 0x5c3f22);
      for (let i = 0; i < 6; i++) {
        const lean = (((n + i * 3) % 5) - 2) * 0.05;
        const g = new THREE.CylinderGeometry(0.017, 0.034, 0.24, 5).rotateZ(lean).translate(x + (i - 2.5) * 0.078, y + 0.19, z + (i % 2 ? -0.035 : 0.04));
        k.add('shop', g, CRUST[(i * 2 + n) % 3]!, lit);
        for (const h of [0.02, 0.07]) {
          const [cx, cy, cz] = [x + (i - 2.5) * 0.078 - Math.sin(lean) * h, y + 0.19 + h, z + (i % 2 ? -0.035 : 0.04) + 0.031];
          k.poly('shop', [[cx - 0.014, cy, cz], [cx + 0.014, cy + 0.006, cz], [cx + 0.014, cy + 0.014, cz], [cx - 0.014, cy + 0.008, cz]], 0xf0dcb4);
        }
      }
    });
    block(0.5, 0.12, 0x8a6238);
    k.afar(() => k.box('shop', x, y + 0.12, z, 0.44, 0.18, 0.1, CRUST[1], 0, shade));
  } else if (what === 'cobs') {
    for (const e of [-1, 0, 1]) {
      const c = CRUST[(n + e + 1) % 3]!;
      k.fine(() => k.move(x + e * 0.2, y + 0.098, z - 0.01, () => {
        k.add('shop', new THREE.SphereGeometry(1, 8, 4).rotateX(Math.PI / 2).scale(0.1, 0.1, 0.062), c, (p, q) => lit(p, q) * (0.86 + 0.3 * Math.max(0, q.z)));
        // The cut, floury, opened in the oven.
        for (const t of n % 2 ? [0.78, -0.78] : [0, 1.57]) {
          const [cx, cy] = [Math.cos(t), Math.sin(t)];
          k.poly('shop', [[-cx * 0.062 + cy * 0.008, -cy * 0.062 - cx * 0.008, 0.052], [cx * 0.062 + cy * 0.008, cy * 0.062 - cx * 0.008, 0.052], [cx * 0.062 - cy * 0.008, cy * 0.062 + cx * 0.008, 0.052], [-cx * 0.062 - cy * 0.008, -cy * 0.062 + cx * 0.008, 0.052]], 0xf0dcb4);
        }
      }, 0, -0.22));
      block(0.17, 0.18, c, e * 0.2);
    }
  } else if (what === 'tins') {
    k.fine(() => {
      for (let i = 0; i < 4; i++) {
        const [px, c] = [x + (i - 1.5) * 0.148, CRUST[(i * i + n) % 3]!];
        k.box('shop', px, y, z, 0.118, 0.105, 0.23, c, 0, lit);
        // The top has risen over the tin.
        k.add('shop', new THREE.CylinderGeometry(0.07, 0.07, 0.24, 6, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.95, 1).translate(px, y + 0.103, z), c, (p, q) => lit(p, q) * 0.84);
        k.poly('shop', [[px - 0.007, y + 0.1715, z + 0.09], [px + 0.007, y + 0.1715, z + 0.09], [px + 0.01, y + 0.1715, z - 0.09], [px - 0.01, y + 0.1715, z - 0.09]], 0xf0dcb4);
      }
    });
    block(0.56, 0.16, CRUST[n % 3]!);
  } else if (what === 'bloomers') {
    k.fine(() => {
      for (const [dx, dy, i] of [[-0.145, 0, 0], [0.145, 0, 1], [0.01, 0.092, 2]] as const) {
        k.add('shop', new THREE.SphereGeometry(1, 7, 4).scale(0.142, 0.056, 0.078).translate(x + dx, y + dy + 0.057, z), CRUST[(i + n) % 3]!, lit);
        for (const e of [-1, 0, 1]) {
          const [cx, cy] = [x + dx + e * 0.06, y + dy + 0.082 - Math.abs(e) * 0.007];
          k.poly('shop', [[cx - 0.018, cy - 0.016, z + 0.069], [cx - 0.004, cy - 0.016, z + 0.069], [cx + 0.02, cy + 0.02, z + 0.034], [cx + 0.006, cy + 0.02, z + 0.034]], 0xf0dcb4);
        }
      }
    });
    block(0.54, 0.1, CRUST[n % 3]!);
    k.afar(() => k.box('shop', x, y + 0.1, z, 0.27, 0.09, 0.14, CRUST[(n + 2) % 3]!, 0, shade));
  } else if (what === 'rolls') {
    k.fine(() => {
      k.box('shop', x, y, z, 0.54, 0.05, 0.24, WICKER, 0, lit);
      k.poly('shop', [[x - 0.27, y + 0.032, z + 0.122], [x + 0.27, y + 0.032, z + 0.122], [x + 0.27, y + 0.058, z + 0.122], [x - 0.27, y + 0.058, z + 0.122]], 0xb88f54);
      const o = new Faces();
      for (let i = 0; i < 7; i++) {
        const top = i > 3;
        roll(o, x + (top ? (i - 5) * 0.13 : (i - 1.5) * 0.128), y + (top ? 0.094 : 0.045), z + (top ? 0.01 : 0.045), 0.066, 0.068, CRUST[(i * 2 + n) % 3]!, n + i);
      }
      o.put(k);
    });
    block(0.54, 0.05, WICKER);
    k.afar(() => k.box('shop', x, y + 0.05, z, 0.46, 0.09, 0.16, CRUST[1], 0, shade));
  } else {
    const c = ICED[n % ICED.length]!;
    k.fine(() => {
      round(x, y, z, 0.03, 0.07, 0.07, CHINA, 5, true);
      round(x, y + 0.07, z, 0.142, 0.142, 0.01, CHINA, 8, true);
      k.poly('shop', Array.from({ length: 8 }, (_, i) => [x + Math.sin(i * 0.785) * 0.142, y + 0.08, z + Math.cos(i * 0.785) * 0.142] as const), CHINA);
      round(x, y + 0.08, z, 0.108, 0.108, 0.1, c, 8, true);
      round(x, y + 0.18, z, 0.09, 0.112, 0.018, c === 0xf2efe6 ? 0xe98aa8 : 0xfff6ea, 8, true);
      k.poly('shop', Array.from({ length: 8 }, (_, i) => [x + Math.sin(i * 0.785) * 0.09, y + 0.198, z + Math.cos(i * 0.785) * 0.09] as const), c === 0xf2efe6 ? 0xe98aa8 : 0xfff6ea);
      for (let i = 0; i < 5; i++) k.add('shop', new THREE.TetrahedronGeometry(0.022).translate(x + Math.cos(i * 1.257) * 0.078, y + 0.208, z + Math.sin(i * 1.257) * 0.078), i % 2 ? 0xc9222f : 0xfff6ea, lit);
      // A small one beside it, or two.
      for (const e of n % 3 ? [n % 2 ? 1 : -1] : [-1, 1]) {
        round(x + e * 0.225, y, z, 0.052, 0.042, 0.06, 0xf6f0e4, 5, true);
        round(x + e * 0.225, y + 0.06, z, 0.018, 0.054, 0.045, ICED[(n + 2 + e) % ICED.length]!, 5, true);
      }
    });
    block(0.22, 0.2, c);
  }
}
