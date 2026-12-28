import { GFX } from '../config';

/**
 * GFX-MAP, step 250: how a street front is divided, for all three who draw it: the bake (from far off), `farFaces.ts` (over what
 * the bake left blank) and the rebuilt front near by. The bake went by its own sums (a shop a metre lower or not, other storeys,
 * windows half as wide again apart), so as one rode up every name and every window was seen twice, one a little under the other.
 */

/** Over the road, where fronts stand (m). */
export const KERB = 0.14;
/** Over the kerb (m): where the upper floors begin, and the foot of a shop's name. */
export const GROUND = 3.98;
export const NAME = 3.1;

const office = (family: string): boolean => family === 'glass' || family === 'concrete';

/** Rows of windows over the shop, of a front `h` m high over the road, parapet and all. */
export function storeysOver(family: string, h: number): number {
  const O = GFX.office;
  if (office(family)) return Math.max(1, Math.min(O.most, Math.floor((h - KERB - 0.75 - GROUND) / O.storey)));
  return Math.max(1, Math.min(6, Math.floor((h - KERB - 4.6) / 3.05)));
}
/** Windows in a row, on `w` m of front. */
export function baysAlong(family: string, w: number): number {
  const O = GFX.office;
  if (office(family)) return Math.max(1, Math.round((w - 0.6) / O.bay[family === 'glass' ? 'curtain' : 'frame']));
  return Math.max(1, Math.round((w - 0.9) / 1.75));
}
/** The same, in bays of the painted wall: a bay of curtain wall has two or four panes in its picture. */
export const paintedBays = (family: string, w: number): number => (family === 'glass' ? Math.max(1, Math.round(baysAlong(family, w) / 2)) : baysAlong(family, w));
