import * as THREE from 'three';
import { BAKE, GFX } from '../config';
import { Rng } from '../core/rng';
import { COL, PAV, RANGE, STALLS, avenue, baysOf, marketLamps, porticoWide } from '../map/marketPlan';
import { cornice } from './facade';
import { JOINT, flags, flagstones } from './flagstones';
import { hash01 } from '../map/geom2d';
import type { Kit } from './kit';
import { STEP, arches, balustrade, barrow, lodgeFace, range } from './market';
import { tuscanColumn } from './portico';

/**
 * Covent Garden's market hall (STAGE-DIALS). Step 723: a file of its own, since a worker builds it (`frontJob.ts`, asked by
 * `lateHall.ts`): nothing here may need the page, the renderer or a material.
 */

type XZ = readonly [number, number];

const STONE = 0xe4dac4;
const STONE_DARK = 0xcfc3a8;
const GRANITE = 0xb9b4aa;
const LEAD = 0x4b5054;
const IRON = 0x22282a;

/** The face of its clock, by name of material (`clockFace` in `landmarks.ts` paints it). */
export const CLOCK = 'lmk:clock';
/** What the board over its west portico says, and the colours of every board in it. */
export const HALL_BOARD = { name: 'THE MARKET', fascia: 0x1f3a2c, gilt: 0xd8b35a } as const;
const FASCIA = HALL_BOARD.fascia;
const GILT = HALL_BOARD.gilt;

/** A six-sided lantern, its flame at y = 0, on a rod `up` m long. */
function hanging(k: Kit, up: number): void {
  k.rod('iron', [0, 0.24, 0], [0, up, 0], 0.012, IRON, 5);
  k.add('lanternGlass', new THREE.CylinderGeometry(0.15, 0.1, 0.32, 6, 1, true));
  k.ball('lamp', 0, -0.02, 0, 0.055, 0xffd9a0, 1.4, 8);
  k.add('iron', new THREE.ConeGeometry(0.19, 0.14, 6).translate(0, 0.23, 0), IRON);
  k.tube('iron', 0, -0.19, 0, 0.06, 0.11, 0.03, IRON, 6);
}

/** The market's shops: all on one dark green board, signwritten in gilt, as the hall has them. Invented, every one. */
export { STALLS };

// --- Shapes --------------------------------------------------------------------------------------------------------

/** A pitched roof, ridge along x, eaves at y0 on z0 and z1, ridge at y1; `ends` closes the gables in `endMat`. */
export function gabled(k: Kit, mat: string, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, color: number, endMat?: string, endColor = color): void {
  const zm = (z0 + z1) / 2;
  k.poly(mat, [[x0, y0, z0], [x1, y0, z0], [x1, y1, zm], [x0, y1, zm]], color);
  k.poly(mat, [[x1, y0, z1], [x0, y0, z1], [x0, y1, zm], [x1, y1, zm]], color);
  if (endMat) {
    k.poly(endMat, [[x0, y0, z1], [x0, y0, z0], [x0, y1, zm]], endColor, [[z1, y0], [z0, y0], [zm, y1]]);
    k.poly(endMat, [[x1, y0, z0], [x1, y0, z1], [x1, y1, zm]], endColor, [[z0, y0], [z1, y0], [zm, y1]]);
  }
}

/** A pyramid on a w by d box top, centred on x, z. */
function pyramid(k: Kit, mat: string, x: number, z: number, w: number, d: number, y0: number, h: number, color: number): void {
  const [a, b] = [w / 2, d / 2];
  const top: [number, number, number] = [x, y0 + h, z];
  const c: [number, number, number][] = [[x - a, y0, z - b], [x + a, y0, z - b], [x + a, y0, z + b], [x - a, y0, z + b]];
  for (let i = 0; i < 4; i++) k.poly(mat, [c[i]!, c[(i + 1) % 4]!, top], color);
}

/**
 * A pediment: a triangle `w` wide and `h` high, `d` deep, its base centred on x at y (facing +z), its cornices out to z + 0.3
 * and what they frame standing back at z - `GFX.market.back` (step 330: it was flat as a card).
 */
