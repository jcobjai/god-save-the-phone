import type { Cut } from './cutOut';
import { type Grand, grand, grandStyle } from './grand';
import * as THREE from 'three';
import { rooftop } from './aerials';
import { CHIMNEY_BACK, CHIMNEYS } from './rooms';
import { GFX, STREET_NAMES } from '../config';
import { ends } from './ends';
import { GROUND, KERB } from '../map/frontGrid';
import { hash01 } from '../map/geom2d';
import { PICTURES, print } from './prints';
import { streetPlate } from './streetPlate';
import { Rng } from '../core/rng';
import { type Opening, type WindowStyle, clutter, cornice, downpipe, lowDress, sash, wall } from './facade';
import { dressWall, sideFoot, sideLamp, wallThings } from './blind';
import { creeper } from './greenery';
import { IRONS } from './ironwork';
import type { Kit } from './kit';
import { type Office, office } from './office';
import { flood, floodlit, halo } from './flood';
import { house } from './house';
import { flowerBasket, hung } from './hung';
import { marqueeOver, underMarquee } from './marquee';
import { clockOver } from './storeClock';
import { type Playhouse, playhouse } from './playhouse';
import { theatreCrown } from './theatreCrown';
import { type ShopSpec, flag, hanging, shopfront } from './shops';
import { outhouse } from './outhouse';
import { splay } from './splay';
import { isSquat, squat } from './squat';
import { windowBox } from './windowBox';

/**
 * One street front, from its description: the wall, its windows, its shop. Nothing here needs a page or a renderer, so it
 * is built off the main thread too (`frontWorker.ts`).
 */
type XZ = readonly [number, number];
const BLACK = 0x15171a;

export interface Building {
  a: XZ;
  b: XZ;
  /** Part of the wall, as shares of its length. */
  span?: readonly [number, number];
  h: number;
  wall: string;
  wallColor: number;
  bays: number;
  storeys: number;
  win: WindowStyle;
  winW: number;
  trim: string;
  trimColor: number;
  top: 'dentil' | 'bracket' | 'none';
  bands?: boolean;
  quoins?: boolean;
  giant?: boolean;
  /** Step 289: a tall stone terrace with a foot, a body and a head (`grand.ts`). */
  grand?: Grand;
  boxes?: boolean;
  /** A one-storey shop unit: the shop and a parapet, nothing over it. */
  podium?: boolean;
  /** Close the ends (start, end) with a return wall: nothing continues the street front there. */
  caps?: readonly [boolean, boolean];
  /** How far back each return wall comes beside the shop, where another shop's room is in the way (`returnReach`; m). */
  returns?: readonly [number, number];
  /** False: no chimneys (a church). Or which of the two has a roof to stand on (`chimneySeats`). */
  stacks?: false | readonly [boolean, boolean];
  /** And how far at any height, where it would come out through another front's face (`faceReach`; m). */
  over?: readonly [number, number];
  /** Step 304: how far back from the front's line each end stands bare, up to the next building (`bareEnd`; m). */
  bare?: readonly [number, number];
  /** Where a wall goes from that end instead, across a cut corner to the next shop (`cornerJoin`; m along, m out). */
  joins?: readonly [readonly [number, number] | null, readonly [number, number] | null];
  /** Stretches (from, to; m along) that stand behind the next building at the level of the shop (`coveredBy`). */
  hidden?: readonly (readonly [number, number])[];
  /** Step 374: what of its face another front stands before, whatever that is, to be cut out (`lapped`). */
  lapped?: readonly Cut[];
  shop: ShopSpec;
  /** A modern block: this in place of the house front (`office.ts`), unless it is a landmark. */
  office?: Office;
  /** A short wall at a corner: a slice of the building, with no door (`splay.ts`). */
  splay?: boolean;
  /** Step 323: a `splay` with no room behind it: its windows are walled up. */
  blind?: boolean;
  /** Step 409: rubbish is put out against it: no railings there, nor trees in tubs, for it to stand in; how far along each is (m), and the door is at the other end (step 459). */
  heaped?: readonly number[];
  /** Step 552: a lower house stands close before all of it, up to here (m over the pavement's foot): below that there is nothing but its wall. */
  under?: number;
  /** Step 495: another building stands close before it: nothing out on the pavement. */
  close?: boolean;
  /** Step 472: the street's name at its start and its end, by the row of the sheet (`streetPlate.ts`). */
  named?: readonly [number | null, number | null];
  /** Step 305: one low storey with no shop, this deep (m; `outhouse.ts`). */
  low?: number;
  /** Step 300: whether it is lit from below at night, where the front beside it says so (`flood.ts`). */
  lit?: boolean;
  /** Step 261: over a passage: nothing below this height (m over the pavement; `over.ts`). */
  above?: number;
  /** Step 470: and that is the roof of a lower house (`behind.ts`), or step 501, nothing: it stands out over the pavement. */
  roofed?: boolean | 'air';
  /** One of a theatre's fronts (`playhouse.ts`). */
  theatre?: Playhouse;
  /** A landmark (src/slice/signature.ts): its extras are drawn after the front. */
  sig?: { id: string; main: boolean; n: number };
}

