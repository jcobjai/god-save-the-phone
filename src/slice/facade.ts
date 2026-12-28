import * as THREE from 'three';
import { GFX, WINDOWS } from '../config';
import type { Rng } from '../core/rng';
import { lodger, whoIsIn } from './lodger';
import { windowIron } from './ironwork';
import type { Kit } from './kit';
import { slatted } from './slats';
import { hash01 } from '../map/geom2d';

export interface Opening {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Dress = 'flat' | 'arch' | 'architrave' | 'pediment' | 'key' | 'plain';

/** Step 302: over a low window in a wall with no door: rubbed bricks only where the wall's own windows have them. */
export const lowDress = (d: Dress): Dress => (d === 'flat' || d === 'arch' ? 'flat' : d === 'plain' ? 'plain' : 'architrave');

export interface WindowStyle {
  dress: Dress;
  /** Panes across and down, per sash. */
  panes: readonly [number, number];
  frame: number;
  stone: string;
  stoneColor: number;
  /** Colour of the rubbed bricks over it. */
  arch?: number;
  box?: boolean;
  guard?: boolean;
  /** Which of `IRONS` it is. */
  iron?: number;
  /** Step 295: how far in the rooms behind may go (m), in a wall with the open air behind it (`windowRoom`). */
  deep?: number;
}

const INTERIORS = [0xe8d9b8, 0xd8c8b0, 0xcfd4d6, 0xb9a88e, 0x9aa6a0, 0xe5dccb];

/** Wall with holes in it, darker towards the pavement and under its eaves. */
export function wall(k: Kit, mat: string, x0: number, x1: number, y0: number, y1: number, holes: readonly Opening[], color: number, depth = 0.16): void {
  const xs = [...new Set([x0, x1, ...holes.flatMap((h) => [h.x, h.x + h.w])])].filter((v) => v >= x0 && v <= x1).sort((a, b) => a - b);
  const ys = [...new Set([y0, y1, ...holes.flatMap((h) => [h.y - 0.35, h.y, h.y + h.h, h.y + h.h + 0.25])])].filter((v) => v >= y0 && v <= y1).sort((a, b) => a - b);
  const soil = (p: THREE.Vector3): number => {
    let s = 1;
    s *= 0.8 + 0.2 * Math.min(1, (y1 - p.y) / 0.9);
    s *= 0.86 + 0.14 * Math.min(1, (p.y - y0) / 1.2);
    // Rain washes soot down from the sills.
    for (const h of holes) if (p.x >= h.x - 0.02 && p.x <= h.x + h.w + 0.02 && Math.abs(p.y - h.y) < 0.02) s *= 0.8;
    return s;
  };
  for (let i = 0; i + 1 < xs.length; i++)
    for (let j = 0; j + 1 < ys.length; j++) {
      const mx = (xs[i]! + xs[i + 1]!) / 2;
      const my = (ys[j]! + ys[j + 1]!) / 2;
      if (holes.some((h) => mx > h.x && mx < h.x + h.w && my > h.y && my < h.y + h.h)) continue;
      const w = xs[i + 1]! - xs[i]!;
      const h = ys[j + 1]! - ys[j]!;
      const g = new THREE.PlaneGeometry(w, h);
      g.translate(mx, my, 0);
      const uv = g.getAttribute('uv');
      const p = g.getAttribute('position');
      for (let n = 0; n < uv.count; n++) uv.setXY(n, p.getX(n), p.getY(n));
      k.add(mat, g, color, soil);
    }
  // Reveals.
  for (const h of holes) {
    const inner = (p: THREE.Vector3): number => 0.62 + 0.3 * Math.max(0, 1 + p.z / depth);
    k.box(mat, h.x - 0.02, h.y, -depth / 2 - 0.001, 0.04, h.h, depth, color, 0, inner);
    k.box(mat, h.x + h.w + 0.02, h.y, -depth / 2 - 0.001, 0.04, h.h, depth, color, 0, inner);
    k.box(mat, h.x + h.w / 2, h.y + h.h, -depth / 2 - 0.001, h.w, 0.04, depth, color, 0, (p) => inner(p) * 0.6);
  }
}

/** A sliding sash, set back, with glazing bars, horns, a curtain or a blind, and the stone round it. */
export function sash(k: Kit, o: Opening, s: WindowStyle, r: Rng): void {
  const { x, y, w, h } = o;
  const cx = x + w / 2;
  const z = -0.15;
  const f = s.frame;
  // Box frame.
  for (const sx of [x + 0.035, x + w - 0.035]) k.box('paint', sx, y, z + 0.02, 0.07, h, 0.11, f, 0.008);
  k.box('paint', cx, y + h - 0.07, z + 0.02, w, 0.07, 0.11, f, 0.008);
  k.box('paint', cx, y, z + 0.03, w, 0.06, 0.13, f, 0.008);
  const open = r.next() < 0.2 ? 0.1 + r.next() * 0.2 : 0;
  const half = (h - 0.13) / 2;
  // (`lap`: how far its lower rail comes down over the other half's upper one.)
  const pane = (yy: number, zz: number, lap = 0): void => {
    const iw = w - 0.14;
    for (const sx of [x + 0.095, x + w - 0.095]) k.box('paint', sx, yy, zz, 0.05, half, 0.045, f, 0.006);
    for (const [sy, sh] of [[yy - lap, 0.055 + lap], [yy + half - 0.055, 0.055]] as const) k.box('paint', cx, sy, zz, iw, sh, 0.045, f, 0.006);
    const [nx, ny] = s.panes;
    for (let i = 1; i < nx; i++) k.box('paint', x + 0.07 + (iw * i) / nx, yy, zz, 0.022, half, 0.03, f);
    for (let i = 1; i < ny; i++) k.box('paint', cx, yy + (half * i) / ny - 0.011, zz, iw, 0.022, 0.03, f);
    // Old glass: no two panes quite in line.
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const g = new THREE.PlaneGeometry(iw / nx, half / ny);
        g.rotateX((r.next() - 0.5) * 0.02);
        g.rotateY((r.next() - 0.5) * 0.02);
        g.translate(x + 0.07 + (iw * (i + 0.5)) / nx, yy + (half * (j + 0.5)) / ny, zz);
        k.add('paneGlass', g);
      }
  };
  pane(y + 0.06 + half, z + 0.012, 0.03);
  pane(y + 0.06 + open, z - 0.04);
  for (const sx of [x + 0.095, x + w - 0.095]) k.box('paint', sx, y + 0.06 + half - 0.07, z + 0.012, 0.035, 0.07, 0.04, f, 0.01);
  room(k, o, r, y + 0.06 + open, Math.min(ROOM, s.deep ?? ROOM));
  surround(k, o, s);
}