export function pediment(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, color: number): void {
  const tri = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const back = Math.min(GFX.market.back, d * 0.3);
  k.add('portland', new THREE.ExtrudeGeometry(tri, { depth: d - back, bevelEnabled: false }).translate(x, y, z - d), color);
  const s = Math.hypot(w / 2, h);
  const a = Math.atan2(h, w / 2);
  const deep = back + 0.3;
  for (const side of [-1, 1])
    k.move(x + (side * w) / 4, y + h / 2, z, () => {
      k.box('portland', 0, -0.16, 0.3 - deep / 2, s + 0.5, 0.2, deep, STONE);
      k.box('portland', 0, 0.04, 0.36 - deep / 2, s + 0.56, 0.13, deep, STONE);
      const n = Math.round(s / 0.62);
      for (let i = 1; i < n; i++) k.box('portland', (i / n - 0.5) * s, -0.31, 0.12 - deep / 2, 0.2, 0.15, deep - 0.3, STONE_DARK, 0.02);
    }, 0, 0, side * -a);
  k.box('portland', x, y - 0.3, z - d / 2, w, 0.3, d, STONE);
  k.box('portland', x, y - 0.12, z + 0.3 - deep / 2, w + 0.7, 0.16, deep, STONE);
}

/** What there is a great deal of, built as the town's own fronts are: small bevels square, round things with fewer sides. */
function lean(k: Kit, build: () => void): void {
  k.lean = true;
  build();
  k.lean = false;
}

/** Up to the top of its upper storey (m). */
const UPPER = 8.6;

/** A globe under a shade of enamelled iron, on a rod from a roof's ridge at `top`. */
function shaded(k: Kit, x: number, y: number, z: number, top: number): void {
  k.rod('iron', [x, top, z], [x, y + 0.25, z], 0.015, IRON, 4);
  k.ball('lamp', x, y, z, 0.24, 0xffe2a8, 1.2, 12);
  k.add('iron', new THREE.CylinderGeometry(0.1, 0.5, 0.26, 20, 1, true).translate(x, y + 0.24, z), 0x2c4a3c);
  k.tube('iron', x, y + 0.36, z, 0.1, 0.05, 0.12, 0x2c4a3c, 14);
}

/**
 * Fowler's hall, in outline: four stone ranges of shops behind a granite colonnade, square pavilions at the corners with
 * low pyramid roofs, three glass-and-iron roofs over the halls between, and a pedimented portico at either end of the
 * central avenue (the west one faces St Paul's, the east one has the clock).
 * `only`: one part of it: a side with the lodge at its start (0 to 3), or the halls between (4).
 */
