import { endShop } from './parade';
import { GFX } from '../config';
import { GROUND, KERB } from '../map/frontGrid';
import type { Rng } from '../core/rng';
import { type Opening, cornice, lowDress, mul, sash as opened, surround, wall } from './facade';
import { ends } from './ends';
import { flood, floodlit } from './flood';
import { grandLines, grandStyle } from './grand';
import type { Building } from './front';
import type { Kit } from './kit';
import { isSquat, squat } from './squat';
import { hash01 } from '../map/geom2d';
import { type ShopSpec, cornerDoor, cornerWindow } from './shops';

/**
 * GFX-MAP, step 136: the short walls at a corner. Fronts are 3 m or longer; a rounded or cut-off corner is made of shorter
 * ones, and stood as a bare baked drum between two rebuilt streets. Each is now a slice of the building beside it: its wall,
 * its floors, its cornice, a window a floor where there is room, and at the foot a shop window or a plain one.
 */
type XZ = readonly [number, number];

/** The walls of a ring (x, z, x, z…) that are short but not too short, or are pieces of a round corner that is not: which, and how long. */
export function splays(ring: readonly number[]): { i: number; length: number }[] {
  const n = ring.length / 2;
  const { least, most, piece } = GFX.splay;
  const all = Array.from({ length: n }, (_, i) => {
    const j = (i + 1) % n;
    return { i, length: Math.hypot(ring[j * 2]! - ring[i * 2]!, ring[j * 2 + 1]! - ring[i * 2 + 1]!) };
  });
  /** Step 324: how much short wall it is part of, one piece after another. */
  const run = (i: number): number => {
    let sum = all[i]!.length;
    for (const way of [1, n - 1]) for (let j = (i + way) % n, c = 1; c < n && all[j]!.length < most; j = (j + way) % n, c++) sum += all[j]!.length;
    return sum;
  };
  return all.filter((s) => s.length < most && (s.length >= least || (s.length >= piece && run(s.i) >= least)));
}

/**
 * Those with a storey or more over the ground floor; `top`: how high the building stands at a place. (Step 323: the map often has
 * the ground floor and what is over it as two volumes, and the lower one's own height says nothing.)
 */
export function tallSplays(ring: readonly number[], top: (x: number, z: number) => number): { i: number; length: number; top: number }[] {
  const n = ring.length;
  return splays(ring)
    .map((s) => ({ ...s, top: top((ring[s.i * 2]! + ring[(s.i * 2 + 2) % n]!) / 2, (ring[s.i * 2 + 1]! + ring[(s.i * 2 + 3) % n]!) / 2) }))
    .filter((s) => s.top >= GFX.splay.tall);
}

/** The front a short wall is a slice of: of its own building's, the nearest that is built and has floors over it. */
export function mateOf<F extends { a: XZ; b: XZ; party: boolean; side?: boolean; podium: boolean }>(s: { a: XZ; b: XZ }, fronts: readonly F[]): F | null {
  let best: F | null = null;
  let least: number = GFX.splay.reach;
  for (const f of fronts) {
    if (f.party || f.podium) continue;
    // A side wall only if there is no street front as near.
    const d = Math.min(...[s.a, s.b].flatMap((p) => [f.a, f.b].map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])))) + (f.side ? 1 : 0);
    if (d < least) [best, least] = [f, d];
  }
  return best;
}

/** Trades whose door is as often as not at the corner. */
const AT_CORNER: ReadonlySet<ShopSpec['goods']> = new Set(['pub', 'sweets', 'cakes', 'restaurant', 'bar', 'barber', 'pearl', 'deli', 'records', 'shelves', 'florist', 'bottles', 'books', 'coffee', 'fryer', 'lunch', 'steamers', 'gifts', 'roast', 'vape']);

/** Step 255: whether the shop beside this short wall has a door in it: one that meets the shop's own front, so never two at one end. */
function doored(mate: Building, a: XZ, b: XZ, w: number, goods: ShopSpec['goods']): boolean {
  if (w < GFX.splay.door || !AT_CORNER.has(goods)) return false;
  const meets = Math.min(Math.hypot(mate.b[0] - a[0], mate.b[1] - a[1]), Math.hypot(mate.a[0] - b[0], mate.a[1] - b[1])) < 0.15;
  return meets && hash01(Math.round(a[0] * 7), Math.round(a[1] * 7)) < GFX.splay.share;
}

