import { SNATCH } from '../config';

/** The bits of a pedestrian the snatch rules care about. */
export interface SnatchCandidate {
  active: boolean;
  state: string;
  x: number;
  z: number;
}

/** Only someone actively using a phone, within reach, can be snatched from. */
export function canSnatch(ped: SnatchCandidate, bikeX: number, bikeZ: number, range: number = SNATCH.range): boolean {
  if (!ped.active || ped.state !== 'using_phone') return false;
  const dx = ped.x - bikeX;
  const dz = ped.z - bikeZ;
  return dx * dx + dz * dz <= range * range;
}

/** Index of the nearest valid target, or -1. */
export function findSnatchTarget(peds: readonly SnatchCandidate[], bikeX: number, bikeZ: number, range: number = SNATCH.range): number {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i]!;
    if (!canSnatch(p, bikeX, bikeZ, range)) continue;
    const d = (p.x - bikeX) ** 2 + (p.z - bikeZ) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** How far the arm reaches at this speed. */
export function reachAt(speed: number): number {
  return SNATCH.range + Math.min(SNATCH.reachMax, Math.abs(speed) * SNATCH.reachPerSpeed);
}

/** Taken in passing, at speed. */
export function isFlying(speed: number): boolean {
  return Math.abs(speed) >= SNATCH.flying.from;
}
