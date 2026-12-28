import { GFX } from '../config';
import { oneShop } from './shopRuns';
import { BOARDS_PER_TILE, SHOP_ROWS, type ShopTypeId } from './shops';
import { GRAND_FASCIAS } from './tiles';
import type { NavShop } from './types';
import { VENUES_PER_TILE, VENUE_ROWS } from './venues';

type XZ = readonly [number, number];

/** The name painted on a row of a tile of fascias; null if it is no such tile. */
export function nameOn(tile: string, row: number): string | null {
  if (tile === 'fascia_grand') return GRAND_FASCIAS[row] ?? null;
  if (tile.startsWith('venue_')) return VENUE_ROWS[Number(tile.slice(6)) * VENUES_PER_TILE + row]?.name ?? null;
  if (tile.startsWith('board_')) return SHOP_ROWS[Number(tile.slice(6)) * BOARDS_PER_TILE + row]?.name ?? null;
  return null;
}

/** Step 274: and the tile and row a name is painted on (the first, if there are more). */
export function tileOf(name: string): { tile: string; row: number } | null {
  const grand = (GRAND_FASCIAS as readonly string[]).indexOf(name);
  if (grand >= 0) return { tile: 'fascia_grand', row: grand };
  const venue = VENUE_ROWS.findIndex((r) => r.name === name);
  if (venue >= 0) return { tile: `venue_${Math.floor(venue / VENUES_PER_TILE)}`, row: venue % VENUES_PER_TILE };
  const shop = SHOP_ROWS.findIndex((r) => r.name === name);
  return shop < 0 ? null : { tile: `board_${Math.floor(shop / BOARDS_PER_TILE)}`, row: shop % BOARDS_PER_TILE };
}

/** Off the wall's own line by up to this much is still on it (m); a shop counts from this much of it on. */
const [OFF, LEAST] = [0.6, 0.3];
/** An end this near a wall's own is at its corner (m); walls whose directions have more than this in common are one wall. */
const [CORNER, STRAIGHT] = [0.8, 0.9];
const CELL = 16;

/** A shop's piece of a wall: metres along it, and its awning (0 none, else which, from 1). */
export interface Along {
  from: number;
  to: number;
  type: ShopTypeId | null;
  name: string | null;
  canvas: NavShop[6];
}

/** GFX-MAP, step 101: the map's shops, as the bake laid them out. */
export class ShopUnits {
  private readonly cells = new Map<string, NavShop[]>();
  /** The bays without their shop's name (`oneShop`), worked out as the bake did. */
  private readonly quiet = new Set<NavShop>();
  constructor(shops: readonly NavShop[]) {
    for (const s of shops) {
      const key = `${Math.floor((s[0] + s[2]) / 2 / CELL)},${Math.floor((s[1] + s[3]) / 2 / CELL)}`;
      const l = this.cells.get(key);
      if (l) l.push(s);
      else this.cells.set(key, [s]);
    }
    oneShop(shops, GFX.fronts.parade.names).forEach((o, i) => !o.named && this.quiet.add(shops[i]!));
  }

  private *near(x: number, z: number, r: number): Generator<NavShop> {
    // (By their middles: half of the longest, and a bit.)
    const far = r + 6;
    for (let i = Math.floor((x - far) / CELL); i <= Math.floor((x + far) / CELL); i++)
      for (let j = Math.floor((z - far) / CELL); j <= Math.floor((z + far) / CELL); j++) yield* this.cells.get(`${i},${j}`) ?? [];
  }

  /** Step 272: the names to be read along the wall a -> b from far off, and how far along it (m) the middle of each is. */
  saying(a: XZ, b: XZ): { name: string; at: number }[] {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const out: { name: string; at: number }[] = [];
    for (const s of this.near((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l / 2)) {
      const [x0, z0, x1, z1, , name] = s;
      if (!name || this.quiet.has(s) || (x1 - x0) * ux + (z1 - z0) * uz <= 0) continue;
      const [x, z] = [(x0 + x1) / 2 - a[0], (z0 + z1) / 2 - a[1]];
      const at = x * ux + z * uz;
      if (at >= 0 && at <= l && Math.abs(z * ux - x * uz) <= OFF) out.push({ name, at });
    }
    return out.sort((p, q) => p.at - q.at);
  }

  /** The shops on the wall a -> b that face the way it does, in order. */
  along(a: XZ, b: XZ): Along[] {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const out: Along[] = [];
    for (const [x0, z0, x1, z1, type, name, canvas] of this.near((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l / 2)) {
      const [s0, s1] = [(x0 - a[0]) * ux + (z0 - a[1]) * uz, (x1 - a[0]) * ux + (z1 - a[1]) * uz];
      if (s1 <= s0 || [[x0, z0], [x1, z1]].some(([x, z]) => Math.abs((z! - a[1]) * ux - (x! - a[0]) * uz) > OFF)) continue;
      const [from, to] = [Math.max(s0, 0), Math.min(s1, l)];
      if (to - from >= LEAST) out.push({ from, to, type, name, canvas });
    }
    return out.sort((p, q) => p.from - q.from);
  }

  /**
   * What is on the wall a -> b and faces the way it does: metres of it by kind and by name, and the awning of the largest that has one (0 none, else which, from 1).
   * With `round`, a wall that has none goes with the shop that ends at one of its corners and stands at an angle to it.
   */
  on(a: XZ, b: XZ, round = false): { glass: Map<ShopTypeId, number>; boards: Map<string, number>; awning: NavShop[6] } {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const glass = new Map<ShopTypeId, number>();
    const boards = new Map<string, number>();
    let awning: NavShop[6] = 0;
    let widest = 0;
    for (const { from, to, type, name, canvas } of this.along(a, b)) {
      const share = to - from;
      if (type) glass.set(type, (glass.get(type) ?? 0) + share);
      if (name) boards.set(name, (boards.get(name) ?? 0) + share);
      if (canvas && share > widest) [awning, widest] = [canvas, share];
    }
    if (round && !glass.size && !boards.size) {
      let best: NavShop | null = null;
      let least = CORNER;
      for (const s of this.near((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l / 2)) {
        const [dx, dz] = [s[2] - s[0], s[3] - s[1]];
        // (Round one corner, not on round the next.)
        if (s[7] || Math.abs(dx * ux + dz * uz) > STRAIGHT * Math.hypot(dx, dz)) continue;
        // Its right end at our left one, or the other way about.
        const d = Math.min(Math.hypot(s[2] - a[0], s[3] - a[1]), Math.hypot(s[0] - b[0], s[1] - b[1]));
        if (d < least) [best, least] = [s, d];
      }
      if (best?.[4]) glass.set(best[4], 1);
      if (best?.[5]) boards.set(best[5], 1);
    }
    return { glass, boards, awning };
  }

  /** Is there a shop within `r` m of here? */
  at(x: number, z: number, r: number): boolean {
    for (const [x0, z0, x1, z1] of this.near(x, z, r)) {
      const [dx, dz] = [x1 - x0, z1 - z0];
      const k = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - x0 - dx * k, z - z0 - dz * k) <= r) return true;
    }
    return false;
  }
}