export { RETURN } from './ends';

/** Landmark extras by id, filled by signature.ts (kept here so the two do not import each other at load). */
export const SIGNED = new Map<string, (k: Kit, w: number, b: Building, r: Rng) => void>();

/** `extras`: the random stream a landmark's own parts draw on, where they are made apart from the front (`landmark`). */
export function building(k: Kit, w: number, b: Building, r: Rng, extras: Rng = r): void {
  const whole = (): void =>
    b.under ? k.sparing([[-9, w + 9]], b.under, () => front(k, w, b, r)) : b.hidden ? k.sparing(b.hidden, GROUND + 0.3, () => front(k, w, b, r)) : front(k, w, b, r);
  if (b.lapped) k.cutting(b.lapped, whole);
  else whole();
  landmark(k, w, b, extras);
}

/** What a landmark has over a plain front. These are drawn on a page's canvas, so never in a worker. */
export function landmark(k: Kit, w: number, b: Building, r: Rng): void {
  if (b.sig) SIGNED.get(b.sig.id)?.(k, w, b, r);
}

function front(k: Kit, w: number, given: Building, r: Rng): void {
  const b = underMarquee(w, given);
  if (b.splay) return splay(k, w, b, r);
  if (b.low) return outhouse(k, w, b);
  const ground = GROUND;
  const top = b.h - KERB;
  ends(k, w, b, b.office && !b.sig && !b.podium ? b.office.tint : b.wallColor);
  if (b.podium) {
    wall(k, b.wall, 0, w, ground - 0.12, Math.max(top, ground + 0.2), [], b.wallColor);
    k.moulding(b.trim, -0.02, w + 0.02, Math.max(top, ground + 0.2), 0.02, [[-0.42, 0], [0.06, 0], [0.09, 0.03], [0.09, 0.1], [-0.18, 0.16], [-0.45, 0.1]], b.trimColor);
    if (b.shop.id === 'side') blind(k, w, b, r);
    else if (b.shop.goods === 'none' && b.shop.id === 'house') house(k, w, b, r);
    else shopfront(k, w, b.shop, r);
    return;
  }
  if (b.office && !b.sig) {
    if (b.named) k.fine(() => k.move(0, 0, 0.08, () => streetPlate(k, w, b.named!, STREET_NAMES.quoined, 0.5)));
    const at = b.shop.id === 'side' ? 'side' : b.shop.goods === 'none' && b.shop.id === 'house' ? 'lobby' : 'shop';
    office(k, w, b, b.office, r, at);
    if (at === 'shop') shopfront(k, w, b.shop, r);
    extras(k, w, b, r);
    return;
  }
  if (isSquat(b)) {
    // Step 505: no room for a floor of windows.
    wall(k, b.wall, 0, w, ground - 0.12, top, [], b.wallColor);
    k.box(b.wall, w / 2, top - 0.6, -0.2, w, 0.6, 0.36, b.wallColor);
    k.moulding(b.trim, -0.02, w + 0.02, top, 0.02, [[-0.42, 0], [0.06, 0], [0.09, 0.03], [0.09, 0.1], [-0.18, 0.16], [-0.45, 0.1]], b.trimColor);
    squat(k, 0, w, b, Math.round(w / GFX.squat.each), b.wallColor);
    downpipe(k, w - 0.14, ground - 0.1, top - 0.6, b.wall.startsWith('stucco') ? 0xe8e2d2 : 0x1d1f21);
    chimneys(k, w, b, top, r);
    if (b.shop.id === 'side') blind(k, w, b, r);
    else if (b.shop.goods === 'none' && b.shop.id === 'house') house(k, w, b, r);
    else shopfront(k, w, b.shop, r);
    extras(k, w, b, r);
    return;
  }
  const parapet = b.top === 'none' ? 0.75 : 1.05;
  const eaves = top - parapet;
  const each = (eaves - ground - 0.25) / b.storeys;
  const margin = b.quoins || b.giant || b.grand ? 0.75 : 0.35;
  const holes: Opening[] = [];
  for (let s = 0; s < b.storeys; s++) {
    const h = Math.min(each * 0.66, 2.35 - s * 0.22);
    for (let i = 0; i < b.bays; i++) {
      const cx = margin + ((w - margin * 2) * (i + 0.5)) / b.bays;
      holes.push({ x: cx - b.winW / 2, y: ground + 0.25 + s * each + (each - h) * 0.42, w: b.winW, h });
    }
  }
  wall(k, b.wall, 0, w, ground - 0.12, top, holes, b.wallColor);
  // Behind the parapet, and its coping.
  k.box(b.wall, w / 2, eaves, -0.2, w, parapet, 0.36, b.wallColor);
  k.moulding(b.trim, -0.02, w + 0.02, top, 0.02, [[-0.42, 0], [0.06, 0], [0.09, 0.03], [0.09, 0.1], [-0.18, 0.16], [-0.45, 0.1]], b.trimColor);
  if (b.top !== 'none') cornice(k, b.trim, 0, w, eaves, b.trimColor, b.top, 1);
  else for (let i = 0; i < 2; i++) k.box(b.wall, w / 2, eaves - 0.1 + i * 0.15, 0.03 + i * 0.015, w, 0.075, 0.06, b.wallColor);
  const { plantings } = GFX.windowBox;
  const planting = plantings[Math.floor(hash01(Math.round(w * 100), Math.round(b.h * 100)) * plantings.length)]!;
  const iron = Math.floor(hash01(Math.round(w * 100), Math.round(b.h * 100) + 593) * IRONS.length);
  for (const [i, o] of holes.entries()) {
    const floor = Math.floor(i / b.bays);
    sash(k, o, b.grand ? grandStyle(b, floor) : { ...b.win, iron, guard: b.win.guard === true && floor === 0, dress: b.win.dress === 'pediment' && floor > 0 ? 'architrave' : b.win.dress }, r);
    if (b.boxes && floor < 2 && r.next() < 0.75) windowBox(k, o.x + o.w / 2, o.y + 0.04, 0.14, o.w * 0.94, r, planting);
  }
  if (b.bands) for (let s = 1; s < b.storeys; s++) k.moulding(b.trim, 0, w, ground + 0.12 + s * each, 0, [[0, 0], [0.05, 0.015], [0.08, 0.05], [0.08, 0.14], [0.02, 0.19], [0, 0.19]], b.trimColor);
  if (b.quoins)
    for (let y = ground + 0.25; y < eaves - 0.35; y += 0.36)
      for (const s of [0, 1]) {
        const long = Math.round((y - ground) / 0.36) % 2 === 0 ? 0.5 : 0.34;
        k.box(b.trim, s ? w - long / 2 : long / 2, y, 0.025, long, 0.34, 0.07, b.trimColor, 0.018);
      }
  if (b.giant) {
    // Pilasters two storeys high with moulded bases and leafy capitals.
    const y0 = ground + 0.2;
    const ph = each * 2.2;
    for (let i = 0; i <= b.bays; i++) {
      const x = margin * 0.55 + ((w - margin * 1.1) * i) / b.bays;
      k.box(b.trim, x, y0, 0.08, 0.5, 0.22, 0.24, b.trimColor, 0.02);
      k.box(b.trim, x, y0 + 0.22, 0.07, 0.42, ph, 0.18, b.trimColor, 0.012);
      for (let f = -2; f <= 2; f++) k.rod(b.trim, [x + f * 0.07, y0 + 0.36, 0.162], [x + f * 0.07, y0 + ph - 0.05, 0.162], 0.02, 0xd8cfbc, 8);
      for (let q = 0; q < 2; q++) for (let f = -2; f <= 2; f++) k.move(x + f * 0.085, y0 + 0.24 + ph + q * 0.14, 0.17, () => k.ball(b.trim, 0, 0, 0, 0.06, b.trimColor, 1.9, 10), 0, 0.35);
      for (const s of [-1, 1]) k.add(b.trim, new THREE.TorusGeometry(0.07, 0.028, 8, 20).translate(x + s * 0.2, y0 + 0.55 + ph, 0.17), b.trimColor);
      k.box(b.trim, x, y0 + 0.62 + ph, 0.1, 0.56, 0.08, 0.28, b.trimColor, 0.015);
    }
    k.moulding(b.trim, 0, w, y0 + 0.7 + ph, 0.02, [[0, 0], [0.2, 0], [0.2, 0.2], [0.24, 0.24], [0.34, 0.3], [0.36, 0.42], [0, 0.46]], b.trimColor);
  }
  if (b.named) k.fine(() => streetPlate(k, w, b.named!, b.quoins || b.giant || b.grand ? STREET_NAMES.quoined : STREET_NAMES.inset, holes[0] ? holes[0].y - ground - 0.12 : 0.6));
  if (b.grand) grand(k, w, b, holes, margin, each);
  if (floodlit(b)) flood(k, w, eaves, Array.from({ length: b.bays + 1 }, (_, i) => margin * 0.55 + ((w - margin * 1.1) * i) / b.bays));
  downpipe(k, w - 0.14, ground - 0.1, eaves + 0.2, b.grand ? GFX.grand.pipe : b.wall.startsWith('stucco') ? 0xe8e2d2 : 0x1d1f21);
  if (!b.grand) clutter(k, w, ground + 0.1, eaves, r);
  chimneys(k, w, b, top, r);
  if (b.shop.id === 'side') blind(k, w, b, r);
  else if (b.shop.goods === 'none' && b.shop.id === 'house') house(k, w, b, r, holes, eaves);
  else shopfront(k, w, b.shop, r);
  extras(k, w, b, r);
}

