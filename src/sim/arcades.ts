import { ARCADE } from '../config';
import type { NavVenue } from '../map/types';

export interface Passage {
  from: NavVenue;
  to: NavVenue;
  /** Seconds left inside. */
  left: number;
  speed: number;
}

/** The arcade door being ridden into, if any: close, moving, and pointed at it. */
export function arcadeEntry(doors: readonly NavVenue[], x: number, z: number, heading: number, speed: number): NavVenue | null {
  if (speed < ARCADE.minSpeed) return null;
  for (const d of doors) {
    if (Math.hypot(d.x - x, d.z - z) > ARCADE.radius) continue;
    // The front faces out along d.h, so going in is the other way.
    if (-Math.cos(heading - d.h) > ARCADE.facing) return d;
  }
  return null;
}

/** Seconds spent inside, from how far it is through the block. */
export function passageTime(from: NavVenue, to: NavVenue, speed: number): number {
  return Math.min(ARCADE.maxTime, Math.max(ARCADE.minTime, Math.hypot(from.x - to.x, from.z - to.z) / Math.max(speed, 4)));
}