/** What the short wall from a to b, `w` m, is: `mate`'s building without its ornaments; `h`: how high, if it is another's (a round tower has no front of its own). */
export function splayOf(mate: Building, a: XZ, b: XZ, w: number, stands = mate.h): Building {
  // (A hand's difference is the same roof. Step 506: more is not, of the same house or no.)
  const h = Math.abs(stands - mate.h) < 0.6 ? mate.h : stands;
  const floors = (n: number, each: number): number => (h === mate.h ? n : Math.max(1, Math.min(h > mate.h ? 6 : n, Math.floor((h - KERB - 4.6) / each))));
  const own = endShop(mate.shop, Math.hypot(mate.b[0] - a[0], mate.b[1] - a[1]) < Math.hypot(mate.a[0] - b[0], mate.a[1] - b[1]) ? 1 : 0);
  const winW = Math.min(mate.winW, w - 0.7);
  const slim = winW < Math.min(mate.winW, GFX.splay.slim);
  return {
    ...mate, a, b, h, win: slim ? { ...mate.win, panes: [Math.max(1, mate.win.panes[0] - 1), mate.win.panes[1]] } : mate.win, lit: floodlit(mate), storeys: floors(mate.storeys, 3.05), office: mate.office && { ...mate.office, storeys: floors(mate.office.storeys, GFX.office.storey) }, bays: w >= GFX.splay.window ? 1 : 0, winW, boxes: false, giant: false, quoins: false, caps: [false, false], splay: true, theatre: undefined, sig: undefined,
    // (Of a row of shops, the one at this corner.)
    shop: { ...own, corner: doored(mate, a, b, w, own.goods) || undefined, depth: mate.shop.depth, awning: undefined, trim: undefined, open: undefined, past: undefined, wing: undefined, row: undefined },
  };
}