/** GFX-MAP, step 292: the light on in a room upstairs, by one draw from 0 to 1; null for a dark one. A lamp mostly, a white tube, a television. */
export function homeLight(draw: number): { color: number; power: number; lamp: boolean } | null {
  const H = WINDOWS.home;
  if (draw >= H.lit) return null;
  const t = draw / H.lit;
  return t < H.warm ? { color: H.lamps[Math.floor((t / H.warm) * H.lamps.length)]!, power: H.power, lamp: true } : t < H.white ? { color: H.tube, power: H.power, lamp: false } : { color: H.screen, power: H.power * 0.6, lamp: false };
}

/** How deep a room upstairs is, where there is room (m). */
const ROOM = 1.6;

/** A window whose sill is under this is one that a rider looks down into (m). */
const LOW = 2;
const BOARDS = [0x6e4a2e, 0x8a6440, 0x543a28] as const;
const RUGS = [0x7a2f35, 0x2f4a5e, 0x8a7a52, 0x4a5a42] as const;

/** GFX-MAP, step 383: what a ground floor room has under its sill: the rest of its walls, boards, and mostly a rug; there was none, and the street's paving showed. No draw of the room's own stream. */
function floor(k: Kit, mat: string, o: Opening, deep: number, tone: number, dyed: (c: number) => number, fall: ((p: THREE.Vector3) => number) | null): void {
  const { x, y, w } = o;
  const low = Math.max(0.32, y - 0.5);
  const pick = Math.floor(x * 13.7 + y * 7.1 + w * 31 + tone) >>> 0;
  // (Daylight comes in as far as it does.)
  const shade = fall ?? ((p: THREE.Vector3): number => 2.4 - 1.5 * Math.min(1, -p.z / deep));
  const wood = BOARDS[pick % BOARDS.length]!;
  const n = Math.max(4, Math.round(w / 0.16));
  for (let i = 0; i < n; i++) k.add(mat, new THREE.PlaneGeometry(w / n - 0.006, deep - 0.18, 1, 2).rotateX(-Math.PI / 2).translate(x + (w * (i + 0.5)) / n, low, -(deep + 0.18) / 2), mul(dyed(wood), 0.82 + (((i + pick) * 7) % 5) * 0.07), shade);
  // What the cracks between them show, and the walls below the sill.
  k.add(mat, new THREE.PlaneGeometry(w, deep - 0.14).rotateX(-Math.PI / 2).translate(x + w / 2, low - 0.004, -(deep + 0.14) / 2), mul(dyed(wood), 0.35));
  k.poly(mat, [[x, low, -deep], [x + w, low, -deep], [x + w, y, -deep], [x, y, -deep]], mul(dyed(tone), 0.7));
  k.poly(mat, [[x, low, -0.16], [x, low, -deep], [x, y, -deep], [x, y, -0.16]], mul(dyed(tone), 0.55));
  k.poly(mat, [[x + w, low, -deep], [x + w, low, -0.16], [x + w, y, -0.16], [x + w, y, -deep]], mul(dyed(tone), 0.55));
  k.box(mat, x + w / 2, low, -deep + 0.012, w, 0.11, 0.02, mul(dyed(0xe4ddcc), 0.7));
  if (pick % 4 === 0 || deep < 1.2) return;
  const rug = RUGS[(pick >> 2) % RUGS.length]!;
  for (const [cut, up, c] of [[0, 0.008, mul(rug, 1.5)], [0.05, 0.011, rug]] as const)
    k.add(mat, new THREE.PlaneGeometry(w * 0.72 - cut * 2, deep * 0.55 - cut * 2, 1, 2).rotateX(-Math.PI / 2).translate(x + w / 2, low + up, -deep * 0.62), dyed(c), shade);
}