function chimneys(k: Kit, w: number, b: Building, top: number, r: Rng): void {
  if (b.stacks !== false) for (const [i, share] of CHIMNEYS.entries()) {
    const x = w * share;
    const tall = [0, 1, 2].map(() => 0.55 + r.next() * 0.2);
    if (b.stacks && !b.stacks[i]) continue;
    k.box('brickStock', x, top - 0.2, -CHIMNEY_BACK, 1.1, 1.9, 0.62, 0xd9cfc0);
    k.box('portland', x, top + 1.6, -CHIMNEY_BACK, 1.24, 0.14, 0.76, 0xcfc6b4, 0.02);
    for (const [j, q] of [-0.36, 0, 0.36].entries()) k.tube('terracottaPot', x + q, top + 1.74, -CHIMNEY_BACK, 0.13, 0.105, tall[j]!, 0xb5623c, 18);
    rooftop(k, x, top + 1.1, -CHIMNEY_BACK, b.a, b.b);
  }
}

/** Step 37: the bills posted on a side wall `w` m long: where each sheet is (its middle, its foot, its size) and, since step 486, which of a bar's posters it is (`PICTURES.gig`). */
export function flyPosters(w: number, seed: number): { x: number; y: number; w: number; h: number; print: number }[] {
  const P = GFX.bills;
  const r = new Rng(seed * 7919 + Math.round(w * 100));
  if (w < P.least || r.next() > P.share) return [];
  const out: { x: number; y: number; w: number; h: number; print: number }[] = [];
  let one = r.int(PICTURES.gig.length);
  let x = P.inset + r.next() * Math.max(0, w - P.inset * 2 - 2.4);
  const n = 2 + r.int(P.most - 1);
  const [sw, sh] = P.sheets[r.int(P.sheets.length)]!;
  const foot = P.band[0] + r.next() * (P.band[1] - P.band[0] - sh - P.askew);
  for (let i = 0; i < n; i++) {
    if (x + sw > w - P.inset) break;
    out.push({ x: x + sw / 2, y: foot + r.next() * P.askew, w: sw, h: sh, print: one });
    // Pasted edge to edge, with now and then a gap where one came down.
    x += sw + P.gap + (r.next() < 0.2 ? 0.35 : 0);
    if (r.next() > P.again) one = (one + 1 + r.int(PICTURES.gig.length - 1)) % PICTURES.gig.length;
  }
  return out;
}

