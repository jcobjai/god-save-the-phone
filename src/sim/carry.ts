import { CARRY } from '../config';
import type { Rng } from '../core/rng';

export type PhoneTier = 'battered' | 'standard' | 'flagship';

export interface Phone {
  tier: PhoneTier;
  /** What a stash pays for it (tier value times the combo it was taken on). */
  value: number;
}

/** Weighted roll for the phone someone is holding. */
export function rollTier(rng: Rng): PhoneTier {
  let r = rng.next();
  for (const t of ['battered', 'standard', 'flagship'] as const) {
    r -= CARRY.tiers[t].weight;
    if (r < 0) return t;
  }
  return 'standard';
}

export function bagValue(bag: readonly Phone[]): number {
  let n = 0;
  for (const p of bag) n += p.value;
  return n;
}

/** A bulging bag gets noticed: witnesses see a snatch from further off. */
export function profileScale(held: number): number {
  return Math.min(CARRY.profileMax, 1 + Math.max(0, held - CARRY.noticed + 1) * CARRY.profilePerPhone);
}

export function isHeavy(held: number): boolean {
  return held >= CARRY.heavy;
}

/** Speed multiplier for the weight of it. */
export function bagSpeed(held: number): number {
  return Math.max(CARRY.heavyMin, 1 - Math.max(0, held - CARRY.heavy + 1) * CARRY.heavyPerPhone);
}

/** Extra paid for bringing a big haul in at once (0.2 = a fifth more). */
export function haulBonus(held: number): number {
  return Math.min(CARRY.bonusMax, Math.max(0, held - CARRY.bonusFrom + 1) * CARRY.bonusPerPhone);
}