/** What can be seen through an upstairs window. `from`: where its glass starts; what hangs stops there, short of the gap under a raised sash. */
function room(k: Kit, o: Opening, r: Rng, from: number, deep: number): void {
  const { x, y, w, h } = o;
  const cx = x + w / 2;
  const tone = INTERIORS[r.int(INTERIORS.length)]!;
  const draw = r.next();
  const light = homeLight(draw);
  const mat = light ? 'roomLit' : 'room';
  const back = -deep;
  // The walls of a lit one: the lamp's colour, strong by it and falling off into the corners.
  const [lx, ly, lz] = [x + w * (tone % 2 ? 0.34 : 0.66), y + h * 0.74, Math.max(-0.95, 0.2 - deep)];
  const fall = (p: THREE.Vector3): number => light!.power / (0.45 + 0.75 * ((p.x - lx) ** 2 + (p.y - ly) ** 2 + (p.z - lz) ** 2));
  const dyed = (c: number): number => (light ? new THREE.Color(c).multiply(new THREE.Color(light.color)).getHex() : c);
  if (light) {
    k.add(mat, new THREE.PlaneGeometry(w, h, 3, 4).translate(cx, y + h / 2, back), dyed(tone), fall);
    for (const s of [-1, 1]) k.add(mat, new THREE.PlaneGeometry(deep - 0.2, h, 2, 3).rotateY((-s * Math.PI) / 2).translate(cx + (s * w) / 2, y + h / 2, (back - 0.2) / 2), dyed(tone), fall);
    k.add(mat, new THREE.PlaneGeometry(w, deep - 0.2, 2, 2).rotateX(Math.PI / 2).translate(cx, y + h, (back - 0.2) / 2), dyed(tone), fall);
    if (light.lamp && deep > 0.7) {
      k.tube('lamp', lx, ly - 0.1, lz, 0.17, 0.1, 0.2, light.color, 10, true);
      k.fine(() => k.rod('iron', [lx, ly + 0.1, lz], [lx, y + h, lz], 0.008, 0x222222, 4));
    }
  } else {
  k.poly(mat, [[x, y, back], [x + w, y, back], [x + w, y + h, back], [x, y + h, back]], tone);
  k.poly(mat, [[x, y, -0.2], [x, y, back], [x, y + h, back], [x, y + h, -0.2]], mul(tone, 0.75));
  k.poly(mat, [[x + w, y, back], [x + w, y, -0.2], [x + w, y + h, -0.2], [x + w, y + h, back]], mul(tone, 0.75));
  k.poly(mat, [[x, y + h, back], [x + w, y + h, back], [x + w, y + h, -0.2], [x, y + h, -0.2]], mul(tone, 0.9));
  }
  if (y < LOW) k.fine(() => floor(k, mat, o, deep, tone, dyed, light ? fall : null));
  const kind = r.next();
  // Somebody in, where nothing hangs before them.
  if (deep === ROOM && light?.lamp && whoIsIn(draw) && w > 0.8 && h > 1.4 && (kind >= 0.78 || (kind >= 0.2 && kind < 0.4))) {
    // (On the ground floor, their legs are seen.)
    if (y < LOW) k.fine(() => [-1, 1].forEach((s) => k.tube(mat, x + w * (tone % 2 ? 0.6 : 0.4) + s * 0.075, Math.max(0.32, y - 0.5), kind < 0.4 ? -0.62 : -1.02, 0.06, 0.085, Math.min(0.62, y - 0.2), 0x24262e, 6)));
    lodger(k, { x: x + w * (tone % 2 ? 0.6 : 0.4), y, z: kind < 0.4 ? -0.62 : -1.02, lamp: new THREE.Vector3(lx, ly + 0.12, kind < 0.4 ? -0.3 : -0.55), color: light.color, seed: Math.floor(draw * 1e6) });
  }
  // What hangs at the glass has the daylight on it, whatever the room is like.
  const hung = light ? 'drapeLit' : 'drape';
  if (kind < 0.4) {
    // Curtains, drawn back to either side.
    const cloth = [0xb8a88c, 0x7a2f35, 0x40566a, 0xd6cdb8, 0x6f7a54][r.int(5)]!;
    const each = w * (0.16 + r.next() * 0.2);
    for (const side of [0, 1]) {
      const n = 22;
      const pts: THREE.Vector2[] = [];
      for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2((side ? x + w - each : x) + (each * i) / n, -0.27 + Math.sin(i * 1.5) * 0.035));
      ribbon(k, hung, pts, from, y + h, dyed(cloth));
    }
    // And a net between them, over the lower half, in every other one.
    if (kind < 0.2) {
      const pts = Array.from({ length: 13 }, (_, i) => new THREE.Vector2(x + 0.07 + ((w - 0.14) * i) / 12, -0.3 + Math.sin(i * 2.1) * 0.02));
      ribbon(k, 'net', pts, from, y + h * 0.52, 0xe9e6dc);
    }
  } else if (kind < 0.62) {
    const drop = h * (0.25 + r.next() * 0.6);
    const foot = Math.max(from, y + h - drop);
    k.box(hung, cx, foot, -0.24, w - 0.14, y + h - foot, 0.01, dyed([0xefe9da, 0xdcd2bd, 0xc9ccd0][r.int(3)]!));
  } else if (kind < 0.78) {
    // (No draw of the room's own stream.)
    const S = WINDOWS.slats;
    const lot = hash01(Math.floor(draw * 1e6), 509);
    const drop = lot < S.down ? 1 : S.drop[0] + ((S.drop[1] - S.drop[0]) * (lot - S.down)) / (1 - S.down);
    slatted(k, !!light, x + 0.08, x + w - 0.08, Math.max(from, y + h - h * drop) + 0.01, y + h - 0.02, -0.25, dyed(0xd9d6cc));
  } else if (deep > 0.9) {
    // Somebody's desk: books, a lamp, a plant.
    k.box(mat, cx, y, -0.6, w, 0.06, 0.5, 0x6b4a2f);
    for (let i = 0; i < 7; i++) k.box(mat, x + 0.15 + i * 0.06, y + 0.06, -0.55, 0.045, 0.2 + r.next() * 0.12, 0.16, [0x6a2a26, 0x28394e, 0x8a7644, 0x31483a, 0x232326][r.int(5)]!);
    k.ball(mat, x + w - 0.25, y + 0.35, -0.5, 0.16, mul(dyed(0x4f7a44), light ? 0.5 : 1));
    k.tube(mat, x + w - 0.25, y + 0.06, -0.5, 0.07, 0.09, 0.14, mul(dyed(0xb5623c), light ? 0.7 : 1));
  }
}
export const mul = (c: number, k: number): number => new THREE.Color(c).multiplyScalar(k).getHex();