/** GFX-MAP: the ground floor of a side wall: no door, a small high window or two, a string course, a downpipe, a vent. */
function blind(k: Kit, w: number, b: Building, r: Rng): void {
  const holes: Opening[] = [];
  for (let x = 1.2; x + 0.9 < w - 1; x += 3.4) if (r.next() < 0.55) holes.push({ x, y: 1.9, w: 0.9, h: 1.1 });
  // Bills, and the rest that is on it, from streams of their own so that nothing else on the wall moves for them.
  const bills = flyPosters(w, Math.round(b.h * 17));
  const seed = Math.round(Math.abs(b.a[0] * 7 + b.a[1] * 13));
  const things = wallThings(w, seed, holes, bills.map((p) => ({ x: p.x - p.w / 2, y: p.y, w: p.w, h: p.h })), b.shop.sign !== 'paint');
  wall(k, b.wall, 0, w, 0, 3.98, [...holes, ...things.blocked], b.wallColor);
  dressWall(k, w, b, things, seed);
  k.moulding(b.trim, 0, w, 3.86, 0, [[0, 0], [0.06, 0.02], [0.09, 0.06], [0.09, 0.12], [0, 0.14]], b.trimColor);
  for (const o of holes) sash(k, o, { ...b.win, guard: true, dress: lowDress(b.win.dress), panes: [2, 1] }, r);
  if (w > 3) {
    const x = r.next() < 0.5 ? 0.35 : w - 0.35;
    k.tube('iron', x, 0, 0.09, 0.05, 0.05, b.h - KERB - 0.2, 0x1a1c1e, 8);
    for (let y = 1.2; y < b.h - KERB - 0.4; y += 2.6) k.box('iron', x, y, 0.05, 0.16, 0.04, 0.1, 0x1a1c1e);
  }
  // Step 750: a lamp in its cage, and what has got in at the foot and up.
  const all = [...holes, ...things.blocked, ...things.boxes, ...(things.sign ? [things.sign] : []), ...(things.fan ? [things.fan] : []), ...bills.map((p) => ({ x: p.x - p.w / 2, y: p.y, w: p.w, h: p.h }))];
  const lamp = sideLamp(w, seed, all);
  if (lamp !== null) {
    const { y } = GFX.side.lamp;
    k.box('iron', lamp, y - 0.07, 0.05, 0.24, 0.13, 0.07, 0x1b1d20, 0.02);
    k.ball('lamp', lamp, y, 0.09, 0.05, 0xffe2b4, 1.2, 8);
    halo(k, lamp, y - 0.05, 0.05, w, 3.84, holes);
  }
  const foot = sideFoot(w, seed, all);
  if (foot !== null) creeper(k, w, foot, all, 4, new Rng(seed + 750));
  if (r.next() < 0.5) k.box('plastic', w * (0.3 + r.next() * 0.4), 0.5, 0.02, 0.3, 0.22, 0.04, 0xb8b6ae, 0.005);
  bills.forEach((p, i) => {
    // Weathered, each its own while.
    print(k, 'gig', p.print, p.x, p.y + p.h / 2, 0.012 + (i % 2) * 0.002, p.w, p.h, 0, 1 - 0.3 * hash01(Math.round(p.x * 100) + seed, 486 + i), 'posted');
  });
}

