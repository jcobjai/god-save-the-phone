import * as THREE from 'three';
import { GFX } from '../config';
import { Rng } from '../core/rng';
import { doorOf } from '../map/colonnade';
import { ashlar, courses, tablet } from './ashlar';
import { type Opening, type WindowStyle, mul, sash, wall } from './facade';
import { archBand, archShape } from './gothic';
import { hallWall, parcels } from './hallWall';
import type { Kit } from './kit';
import { PITCHES } from './pitches';
import { type ShopSpec, shopfront } from './shops';

/**
 * GFX-MAP, step 204: what the market hall's walls (`landmarks.ts`) have in them: a real shop in each bay behind the columns
 * with a sash over it, a tall round-headed window in each street face of a corner lodge, and open arches under the porticos.
 */

const STONE = 0xe4dac4;
const STONE_DARK = 0xcfc3a8;
const FRAME = 0xf0ece2;
const M = GFX.market;
/** How high the colonnade's floor is (m). */
export const STEP = 0.16;
const SASH: WindowStyle = { dress: 'architrave', panes: [2, 2], frame: FRAME, stone: 'portland', stoneColor: STONE_DARK };

export interface Bay {
  sign: string;
  goods: ShopSpec['goods'];
}

/** A run of bays from x = `a`, each `w` wide, face at z = 0: shops, and a storey of windows to `top`; `deep` m to its back wall. */
export function range(k: Kit, a: number, w: number, bays: readonly Bay[], top: number, deep: number, paint: number, accent: number, r: Rng): void {
  const b = a + w * bays.length;
  const holes: Opening[] = bays.map((_, i) => ({ x: a + (i + 0.5) * w - 0.65, y: 5.4, w: 1.3, h: 2.2 }));
  wall(k, 'portland', a, b, M.shop, top, holes, STONE);
  bays.forEach((s, i) => {
    // Step 730: on the colonnade's floor, not under it.
    k.move(a + i * w, STEP, 0, () => shopfront(k, w, { id: s.sign, paint, accent, sign: s.sign, goods: s.goods, door: doorOf(i), lights: 3, riser: 0.55, depth: M.deep }, r));
    sash(k, holes[i]!, SASH, r);
    // Step 330: a hood on two brackets over each window.
    const o = holes[i]!;
    for (const q of [-1, 1]) k.box('portland', o.x + o.w / 2 + q * (o.w / 2 + 0.1), o.y + o.h + 0.02, 0.09, 0.14, 0.22, 0.18, STONE_DARK, 0.03);
    k.moulding('portland', o.x - 0.3, o.x + o.w + 0.3, o.y + o.h + 0.24, 0, [[0, 0], [0.14, 0.02], [0.24, 0.08], [0.24, 0.14], [0, 0.17]], STONE);
  });
  // Flat piers between the windows, on a course under the sills.
  for (let i = 0; i <= bays.length; i++) k.box('portland', Math.min(b - 0.24, Math.max(a + 0.24, a + i * w)), 5.3, 0.05, 0.48, top - 5.7, 0.1, STONE);
  k.moulding('portland', a, b, 5.1, 0, [[0, 0], [0.08, 0.02], [0.13, 0.08], [0.13, 0.18], [0, 0.2]], STONE_DARK);
  // Its back, and its two ends.
  k.move(a + b, 0, -deep, () => hallWall(k, a, w, bays.length, top, r), Math.PI);
  for (const x of [a + 0.06, b - 0.06]) k.box('portland', x, 0, -deep / 2 - 0.05, 0.12, top, deep - 0.3, STONE_DARK);
}

