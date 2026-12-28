import { SHOP_ROWS, type ShopTypeId } from '../map/shops';
import { VENUE_ROWS, isArcade, venueTiles } from '../map/venues';

/**
 * GFX-MAP, step 88: what a front's shop is, from the tiles the map put on it: how much of each kind's glass, and how much
 * of each board. A front can have parts of two shops on it, and the kind and the name were read apart. The board decides:
 * the game's own venues first, then the one that goes with most of the glass, then the largest; and the kind is the board's.
 */
export function readShop(glass: ReadonlyMap<ShopTypeId, number>, boards: ReadonlyMap<string, number>): { type: ShopTypeId | null; name: string | null } {
  const most = [...glass].sort((p, q) => q[1] - p[1])[0]?.[0] ?? null;
  let best: { type: ShopTypeId | null; name: string } | null = null;
  let score = -1;
  for (const [name, n] of boards) {
    const venue = VENUE_ROWS.some((v) => v.name === name);
    const type = (venue ? venueTiles(name).type : SHOP_ROWS.find((q) => q.name === name)?.type) ?? null;
    const s = (venue ? 2e6 : type && type === most ? 1e6 : 0) + n;
    if (s > score) [best, score] = [{ type, name }, s];
  }
  // (Step 166) An arcade is no shop, and has not its neighbour's glass.
  if (best && isArcade(best.name)) return { type: null, name: best.name };
  return { type: best?.type ?? most, name: best?.name ?? null };
}