/** What makes each of them itself. */
function extras(k: Kit, w: number, b: Building, r: Rng): void {
  const id = b.shop.id;
  // Step 110: the town's shops.
  if (id.startsWith('t_') && !b.sig) {
    const m = b.quoins || b.giant || b.grand ? 0.75 : 0.35;
    const piers = Array.from({ length: b.bays + 1 }, (_, i) => m + ((w - m * 2) * i) / b.bays);
    for (const { from, to, shop } of b.shop.row ?? [{ from: 0, to: w, shop: b.shop }]) k.move(from, 0, 0, () => hung(k, to - from, shop, piers.map((p) => p - from)));
  }
  clockOver(k, w, b);
  marqueeOver(k, w, b);
  if (b.theatre) playhouse(k, w, b.h, b.theatre, b.shop.sign, b.shop.paint);
  if (b.theatre && !b.office) theatreCrown(k, w, b.h - KERB, b.theatre, b.trim, b.trimColor);
  if (id === 'swan') {
    hanging(k, w - 1.1, 4.9, 'sgSwanHang', 0.85, 1.15, 'board', 0xffd9a0);
    for (const x of [1.9, 4.2, 6.6, 8.9]) flowerBasket(k, x, 3.0, [0xd8324f, 0xf4efe4], r, 0.6);
    flag(k, 2.1, 5.2, 'flagUnion', 1.6, 0.95);
    for (const x of [0.9, w - 0.5]) {
      k.rod('iron', [x, 3.5, 0.25], [x, 3.62, 0.62], 0.016, BLACK);
      k.move(x, 3.1, 0.62, () => {
        k.add('lanternGlass', new THREE.CylinderGeometry(0.14, 0.09, 0.34, 6, 1, true).translate(0, 0.17, 0));
        k.ball('lamp', 0, 0.15, 0, 0.05, 0xffd9a0, 1.4);
        k.add('brass', new THREE.ConeGeometry(0.17, 0.14, 6).translate(0, 0.42, 0), 0x8a6a34);
        k.tube('brass', 0, -0.02, 0, 0.06, 0.09, 0.03, 0x8a6a34, 6);
      });
    }
  }
  if (id === 'candy') {
    for (let i = 0; i < 2; i++) flag(k, 1.4 + i * 3.4, 4.5, 'flagUnion', 1.2, 0.75);
    // Racks on the pavement: suitcases, hats, umbrellas.
    for (let i = 0; i < 4; i++)
      k.move(0.75 + i * 0.5, 0.02, 0.75, () => {
        const c = [0x2fc9ff, 0xff2f7a, 0xffd21f, 0x8affc0][i]!;
        const h = 0.75 - i * 0.07;
        k.box('gloss', 0, 0.06, 0, 0.44, h, 0.28, c, 0.06);
        for (let q = -3; q <= 3; q++) k.box('gloss', q * 0.055, 0.12, 0.14, 0.016, h - 0.12, 0.012, c);
        for (const s of [-0.15, 0.15]) {
          k.tube('trim', s, 0, 0.08, 0.03, 0.03, 0.06, 0x111111, 12);
          k.rod('chrome', [s * 0.6, h, -0.1], [s * 0.6, h + 0.3, -0.1], 0.01, 0x999999);
        }
        k.rod('trim', [-0.1, h + 0.3, -0.1], [0.1, h + 0.3, -0.1], 0.016, 0x111111);
      });
    hanging(k, 0.75, 4.35, 'sgCandyBlade', 0.6, 1.9, 'box');
    k.sheet('poSale', 3.2, 0.62, 0.075, 0.9, 1.2);
  }
  if (id === 'flour') hanging(k, 1.0, 4.4, 'sgFlourHang', 0.75, 0.75, 'round');
  if (id === 'lantern') {
    // A canopy on chains with running bulbs, and framed bills either side of the doors.
    k.move(w / 2, 3.15, 0, () => {
      k.box('paint', 0, 0, 1.05, w - 0.5, 0.5, 2.0, 0x1a2848, 0.03);
      k.box('brass', 0, 0.47, 1.05, w - 0.4, 0.06, 2.1, 0xb8924a, 0.02);
      k.box('brass', 0, -0.02, 1.05, w - 0.4, 0.05, 2.1, 0xb8924a, 0.02);
      k.sheet('sgMarquee', 0, 0.04, 2.062, w - 0.7, 0.42);
      for (let i = 0; i <= 46; i++) for (const y of [0.0, 0.5]) k.ball('bulb', -(w - 0.5) / 2 + ((w - 0.5) * i) / 46, y, 2.08, 0.028, 0xffe2a0, 1, 8);
      for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) k.ball('bulb', -(w - 1.4) / 2 + ((w - 1.4) * i) / 11, -0.04, 0.4 + j * 0.65, 0.04, 0xffe2a0, 1, 8);
      for (const x of [-w * 0.42, w * 0.42]) k.rod('iron', [x, 0.5, 1.9], [x, 2.2, 0.05], 0.022, BLACK);
    });
    k.move(w / 2, 4.6, 0.36, () => {
      k.box('paint', 0, 0, 0, 1.1, 3.6, 0.2, 0x1a2848, 0.04);
      k.sheet('sgLanternBlade', 0, 0.1, 0.105, 0.95, 3.4);
      for (let i = 0; i < 24; i++) for (const x of [-0.53, 0.53]) k.ball('bulb', x, 0.08 + (i * 3.45) / 23, 0.11, 0.026, 0xffe2a0, 1, 8);
    });
    for (const [i, x] of [0.75, w - 0.75].entries()) {
      k.box('brass', x, 0.75, 0.24, 0.78, 1.75, 0.05, 0xa07c34, 0.015);
      k.sheet(i ? 'poPlay1' : 'poPlay0', x, 0.8, 0.268, 0.68, 1.65);
    }
  }
  if (id === 'fork') {
    k.sheet('poMenu', 0.17, 1.2, 0.2, 0.26, 0.4);
    flag(k, w - 2, 4.6, 'flagFork', 1.3, 0.8);
  }
  if (id === 'none') {
    // The name in neon, over the door.
    k.move(w / 2, 4.5, 0.12, () => k.sheet('neonBar', 0, 0, 0, 4.4, 1.15));
    flag(k, 2.6, 5.0, 'flagRainbow', 1.6, 1.0);
    flag(k, w - 2.4, 5.0, 'flagRainbow', 1.6, 1.0);
    k.sheet('poBar', w - 0.17, 1.3, 0.2, 0.28, 0.42);
  }
  if (id === 'barber') {
    k.move(0.2, 2.0, 0.42, () => {
      k.tube('chrome', 0, -0.05, 0, 0.09, 0.09, 0.06, 0xdddddd);
      k.tube('barberPole', 0, 0, 0, 0.075, 0.075, 0.75, 0xffffff, 24, true);
      k.tube('chrome', 0, 0.75, 0, 0.09, 0.09, 0.06, 0xdddddd);
      k.ball('chrome', 0, 0.87, 0, 0.07, 0xdddddd);
      k.rod('chrome', [0, 0.4, 0], [0, 0.4, -0.3], 0.02, 0xaaaaaa);
    });
  }
  if (id === 'pearl') {
    hanging(k, 0.9, 4.3, 'sgPearlHang', 0.8, 0.8, 'round');
    k.sheet('poSale2', w * 0.66, 0.65, 0.075, 0.75, 1.0);
  }
  if (id === 'brindle') hanging(k, w - 0.9, 4.35, 'sgDeliHang', 0.8, 0.6, 'board');
  if (id === 'groove') {
    hanging(k, 0.9, 4.4, 'sgGrooveHang', 0.95, 0.95, 'round');
    for (let i = 0; i < 5; i++) k.sheet(`poGig${i % 3}`, w - 0.17, 0.4 + i * 0.5, 0.176 + i * 0.001, 0.27, 0.46);
  }
}

