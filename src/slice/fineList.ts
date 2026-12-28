import { GFX } from '../config';

/** Which of Dressing's props have a fine model in slice/props.ts (kept apart so Game need not load the slice to know). */
export const FINE_PROPS: ReadonlySet<string> = new Set(['rail', 'rail_end', 'works_tent', 'works_heap', 'phone_box', 'station', 'street_board', 'lamp', 'bollard', 'bench', 'bin', 'aboard', 'post_box', 'belisha', 'signal', 'bike_rack', 'bus_stop', 'keepleft', 'edge_sign', 'cut_sign', 'ride_sign', 'tree', 'planter', 'fingerpost', 'wheelie', 'sacks', 'cartons', 'castoff', 'table', 'barrel', 'stand_blooms', 'stand_fruit', 'stand_books', 'stand_cards', 'stand_sleeves', 'drop_kegs', 'drop_crates', 'hire_bike', 'hire_down', 'cabinet', 'bay_plate', 'no_wait', 'no_stop', 'no_entry', 'one_way', 'pay_post', 'pedicab_plum', 'pedicab_spots', 'pedicab_mint', 'passage_lamp', 'garden_lamp', 'wall_lamp']);

/** What Dressing stands down near the camera: the props above, and the ride shops' rows outside (`slice/parked.ts`, which are not props). */
export const FINE_NEAR: ReadonlySet<string> = new Set([...FINE_PROPS, 'ride']);

/**
 * GFX-MAP: where the near model of a prop gives way to the far one, by distance from the lens (m): the near model dissolves
 * out from `from` to `to` and the far one in over the same pixels; inside `hide` the far one is dropped whole.
 */
export function fineBand(p: { reach: number; step: number; fade: readonly [number, number]; size: number }): { from: number; to: number; hide: number } {
  const [from, to] = p.fade;
  const hide = from - p.size - p.step;
  // Past this the near model may already have been taken away, which would be seen as a pop.
  if (to + p.size + p.step > p.reach || to <= from || hide <= 0) throw new Error(`fineBand: fade ${from} to ${to} does not fit inside reach ${p.reach}`);
  return { from, to, hide };
}

/** How far out on the ground far models are dropped whole, for a camera `height` m above it: within `hide` m of the lens. */
export const hideRadius = (hide: number, height: number): number => Math.sqrt(Math.max(0, hide * hide - height * height));

/** GFX-MAP, step 23: which of `n` plantings the planter standing at (x, z) has: the same one every time, mixed along a street. */
export function plantingOf(x: number, z: number, n: number): number {
  const h = Math.sin(Math.round(x * 4) * 12.9898 + Math.round(z * 4) * 78.233) * 43758.5453;
  return Math.floor((h - Math.floor(h)) * n) % n;
}

/** GFX-MAP, step 25: how high the hedge of planting `i` stands (m): the top of its biggest clump, which the far model is cut to. */
export function hedgeTop(i: number): number {
  const P = GFX.furniture.planter;
  const size = P.plantings[i]!.size;
  return Math.max(...P.clumps.map(([, , r]) => P.height + r! * size * 1.4));
}

/** GFX-MAP, step 38: the flowers of planting `i`, in the planter's own frame: along the front edge and a few at the back. Both models draw these. */
export function flowerSpots(i: number): { x: number; y: number; z: number; r: number; color: number }[] {
  const P = GFX.furniture.planter;
  const petals = P.plantings[i]!.petals;
  const out: { x: number; y: number; z: number; r: number; color: number }[] = [];
  for (let q = 0; q < P.flowers; q++) {
    const t = (q + 0.5) / P.flowers;
    const back = q % 4 === 3;
    out.push({
      x: (t - 0.5) * (P.length - 0.3) + 0.03 * Math.sin(q * 5.3),
      y: P.height - 0.02 + 0.05 * Math.abs(Math.sin(q * 1.9)),
      z: (back ? 1 : -1) * (P.depth / 2 - 0.1) + 0.02 * Math.sin(q * 3.1),
      r: 0.03 + 0.008 * Math.abs(Math.sin(q * 7.7)),
      color: P.petals[petals[q % petals.length]!]!,
    });
  }
  return out;
}

/** GFX-MAP, step 39: the clipped hedge of planting `i`, clump by clump, in the planter's own frame (m). Both models draw these. */
export function hedgeClumps(i: number): { x: number; z: number; r: number; y: number; foot: number; top: number; tone: number }[] {
  const P = GFX.furniture.planter;
  const planting = P.plantings[i]!;
  return P.clumps.map(([x, z, r0, tone]) => {
    const r = r0! * planting.size;
    // A ball of radius r squashed to 0.85 high, its middle r * 0.55 above the box.
    const y = P.height + r * 0.55;
    return { x: x! * planting.mirror, z: z!, r, y, foot: y - r * 0.85, top: y + r * 0.85, tone: tone! * planting.leaf };
  });
}

/** The four boards of a finger post, top to bottom: what each says, and which way it points (radians about the post). */
export const FINGERS: readonly { name: string; turn: number; y: number }[] = ['SOHO SQUARE', 'CIRCUS', 'THEATRES', 'MARKET'].map((name, i) => ({ name, turn: i * 1.4 + 0.4, y: GFX.furniture.finger.top - i * GFX.furniture.finger.step }));
