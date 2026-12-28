import { STASH_FLOW } from '../config';
import type { StashPoint } from './stash';

/** Which stashes are shut for stocktake or watched, by index into the stash list, on the stash clock (seconds). */
export interface StashFlow {
  closedUntil: Float64Array;
  sweptUntil: Float64Array;
  /** The stash used last (-1: none yet). */
  last: number;
}

/** What the radar needs to draw stashes: the flow, the stash clock, and the nearest open one. Updated in place each tick. */
export interface StashRadar {
  flow: StashFlow;
  now: number;
  nearest: number;
  /** The Patrol's stars: a watch only costs heat, and so only shows, while above zero. */
  stars: number;
}

export function createFlow(n: number): StashFlow {
  return { closedUntil: new Float64Array(n), sweptUntil: new Float64Array(n), last: -1 };
}

export function resetFlow(f: StashFlow): void {
  f.closedUntil.fill(0);
  f.sweptUntil.fill(0);
  f.last = -1;
}

export function isOpen(f: StashFlow, i: number, now: number): boolean {
  return now >= f.closedUntil[i]!;
}

export function isSwept(f: StashFlow, i: number, now: number): boolean {
  return now >= f.closedUntil[i]! && now < f.sweptUntil[i]!;
}

/** Put the bag away at stash `i`: it closes, and at enough stars it is watched for a while once it reopens (only the last one used is). Using one that is already watched costs heat. */
export function useStashAt(f: StashFlow, i: number, now: number, stars: number): { heat: number } {
  const heat = isSwept(f, i, now) ? STASH_FLOW.sweptHeat : 0;
  f.closedUntil[i] = now + STASH_FLOW.closed;
  // Only the last stash used is being looked at, and only from when it reopens.
  if (f.last >= 0) f.sweptUntil[f.last] = 0;
  if (stars >= STASH_FLOW.sweepStars) f.sweptUntil[i] = f.closedUntil[i]! + STASH_FLOW.swept;
  f.last = i;
  return { heat };
}

/** The nearest stash that is open and has a back room to use (-1: every one is shut). */
export function nearestOpen(f: StashFlow, stashes: readonly StashPoint[], x: number, z: number, now: number): number {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < stashes.length; i++) {
    const s = stashes[i]!;
    if (s.kind === 'repair' || !isOpen(f, i, now)) continue;
    const d = (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

const POINTS = ['NORTH', 'NORTH-EAST', 'EAST', 'SOUTH-EAST', 'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST'] as const;

/** Which way, as a word. North is -z, as on the radar with the player facing heading 0. */
export function compass(dx: number, dz: number): string {
  const a = Math.atan2(dx, -dz);
  return POINTS[(Math.round(a / (Math.PI / 4)) + 8) % 8]!;
}