export function market(k: Kit, sign: (text: string) => string, L: number, W: number, only?: number): void {
  const aw = avenue(W);
  const lamps = marketLamps(L, W);
  let stall = (only ?? 0) * 5;
  const r = new Rng(GFX.market.seed + (only ?? 0));
  const here = (part: number): boolean => only === undefined || only === part;
  // Each side in its own frame: x along it, z out (0 at the outer edge), so the four are built alike.
  const sides: { a: XZ; b: XZ; end: boolean; clock: boolean }[] = [
    { a: [L / 2, W / 2], b: [L / 2, -W / 2], end: true, clock: true },
    { a: [L / 2, -W / 2], b: [-L / 2, -W / 2], end: false, clock: false },
    { a: [-L / 2, -W / 2], b: [-L / 2, W / 2], end: true, clock: false },
    { a: [-L / 2, W / 2], b: [L / 2, W / 2], end: false, clock: false },
  ];
  sides.forEach((s, part) => {
    if (!here(part)) return;
    const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    const u: XZ = [(s.b[0] - s.a[0]) / len, (s.b[1] - s.a[1]) / len];
    // Frame z is to x's right; here that must point out of the hall.
    const out = new THREE.Matrix4().makeBasis(new THREE.Vector3(u[0], 0, u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-u[1], 0, u[0])).setPosition(s.a[0], 0, s.a[1]);
    k.at(out, () => {
      const mid = len / 2;
      const pw = porticoWide(W);
      const run = len - 2 * PAV;
      // The range: shops below, a storey of windows above, cornice and blocking course. On an end, a run either side of the way in.
      const { runs, half, bays } = baysOf(len, W, s.end);
      const bw = half / bays;
      for (const from of runs)
        k.move(0, 0, -COL, () =>
          lean(k, () => range(k, from, bw, Array.from({ length: bays }, () => {
            const [name, goods] = STALLS[stall++ % STALLS.length]!;
            return { sign: sign(name), goods };
          }), UPPER, RANGE, FASCIA, GILT, r)));
      // On top: a cornice on brackets, a balustrade between dies, and lead behind it.
      lean(k, () => {
        k.move(0, 0, -COL, () => {
          cornice(k, 'portland', PAV, len - PAV, UPPER - 0.4, STONE, 'bracket', 0.8);
          for (const from of runs) balustrade(k, from, from + half, UPPER - 0.05, bays);
        });
      });
      k.box('lead', len / 2, UPPER - 0.05, -COL - RANGE / 2 - 0.2, run, 0.1, RANGE - 0.4, LEAD);
      // The colonnade: granite columns on a granite step, an entablature, a lead-covered roof back to the range.
      // Step 728: laid in stones, long ones along the edge.
      k.box('granite', len / 2, 0, -COL / 2, run, STEP, COL, JOINT);
      flagstones(k, flags(PAV, len - PAV, -COL, 0, { z1: true }, part + 1), STEP + 0.008);
      for (const from of runs)
        for (let i = 0; i <= bays; i++) {
          const x = from + i * bw;
          // (Not into the portico's own.)
          if (s.end && Math.abs(x - mid) <= pw / 2 + 1.2) continue;
          // A beam from each back to the wall.
          k.box('portland', x, 4.24, -COL / 2 - 0.45, 0.42, 0.4, COL - 0.9, STONE_DARK);
          lean(k, () => tuscanColumn(k, x, 0.16, -0.5, 4.04, 0.29, GRANITE, 'granite', 16));
        }
      // On an end, the entablature stops either side of the portico.
      const spans: [number, number][] = s.end ? [[PAV, mid - aw - 1.9], [mid + aw + 1.9, len - PAV]] : [[PAV, len - PAV]];
      for (const [a, b] of spans) {
        k.box('portland', (a + b) / 2, 4.2, -0.5, b - a, 0.27, 0.66, STONE);
        k.box('portland', (a + b) / 2, 4.47, -0.5, b - a, 0.35, 0.74, STONE);
        k.moulding('portland', a, b, 4.76, -0.13, [[0, 0], [0.05, 0.01], [0.09, 0.08], [0.24, 0.1], [0.24, 0.19], [0.3, 0.26], [0, 0.29]], STONE);
        k.box('portland', (a + b) / 2, 4.82, -COL / 2 - 0.08, b - a, 0.18, COL - 0.1, STONE_DARK);
        k.box('lead', (a + b) / 2, 4.62, -COL / 2 - 0.2, b - a, 0.04, COL - 0.6, 0x8a8478);
      }
      if (!s.end) return;
      // The portico on the avenue: taller columns, an entablature, a pediment; the clock at the east end.
      for (const q of [-1, -1 / 3, 1 / 3, 1]) tuscanColumn(k, mid + (q * pw) / 2, 0, -0.7, 7.4, 0.48, GRANITE, 'granite', 24);
      k.box('portland', mid, 7.4, -1.4, pw + 1.24, 0.24, 2.44, STONE);
      k.box('portland', mid, 7.64, -1.4, pw + 1.32, 0.26, 2.52, STONE);
      k.box('portland', mid, 7.9, -1.4, pw + 1.46, 0.09, 2.66, STONE_DARK);
      k.box('portland', mid, 7.99, -1.4, pw + 1.28, 0.61, 2.48, STONE);
      k.moulding('portland', mid - pw / 2 - 0.7, mid + pw / 2 + 0.7, 8.6, -0.1, [[0, 0], [0.2, 0.1], [0.35, 0.35], [0, 0.35]], STONE);
      pediment(k, mid, 9.05, -0.1, pw + 1.6, 2.7, 2.6, STONE);
      // The avenue's mouth, under the portico: an arch between each pair of columns, open to the hall.
      k.move(mid, 0, -2.4, () => arches(k, pw + 1.4, 9, 0.6, [-pw / 3, 0, pw / 3], Math.min(3.2, pw / 3 - 1.4), 4.6));
      if (s.clock) k.add('portland', new THREE.TorusGeometry(1.02, 0.09, 6, 36).translate(mid, 10.1, -GFX.market.back), STONE);
      if (s.clock) k.add(CLOCK, new THREE.CircleGeometry(0.95, 32).translate(mid, 10.1, 0.02 - GFX.market.back));
      else k.sheet(sign(HALL_BOARD.name), mid, 9.6, -0.06 - GFX.market.back, 5.2, 0.6);
    });
  });
  // Corner pavilions: a storey higher, one big arched window a face, a low lead pyramid.
  for (const [sx, sz, part] of [[1, 1, 0], [1, -1, 1], [-1, -1, 2], [-1, 1, 3]] as const) {
    if (!here(part)) continue;
    const x = sx * (L / 2 - PAV / 2);
    const z = sz * (W / 2 - PAV / 2);
    k.box('granite', x, 0, z, PAV + 0.3, 0.6, PAV + 0.3, GRANITE);
    for (const [nx, nz] of [[-sx, 0], [0, -sz]] as const) k.box('portland', x + nx * (PAV / 2 - 0.1), 0.6, z + nz * (PAV / 2 - 0.1), nx ? 0.2 : PAV, 9.6, nx ? PAV : 0.2, STONE);
    k.box('portland', x, 10.2, z, PAV + 0.6, 0.5, PAV + 0.6, STONE_DARK);
    pyramid(k, 'lead', x, z, PAV + 0.2, PAV + 0.2, 10.7, 2.3, LEAD);
    k.tube('lead', x, 12.85, z, 0.16, 0.1, 0.35, LEAD, 10);
    k.ball('brass', x, 13.38, z, 0.22, GILT, 1, 14);
    for (const [nx, nz] of [[sx, 0], [0, sz]] as const) k.move(x + (nx * PAV) / 2, 0, z + (nz * PAV) / 2, () => lean(k, () => lodgeFace(k, PAV, 0.6, 10.2, r)), Math.atan2(nx, nz));
  }
  // A lantern in every other bay of the colonnade, by the side it is on.
  for (const l of lamps.walk) {
    const on = Math.abs(l.x) > L / 2 - COL ? (l.x > 0 ? 0 : 2) : l.z < 0 ? 1 : 3;
    if (here(on)) k.move(l.x, l.y, l.z, () => hanging(k, 4.7 - l.y));
  }
  if (!here(4)) return;
  // The halls between: paved, under three glass roofs on iron ribs, the avenue's the highest.
  const hx = L / 2 - PAV;
  const hz = W / 2 - PAV;
  k.box('paving', 0, 0, 0, hx * 2, 0.06, hz * 2, 0xd9d3c6);
  const halls: [number, number, number, number][] = [[-hz, -aw, UPPER, 12.4], [-aw, aw, 10.4, 14.6], [aw, hz, UPPER, 12.4]];
  for (const [z0, z1, y0, y1] of halls) {
    if (y0 > UPPER) {
      k.add('glass', new THREE.PlaneGeometry(hx * 2, y0 - UPPER).translate(0, (UPPER + y0) / 2, z0));
      k.add('glass', new THREE.PlaneGeometry(hx * 2, y0 - UPPER).translate(0, (UPPER + y0) / 2, z1));
      for (let x = -hx; x <= hx + 1e-6; x += 3) for (const z of [z0, z1]) k.box('iron', x, UPPER, z, 0.12, y0 - UPPER, 0.12, IRON);
    }
    gabled(k, 'glass', -hx, hx, z0, z1, y0, y1, 0xffffff, 'glass');
    const zm = (z0 + z1) / 2;
    for (let x = -hx; x <= hx + 1e-6; x += 2.4)
      for (const z of [z0, z1]) k.rod('iron', [x, y0 + 0.02, z], [x, y1 + 0.02, zm], 0.06, IRON, 6);
    k.box('iron', 0, y1 - 0.05, zm, hx * 2 + 0.2, 0.2, 0.3, IRON);
    for (const z of [z0, z1]) k.box('iron', 0, y0 - 0.15, z, hx * 2, 0.25, 0.25, IRON);
  }
  for (const l of lamps.side) shaded(k, l.x, l.y, l.z, 12.2);
  // Iron columns down the avenue under its roof, and lanterns between them.
  const n = Math.round((hx * 2) / GFX.market.every);
  for (let i = 0; i <= n; i++) {
    const x = -hx + (hx * 2 * i) / n;
    for (const z of [-aw, aw]) {
      k.tube('iron', x, 0, z, 0.2, 0.16, 0.5, 0x2c4a3c, 12);
      k.tube('iron', x, 0.5, z, 0.09, 0.08, UPPER - 0.7, 0x2c4a3c, 10);
      k.tube('iron', x, UPPER - 0.45, z, 0.08, 0.22, 0.3, 0x2c4a3c, 12);
    }
    if (i < n) {
      const at = x + hx / n;
      shaded(k, at, lamps.hall[i]!.y, 0, 14.4);
      // A barrow each side, but at the ends, where one comes in; now and then nobody has taken the pitch.
      if (i && i < n - 1) for (const s of [-1, 1]) if (r.next() < GFX.market.barrow.taken) k.move(at, BAKE.kerbHeight, s * (aw - 1.5), () => {
        lean(k, () => barrow(k, r, i + (s > 0 ? 3 : 0)));
        minded(k, i * 2 + (s > 0 ? 1 : 0));
      }, s > 0 ? Math.PI : 0);
    }
  }
}