/** A stone balustrade from `a` to `b`, its foot at `y`, in `n` lengths with a die between each. */
export function balustrade(k: Kit, a: number, b: number, y: number, n: number): void {
  const { tall, every } = M.balustrade;
  const z = -0.18;
  const w = (b - a) / n;
  k.box('portland', (a + b) / 2, y, z, b - a, 0.2, 0.34, STONE_DARK);
  k.box('portland', (a + b) / 2, y + tall - 0.15, z, b - a, 0.15, 0.36, STONE);
  for (let i = 0; i <= n; i++) k.box('portland', Math.min(b - 0.22, Math.max(a + 0.22, a + i * w)), y + 0.02, z, 0.44, tall + 0.03, 0.42, STONE);
  const h = tall - 0.35;
  for (let i = 0; i < n; i++) {
    const c = Math.round((w - 0.5) / every);
    for (let q = 0; q < c; q++) {
      const x = a + i * w + 0.25 + ((q + 0.5) * (w - 0.5)) / c;
      k.twice(true, (lite) => {
        const g = lite ? new THREE.BoxGeometry(0.11, h, 0.11).translate(0, h / 2, 0) : new THREE.LatheGeometry([[0.075, 0], [0.05, 0.08], [0.09, 0.3], [0.04, 0.72], [0.07, 0.94], [0.07, 1]].map(([p, t]) => new THREE.Vector2(p, t! * h)), 6);
        k.add('portland', g.translate(x, y + 0.2, z), STONE);
      });
    }
  }
}

/** A round-headed opening's bars: `n` lights across, a bar at the spring, and a fan over it. */
function bars(k: Kit, w: number, h: number, n: number, z: number): void {
  for (let i = 1; i < n; i++) k.box('paint', -w / 2 + (i * w) / n, 0, z, 0.06, h, 0.06, FRAME);
  const rows = Math.round(h / 0.92);
  for (let i = 0; i <= rows; i++) k.box('paint', 0, (i * h) / rows - 0.03, z, w, i === rows ? 0.12 : 0.045, 0.06, FRAME);
  k.add('paint', new THREE.TorusGeometry(w / 4, 0.025, 6, 16, Math.PI).translate(0, h, z), FRAME);
  for (let i = 1; i < 6; i++) {
    const [c, s] = [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)];
    k.rod('paint', [(c * w) / 4, h + (s * w) / 4, z], [(c * w) / 2, h + (s * w) / 2, z], 0.022, FRAME, 6);
  }
  archBand(k, w - 0.14, h, 'round', 0.07, z - 0.03, 0.08, FRAME, 'paint');
}

const CRATE = [0xb98d54, 0xa67c46, 0xc79e66] as const;