/** Built: `front.ts` sends it here. */
export function splay(k: Kit, w: number, b: Building, r: Rng): void {
  const top = b.h - KERB;
  const e = GFX.splay.lap;
  const color = b.office ? b.office.tint : b.wallColor;
  const holes: Opening[] = [];
  // Step 323: walled up, as many were when windows were taxed: the stone round it, and the wall set in a little.
  const sash: typeof opened = (kit, o, s, rng) => {
    if (!b.blind) return opened(kit, o, s, rng);
    kit.box(b.wall, o.x + o.w / 2, o.y, -0.13, o.w, o.h, 0.1, mul(color, 0.8));
    surround(kit, o, { ...s, guard: false, box: false });
  };
  // Step 470: no window behind the roof of the house before it.
  const clear = b.roofed ? b.above! + 0.35 : 0;
  // Step 502: and no wall below its own foot, where that is over nothing.
  const from = b.roofed === 'air' ? Math.max(GROUND - 0.12, b.above! - 0.1) : GROUND - 0.12;
  ends(k, w, b, color);
  if (b.office) {
    // A modern block's floors, by a band at each, and a plain light between.
    const o = b.office;
    const eaves = top - GFX.splay.parapet;
    const each = (eaves - GROUND) / o.storeys;
    if (b.bays) for (let s = 0; s < o.storeys; s++) if (GROUND + s * each + 0.75 > clear) holes.push({ x: 0.35, y: GROUND + s * each + 0.75, w: w - 0.7, h: each - 1.15 });
    wall(k, b.wall, 0, w, from, top, holes, color);
    for (const h of holes) {
      if (!b.blind) k.box('room', w / 2, h.y, -0.3, h.w, h.h, 0.02, 0x3a4046);
      k.box('paint', w / 2, h.y - 0.05, 0.02, h.w + 0.06, 0.05, 0.1, o.metal);
      sash(k, h, { ...b.win, dress: 'plain', panes: [1, 1], guard: undefined }, r);
    }
    for (let s = 0; s <= o.storeys; s++) if (GROUND + s * each - 0.12 >= from) k.box(b.wall, w / 2, GROUND + s * each - 0.12, 0.07, w + 0.06, 0.24, 0.14, color);
    k.box('paint', w / 2, top, -0.17, w + 0.04, 0.05, 0.46, o.metal);
  } else if (isSquat(b)) {
    wall(k, b.wall, 0, w, from, top, [], color);
    k.box(b.wall, w / 2, top - 0.6, -0.2, w, 0.6, 0.36, color);
    k.moulding(b.trim, -e, w + e, top, 0.02, [[-0.42, 0], [0.06, 0], [0.09, 0.03], [0.09, 0.1], [-0.18, 0.16], [-0.45, 0.1]], b.trimColor);
    squat(k, 0, w, b, Math.round(w / GFX.squat.each), color);
  } else {
    // The same sums as the front beside it (`front.ts`), so that every line runs on round the corner.
    const parapet = b.top === 'none' ? 0.75 : 1.05;
    const eaves = top - parapet;
    const each = (eaves - GROUND - 0.25) / b.storeys;
    if (b.bays)
      for (let s = 0; s < b.storeys; s++) {
        const h = Math.min(each * 0.66, 2.35 - s * 0.22);
        const y = GROUND + 0.25 + s * each + (each - h) * 0.42;
        if (y > clear) holes.push({ x: (w - b.winW) / 2, y, w: b.winW, h });
      }
    wall(k, b.wall, 0, w, from, top, holes, color);
    k.box(b.wall, w / 2, eaves, -0.2, w, parapet, 0.36, color);
    k.moulding(b.trim, -e, w + e, top, 0.02, [[-0.42, 0], [0.06, 0], [0.09, 0.03], [0.09, 0.1], [-0.18, 0.16], [-0.45, 0.1]], b.trimColor);
    if (b.top !== 'none') cornice(k, b.trim, -e, w + e, eaves, b.trimColor, b.top, 1);
    else for (let i = 0; i < 2; i++) k.box(b.wall, w / 2, eaves - 0.1 + i * 0.15, 0.03 + i * 0.015, w, 0.075, 0.06, color);
    for (const [i, o] of holes.entries()) sash(k, o, b.grand ? grandStyle(b, i) : { ...b.win, guard: b.win.guard === true && i === 0, dress: b.win.dress === 'pediment' && i > 0 ? 'architrave' : b.win.dress }, r);
    if (b.grand && from < GROUND) grandLines(k, b, each, -e, w + e);
    if (b.lit && b.roofed !== 'air') flood(k, w, eaves, w < 2 ? [w / 2] : [w * 0.3, w * 0.7]);
    if (b.bands) for (let s = 1; s < b.storeys; s++) if (GROUND + 0.12 + s * each > from) k.moulding(b.trim, -0.03, w + 0.03, GROUND + 0.12 + s * each, 0, [[0, 0], [0.05, 0.015], [0.08, 0.05], [0.08, 0.14], [0.02, 0.19], [0, 0.19]], b.trimColor);
  }
  // Over the roof of a lower house: the wall down to it, and lead where the two meet.
  if (b.roofed) {
    if (b.above! < GROUND - 0.12) wall(k, b.wall, 0, w, b.above! - 0.1, GROUND - 0.12, [], color);
    // (Step 501: over nothing at all, a course of stone at its foot instead.)
    if (b.roofed === 'air') k.moulding(b.trim, -0.03, w + 0.03, b.above! - 0.1, 0, [[-0.1, 0], [0.09, 0], [0.09, 0.2], [0.14, 0.26], [0.14, 0.36], [0, 0.44]], b.trimColor);
    else k.box('paint', w / 2, b.above! - 0.1, 0.03, w, 0.28, 0.06, 0x6a6e74);
    return;
  }
  // Over a passage: a beam across the mouth (the bake's ceiling comes up to it).
  if (b.above !== undefined) {
    const y = b.above;
    wall(k, b.wall, 0, w, y, GROUND - 0.12, [], color);
    k.box(b.trim, w / 2, y - 0.04, -0.02, w, 0.38, 0.24, b.trimColor, 0.015);
    return;
  }
  // The foot: a window of the shop beside it, or stone with a plinth, and a window of its own if it is wide.
  if (!b.blind && b.shop.goods !== 'none' && b.shop.id !== 'side' && w >= GFX.splay.shop) return (b.shop.corner ? cornerDoor : cornerWindow)(k, w, b.shop, r);
  const low: Opening[] = w >= GFX.splay.window && b.shop.id !== 'side' && (w >= GFX.splay.shop || b.shop.goods === 'none') ? [{ x: (w - b.winW) / 2, y: 1.1, w: b.winW, h: 1.85 }] : [];
  wall(k, b.wall, 0, w, 0, GROUND, low, color);
  k.box(b.wall, w / 2, 0, 0.03, w + 0.04, 0.62, 0.1, color, 0.02);
  k.moulding(b.trim, -0.03, w + 0.03, 3.86, 0, [[0, 0], [0.06, 0.02], [0.09, 0.06], [0.09, 0.12], [0, 0.14]], b.trimColor);
  for (const o of low) sash(k, o, { ...b.win, dress: b.office ? 'plain' : lowDress(b.win.dress), guard: undefined }, r);
}