function ribbon(k: Kit, mat: string, pts: readonly THREE.Vector2[], y0: number, y1: number, color: number): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i]!, pts[i + 1]!];
    const s = 0.72 + 0.28 * Math.min(1, Math.max(0, (b.y - a.y) * 14 + 0.5));
    k.poly(mat, [[a.x, y0, a.y], [b.x, y0, b.y], [b.x, y1, b.y], [a.x, y1, a.y]], mul(color, s));
  }
}

const SILL: readonly (readonly [number, number])[] = [[0, -0.04], [0.1, -0.04], [0.13, -0.02], [0.13, 0.045], [0.1, 0.07], [-0.14, 0.1]];

export function surround(k: Kit, o: Opening, s: WindowStyle): void {
  const { x, y, w, h } = o;
  const cx = x + w / 2;
  const { stone: st, stoneColor: c } = s;
  k.moulding(st, x - 0.1, x + w + 0.1, y - 0.1, 0, SILL, c);
  if (s.dress === 'architrave' || s.dress === 'pediment' || s.dress === 'key') {
    for (const sx of [x - 0.09, x + w + 0.09]) {
      k.box(st, sx, y, 0.03, 0.18, h + 0.02, 0.06, c, 0.012);
      k.box(st, sx + (sx < cx ? 0.06 : -0.06), y, 0.05, 0.05, h + 0.02, 0.05, c, 0.012);
    }
    k.box(st, cx, y + h, 0.03, w + 0.36, 0.2, 0.06, c, 0.012);
  }
  if (s.dress === 'pediment') {
    for (const sx of [x - 0.1, x + w + 0.1]) k.box(st, sx, y + h + 0.06, 0.08, 0.13, 0.3, 0.16, c, 0.03);
    k.moulding(st, x - 0.28, x + w + 0.28, y + h + 0.3, 0, [[0, 0], [0.1, 0.02], [0.14, 0.07], [0.2, 0.09], [0.2, 0.15], [0, 0.17]], c);
    const top = y + h + 0.47;
    const rise = 0.34;
    for (const d of [-1, 1]) {
      const a: [number, number] = [cx + d * (w / 2 + 0.28), top];
      const b: [number, number] = [cx, top + rise];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      k.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, () => k.moulding(st, -len / 2 - 0.02, len / 2 + 0.02, -0.06, 0, [[0, 0], [0.12, 0.02], [0.2, 0.06], [0.2, 0.11], [0, 0.12]], c), 0, 0, d > 0 ? -Math.atan2(rise, w / 2 + 0.28) : Math.atan2(rise, w / 2 + 0.28));
    }
    k.poly(st, [[cx - w / 2 - 0.2, top, 0.04], [cx + w / 2 + 0.2, top, 0.04], [cx, top + rise, 0.04]], c);
  }
  if (s.dress === 'key') {
    k.poly(st, [[cx - 0.09, y + h - 0.02, 0.13], [cx + 0.09, y + h - 0.02, 0.13], [cx + 0.14, y + h + 0.3, 0.13], [cx - 0.14, y + h + 0.3, 0.13]], c);
    k.box(st, cx, y + h, 0.06, 0.2, 0.28, 0.13, c, 0.02);
    k.moulding(st, x - 0.26, x + w + 0.26, y + h + 0.28, 0, [[0, 0], [0.08, 0.02], [0.14, 0.08], [0.14, 0.13], [0, 0.14]], c);
  }
  if (s.dress === 'flat' || s.dress === 'arch') {
    // Gauged bricks, splayed from a point below.
    const n = 2 * Math.round(w / 0.16 + 1) + 1;
    const tall = 0.32;
    const rise = s.dress === 'arch' ? w * 0.13 : 0;
    const low = (t: number): number => y + h + rise * (1 - (2 * t - 1) ** 2) - rise * 0.15;
    const bx = (t: number): number => x + w * t;
    const tx = (t: number): number => cx + (bx(t) - cx) * 1.22;
    // Step 380: thin joints of lime, on a bed behind the bricks.
    // Step 508: lime with much of the brick's dust in it, or they are white dashes from across the road.
    const lime = new THREE.Color(s.arch ?? GFX.redBrick.arch).lerp(new THREE.Color(0xc9bda6), GFX.archLime).getHex();
    const beds = rise ? 6 : 1;
    k.fine(() => {
      for (let i = 0; i < beds; i++) {
        const [a, b] = [i / beds, (i + 1) / beds];
        k.poly('rubbed', [[bx(a), low(a) + 0.004, 0.011], [bx(b), low(b) + 0.004, 0.011], [tx(b), low(b) + tall - 0.004, 0.011], [tx(a), low(a) + tall - 0.004, 0.011]], lime);
      }
    });
    for (let i = 0; i < n; i++) {
      const t0 = i / n + 0.0022;
      const t1 = (i + 1) / n - 0.0022;
      const tone = mul(s.arch ?? GFX.redBrick.arch, 0.86 + ((i * 37) % 11) / 38);
      const A: [number, number, number][] = [[bx(t0), low(t0), 0.016], [bx(t1), low(t1), 0.016], [tx(t1), low(t1) + tall, 0.016], [tx(t0), low(t0) + tall, 0.016]];
      k.poly('rubbed', A, tone);
      k.poly('rubbed', [[bx(t0), low(t0), -0.15], [bx(t1), low(t1), -0.15], [bx(t1), low(t1), 0.016], [bx(t0), low(t0), 0.016]], mul(tone, 0.6));
    }
  }
  if (s.guard) {
    windowIron(k, s.iron ?? 0, x - 0.1, x + w + 0.1, y + 0.02, 0.2);
  }
}