/** One street face of a corner lodge, `w` wide, from `y0` up to `y1`; x from its middle, the face at z = 0. */
export function lodgeFace(k: Kit, w: number, y0: number, y1: number, r: Rng): void {
  const { sill, spring, wide, over, reveal, store } = M.lodge;
  const face = new THREE.Shape([new THREE.Vector2(-w / 2, y0), new THREE.Vector2(w / 2, y0), new THREE.Vector2(w / 2, over), new THREE.Vector2(-w / 2, over)]);
  face.holes.push(new THREE.Path(archShape(wide, spring - sill, 'round').getPoints(12).map((p) => p.add(new THREE.Vector2(0, sill)))));
  // Darker towards the pavement, as the rest of the street is.
  k.add('portland', new THREE.ShapeGeometry(face, 12), STONE, (p) => 0.86 + 0.14 * Math.min(1, (p.y - y0) / 1.2));
  const top: Opening = { x: -0.75, y: over + 0.5, w: 1.5, h: 1.6 };
  wall(k, 'portland', -w / 2, w / 2, over, y1, [top], STONE);
  sash(k, top, SASH, r);
  for (const s of [-1, 1]) k.box('portland', s * (w / 2 - 0.45), y0, 0.05, 0.9, y1 - y0, 0.14, STONE);
  k.moulding('portland', -w / 2, w / 2, over - 0.1, 0, [[0, 0], [0.16, 0.05], [0.2, 0.16], [0, 0.2]], STONE_DARK);
  k.moulding('portland', -w / 2, w / 2, y1 - 0.4, 0, [[0, 0], [0.14, 0.1], [0.28, 0.28], [0.34, 0.4], [0, 0.4]], STONE);
  // Step 731: the ground storey in great stones to where the arch springs, a band across there, a tablet each side of the window over it.
  const [near, far] = [wide / 2 + 0.34, w / 2 - 0.93];
  if (far - near > 0.5) for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-far, -near] : [near, far];
    ashlar(k, courses(a, b, y0 + 0.02, spring - 0.22), 0.055, STONE, mul);
    k.moulding('portland', a, b, spring - 0.2, 0, [[0, 0], [0.09, 0.03], [0.12, 0.14], [0, 0.18]], STONE_DARK);
    if (y1 - over > 2.2) tablet(k, (s * (0.75 + 0.35 + far)) / 2, over + 0.52, far - 1.1, 1.52, STONE, STONE_DARK);
  }
  k.move(0, sill, 0, () => {
    const h = spring - sill;
    archBand(k, wide, h, 'round', 0.3, 0, 0.1, STONE_DARK);
    archBand(k, wide, h, 'round', 0.05, -reveal, reveal, STONE);
    k.box('portland', 0, h + wide / 2 - 0.06, 0.09, 0.4, 0.55, 0.2, STONE);
    k.box('portland', 0, -0.18, 0.06, wide + 0.8, 0.18, 0.3, STONE_DARK);
    k.box('portland', 0, -0.06, -reveal / 2, wide, 0.06, reveal, STONE_DARK);
    k.add('paneGlass', new THREE.ShapeGeometry(archShape(wide, h, 'round'), 10).translate(0, 0, -reveal));
    bars(k, wide, h, 3, -reveal + 0.02);
  });
  // The store behind it: whitewash, a floor, and what came in this morning, still in its boxes.
  const [hw, z0, z1, hi] = [store.wide / 2, -reveal - 0.05, -store.deep, over - 0.1];
  k.poly('shop', [[-hw, sill, z1], [hw, sill, z1], [hw, hi, z1], [-hw, hi, z1]], 0xb9ad94);
  k.poly('shop', [[-hw, sill, z0], [-hw, sill, z1], [-hw, hi, z1], [-hw, hi, z0]], 0x8f8570);
  k.poly('shop', [[hw, sill, z1], [hw, sill, z0], [hw, hi, z0], [hw, hi, z1]], 0x9a8f79);
  k.poly('shop', [[-hw, hi, z1], [hw, hi, z1], [hw, hi, z0], [-hw, hi, z0]], 0xa59a84);
  k.poly('shop', [[-hw, sill, z0], [hw, sill, z0], [hw, sill, z1], [-hw, sill, z1]], 0x6d5a44);
  // Step 528: up to the ceiling, with a ladder to it.
  parcels(k, hw, z1, sill + 0.95, 7, r.int(40));
  for (let i = 0; i < 4; i++) {
    const x = -hw + 0.5 + (i * (store.wide - 1)) / 3;
    for (let j = 0, n = 1 + r.int(2); j < n; j++) {
      const c = CRATE[r.int(3)]!;
      const [cx, y, z] = [x + (r.next() - 0.5) * 0.1, sill + j * 0.42, z1 + 0.68];
      k.box('shop', cx, y, z, 0.7, 0.4, 0.5, c, 0, (p, n) => (n.y > 0.5 ? 0.95 : 0.6 + 0.25 * ((p.y - y) / 0.4)));
      for (const q of [0.13, 0.27]) k.poly('shop', [[cx - 0.35, y + q, z + 0.252], [cx + 0.35, y + q, z + 0.252], [cx + 0.35, y + q + 0.012, z + 0.252], [cx - 0.35, y + q + 0.012, z + 0.252]], 0x3a2c1c);
      for (const s of [-1, 1]) k.box('shop', cx + s * 0.29, y, z + 0.256, 0.07, 0.4, 0.012, c, 0, () => 0.72);
    }
  }
  const lx = (r.next() - 0.5) * 1.6;
  for (const s of [-1, 1]) k.rod('shop', [lx + s * 0.19, sill, z1 + 1.15], [lx + s * 0.19, sill + 4.6, z1 + 0.42], 0.022, 0x7a5a38, 5);
  for (let i = 1; i < 15; i++) k.rod('shop', [lx - 0.19, sill + i * 0.3, z1 + 1.15 - i * 0.0476], [lx + 0.19, sill + i * 0.3, z1 + 1.15 - i * 0.0476], 0.014, 0x8a683f, 4);
  k.rod('shop', [0, hi, -store.deep / 2], [0, hi - 1.1, -store.deep / 2], 0.01, 0x111111, 5);
  k.ball('bulb', 0, hi - 1.2, -store.deep / 2, 0.1, 0xffd9a0);
}

