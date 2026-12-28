import type { VehicleId } from '../config';

/** What a ride shop has lined up outside, and how far along its front each stands (m from the door). */
export const PARKED: readonly { id: VehicleId; off: number }[] = [
  { id: 'scooter', off: -3.3 },
  { id: 'ebike', off: -1.9 },
  { id: 'motorbike', off: 2.2 },
];
/** Off the wall (m), and turned from square to it (radians). */
const OUT = 0.15;
const TURN = 0.5;

export interface ParkedSpot {
  id: VehicleId;
  /** Which venue (its place in the list given). */
  shop: number;
  x: number;
  z: number;
  /** Heading: the shop's, and a little more. */
  turn: number;
}

/** Where every parked ride stands: the far models (`Dressing.ts`) and the detailed ones (`slice/parked.ts`) both ask here. */
export function parkedSpots(venues: readonly { kind: string; x: number; z: number; h: number }[]): ParkedSpot[] {
  const out: ParkedSpot[] = [];
  venues.forEach((v, shop) => {
    if (v.kind !== 'bikes') return;
    for (const { id, off } of PARKED) out.push({ id, shop, x: v.x + Math.cos(v.h) * off - Math.sin(v.h) * OUT, z: v.z + Math.sin(v.h) * off + Math.cos(v.h) * OUT, turn: v.h + TURN });
  });
  return out;
}

/** Where a side stand's foot is, `out` m from the middle of the ride, for it to rest on the ground when the ride leans `lean` radians that way: [x, y] in the ride's own upright frame. */
export function standFoot(out: number, lean: number): [number, number] {
  return [out, out * Math.tan(lean)];
}