/** A leaf `w` wide and `h` long: a card's two triangles, drawn in to a point at both ends (step 254: they were oblongs). */
export function pointed(w: number, h: number): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  p.setXY(0, 0, h / 2);
  p.setXY(1, w / 2, -h * 0.1);
  p.setXY(2, -w / 2, -h * 0.1);
  p.setXY(3, 0, -h / 2);
  return g;
}

/** The moulded top of a wall, with brackets or teeth under it. */
export function cornice(k: Kit, st: string, x0: number, x1: number, y: number, c: number, under: 'dentil' | 'bracket' | 'none', size = 1): void {
  const S = size;
  k.moulding(st, x0, x1, y, 0, [[0, -0.1 * S], [0.06 * S, -0.08 * S], [0.06 * S, 0.02], [0.16 * S, 0.1 * S], [0.34 * S, 0.12 * S], [0.34 * S, 0.22 * S], [0.4 * S, 0.27 * S], [0.42 * S, 0.34 * S], [0.1, 0.38 * S], [0, 0.38 * S]], c);
  const step = under === 'dentil' ? 0.14 * S : 0.62 * S;
  if (under === 'none') return;
  const n = Math.floor((x1 - x0) / step);
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
    if (under === 'dentil') k.box(st, x, y, 0.13 * S, 0.08 * S, 0.1 * S, 0.14 * S, c, 0.006);
    else {
      k.box(st, x, y - 0.18 * S, 0.11 * S, 0.14 * S, 0.3 * S, 0.22 * S, c, 0.03);
      k.box(st, x, y + 0.02 * S, 0.2 * S, 0.16 * S, 0.1 * S, 0.26 * S, c, 0.015);
    }
  }
}

