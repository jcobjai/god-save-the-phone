import { CITY_DETAIL } from '../../src/config';
import { GROUND, KERB } from '../../src/map/frontGrid';
import type { Prism } from './buildings';
import { sharedArea } from './clip';

/**
 * GFX-MAP, step 281: storeys mapped "from the first floor up" begin at 3 m, a storey of the map's reckoning, and the
 * streets' ground storeys are taller, with the shop's board at the top of them: it was behind the wall above. They begin
 * where the ground storey ends, unless what they stand on is lower than that. Returns how many were moved.
 */
export function clearShops(prisms: readonly Prism[]): number {
  const R = CITY_DETAIL.raised;
  const top = KERB + GROUND;
  let n = 0;
  for (const p of prisms) {
    if (p.y0 < R.from || p.y0 >= top || p.y1 < top + R.least) continue;
    if (prisms.some((q) => q !== p && q.y0 < R.from && q.y1 > p.y0 - R.gap && q.y1 < top && sharedArea(p.outer, q.outer) > R.share)) continue;
    p.y0 = top;
    n++;
  }
  return n;
}