/** Step 729: somebody behind a barrow, in an apron, and before every other one somebody who may buy; they go home when the shutters come down. */
function minded(k: Kit, n: number): void {
  const { w, d } = GFX.market.barrow;
  const before = k.people.length;
  k.somebody((hash01(n, 1) - 0.5) * w * 0.5, 0, -d / 2 - 0.36, (hash01(n, 2) - 0.5) * 0.6, [0x2f4f6a, 0x8a3a2f, 0x556a4a, 0x3a3f46][n % 4]!, [0x3f5a4a, 0x1f2a3a, 0x7a3a22][n % 3]!);
  if (n % 2) k.somebody((hash01(n, 3) - 0.5) * w * 0.7, 0, d / 2 + 0.5, Math.PI + (hash01(n, 4) - 0.5) * 0.7, [0xd6c9a8, 0x3a4a62, 0x6a3a5a][n % 3]!);
  for (const p of k.people.slice(before)) {
    Object.assign(p, { day: true, out: true });
    if (!p.apron) Object.assign(p, { trade: 'shop', party: hash01(n, 5) * 0.8 });
  }
}

/** Step 723: one part of the hall as a worker is asked for it: where its middle is and which way it lies (a matrix's sixteen numbers), its size (m). */
export interface HallPart {
  frame: readonly number[];
  L: number;
  W: number;
  part: number;
}
/** How many parts it is built in: the four sides, each with a lodge, and the halls between. */
export const HALL_PARTS = 5;

export function hallPart(k: Kit, h: HallPart): void {
  const was = k.lean;
  k.lean = false;
  k.at(new THREE.Matrix4().fromArray(h.frame), () => market(k, (t) => `sg:${t}`, h.L, h.W, h.part));
  k.lean = was;
}
/** Every material anything in it is of, but its boards'. */
export const HALL_MATERIALS = ['portland', 'paint', 'lead', 'brass', 'lamp', 'granite', 'glass', 'mosaic', 'stickers', 'open', 'shop', 'prints', 'bulb', 'spill', 'paneGlass', 'room', 'drape', 'net', 'iron', 'roomLit', 'strip', 'slats', 'drapeLit', CLOCK, 'lanternGlass', 'bunches', 'slatsLit', 'paving', 'timber', 'canvas', 'chrome', 'bunchesOut', 'gloss', 'card', 'glassware'] as const;
