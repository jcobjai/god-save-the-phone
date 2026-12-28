import { CARRY, HEALTH } from '../config';

/** Rider condition. Pure rules: damage in, a word and a speed scale out. */
export type HurtCause = 'traffic' | 'hero' | 'patrol' | 'dog' | 'wall';

export interface ConditionState {
  value: number;
  /** Seconds spent resting. */
  still: number;
}

export function createCondition(start: number = HEALTH.max): ConditionState {
  return { value: start, still: 0 };
}

export function damageFor(cause: HurtCause, speed: number): number {
  const d = HEALTH.damage;
  if (cause !== 'traffic') return d[cause];
  const over = Math.max(0, speed - CARRY.knockSpeed);
  return Math.min(d.trafficMax, d.traffic + d.trafficPerMs * over);
}

/** True when the rider reaches 0. */
export function hurt(c: ConditionState, amount: number): boolean {
  c.value = Math.max(0, c.value - amount);
  return c.value <= 0;
}

/** Returns the amount actually healed. */
export function heal(c: ConditionState, amount: number): number {
  const before = c.value;
  c.value = Math.min(HEALTH.max, c.value + amount);
  return c.value - before;
}

export function rest(c: ConditionState, dt: number, resting: boolean): void {
  if (!resting) { c.still = 0; return; }
  const was = c.still;
  c.still += dt;
  if (c.value >= HEALTH.rest.cap) return;
  const healing = c.still - Math.max(was, HEALTH.rest.after);
  if (healing <= 0) return;
  c.value = Math.min(HEALTH.rest.cap, c.value + healing * HEALTH.rest.rate);
}

export function conditionWord(value: number): 'Fine' | 'Bruised' | 'Battered' | 'Critical' {
  const [fine, bruised, battered] = HEALTH.words;
  if (value >= fine) return 'Fine';
  if (value >= bruised) return 'Bruised';
  if (value >= battered) return 'Battered';
  return 'Critical';
}

export function conditionSpeedScale(value: number): number {
  return value < HEALTH.low.below ? HEALTH.low.speedScale : 1;
}

/** Fine for being downed: a share of cash, rounded down, capped, never more than cash. */
export function fineFor(cash: number): number {
  return Math.min(Math.max(0, cash), Math.floor(Math.min(HEALTH.fine.max, cash * HEALTH.fine.share)));
}