/** Cast-iron rainwater pipe with a hopper, brackets and a shoe. */
export function downpipe(k: Kit, x: number, y0: number, y1: number, color = 0x1d1f21): void {
  k.rod('iron', [x, y0 + 0.2, 0.1], [x, y1 - 0.2, 0.1], 0.045, color, 14);
  k.box('iron', x, y1 - 0.3, 0.11, 0.26, 0.24, 0.2, color, 0.02);
  k.box('iron', x, y1 - 0.4, 0.11, 0.16, 0.12, 0.14, color, 0.02);
  for (let y = y0 + 1; y < y1 - 0.5; y += 1.8) {
    k.tube('iron', x, y, 0.1, 0.06, 0.06, 0.09, color, 14);
    k.box('iron', x, y + 0.02, 0.05, 0.2, 0.04, 0.1, color);
  }
  k.rod('iron', [x, y0 + 0.22, 0.1], [x, y0 + 0.08, 0.2], 0.045, color, 12);
}

/** Wires, a bell box, a camera, a vent: what a hundred years of tenants leave on a wall. */
export function clutter(k: Kit, w: number, y0: number, y1: number, r: Rng): void {
  const cable = (x: number, a: number, b: number): void => {
    const pts: THREE.Vector3[] = [];
    const n = 16;
    for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3(x + Math.sin(i * 1.7 + a) * 0.02, a + ((b - a) * i) / n, 0.02));
    k.add('iron', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.011, 5), 0x24262a);
  };
  const first = 0.28 + r.next() * 0.2;
  // A finger thick: not in the form seen from further off (GFX-FRONTS).
  k.fine(() => {
    cable(first, y0, y1);
    cable(w - 0.3, y0, y0 + (y1 - y0) * 0.6);
    const n = 18;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3((w * i) / n, y0 + 0.12 - Math.sin((i / n) * Math.PI * 3) ** 2 * 0.05, 0.05));
    k.add('iron', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 50, 0.012, 5), 0x1b1c1f);
  });
  // Bell box.
  k.box('plastic', w - 0.55, y0 + 0.5, 0.06, 0.24, 0.3, 0.1, [0xf2efe6, 0xd8b531, 0x2f5fa8][r.int(3)]!, 0.03);
  k.box('emberBlue', w - 0.55, y0 + 0.47, 0.07, 0.07, 0.03, 0.06, 0x3a8cff);
  // Camera on a bracket.
  k.rod('iron', [0.5, y0 + 0.75, 0], [0.5, y0 + 0.72, 0.22], 0.016, 0xd8d8d4);
  k.move(0.5, y0 + 0.7, 0.28, () => {
    k.box('plastic', 0, -0.05, 0, 0.09, 0.1, 0.28, 0xe9e8e2, 0.02);
    k.tube('gloss', 0, -0.01, 0.1, 0.035, 0.035, 0.01, 0x0a0a0a);
    k.box('plastic', 0, 0.05, 0.03, 0.11, 0.012, 0.32, 0xd6d4cd);
  }, 0.5, 0.35);
  for (let i = 0; i < 2; i++) {
    const x = 0.8 + r.next() * (w - 1.6);
    const y = y0 + 0.4 + r.next() * 0.2;
    k.box('iron', x, y, 0.005, 0.24, 0.16, 0.012, 0x6f6a62);
    for (let n2 = 0; n2 < 5; n2++) k.box('iron', x, y + 0.02 + n2 * 0.028, 0.013, 0.2, 0.012, 0.01, 0x2a2826);
  }
  k.rod('iron', [w - 0.2, y1 - 1.2, 0.02], [w - 0.2, y1 - 1.2, 0.5], 0.014, 0x8a8f94);
}