/** The wall under a portico, `w` wide and `h` high, back from z = 0 by `d`, with an arch `ow` wide at each of `at`. */
export function arches(k: Kit, w: number, h: number, d: number, at: readonly number[], ow: number, spring: number): void {
  const face = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, h), new THREE.Vector2(-w / 2, h)]);
  for (const x of at) face.holes.push(new THREE.Path(archShape(ow, spring - 0.01, 'round').getPoints(12).map((p) => p.add(new THREE.Vector2(x, 0.01)))));
  k.add('portland', new THREE.ExtrudeGeometry(face, { depth: d, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -d), STONE);
  for (const x of at)
    k.move(x, 0, 0, () => {
      archBand(k, ow, spring, 'round', 0.26, 0, 0.09, STONE_DARK);
      k.box('portland', 0, spring + ow / 2 - 0.05, 0.08, 0.36, 0.5, 0.18, STONE);
      for (const s of [-1, 1]) k.box('portland', s * (ow / 2 + 0.13), spring - 0.12, 0.06, 0.4, 0.2, 0.16, STONE);
    });
}

const STRIPES = [[0x8a2a2a, 0xefe6d2], [0x2a5a44, 0xefe6d2], [0x2c4468, 0xefe6d2], [0xc48a2a, 0xf4ead4]] as const;

/** A barrow in the avenue, its customers' side facing +z: a table of goods (`PITCHES`, by `kind`) under a striped canvas, and a bulb. */
export function barrow(k: Kit, r: Rng, kind: number): void {
  const { w, d, high, table } = M.barrow;
  const [a, b] = STRIPES[r.int(STRIPES.length)]!;
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) k.box('timber', x, 0, z, 0.07, high - (z > 0 ? 0.35 : 0), 0.07, 0x7a5a38);
  k.box('timber', 0, table - 0.06, 0, w, 0.06, d, 0x8a683f);
  // Its cloth, to near the ground.
  k.box('canvas', 0, 0.12, d / 2 - 0.02, w, table - 0.14, 0.02, a);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const [x0, x1] = [-w / 2 - 0.15 + ((w + 0.3) * i) / n, -w / 2 - 0.15 + ((w + 0.3) * (i + 1)) / n];
    const [y0, y1, z0, z1] = [high, high - 0.42, -d / 2 - 0.1, d / 2 + 0.35];
    k.poly('canvas', [[x0, y1, z1], [x1, y1, z1], [x1, y0, z0], [x0, y0, z0]], i % 2 ? a : b);
    k.poly('canvas', [[x0, y1 - 0.2, z1], [x1, y1 - 0.2, z1], [x1, y1, z1], [x0, y1, z1]], i % 2 ? a : b);
  }
  k.move(0, table, 0, () => PITCHES[kind % PITCHES.length]!(k));
  k.rod('shop', [0, high - 0.2, 0], [0, high - 0.5, 0], 0.008, 0x111111, 4);
  k.ball('bulb', 0, high - 0.56, 0, 0.07, 0xffd9a0, 1, 8);
}
