import { CARRY, SCORE } from '../config';
import { type Phone, type PhoneTier, bagValue, haulBonus } from './carry';

/** Score, combo and haul. Pure data + rules, no engine types. */
export interface ScoreState {
  /** Cash banked this run. */
  score: number;
  /** Current multiplier (0 = no combo running). */
  combo: number;
  /** Seconds left to extend the combo. */
  comboTimer: number;
  bestCombo: number;
  /** Multiplier paid on the last phone, and the length of the current combo window. */
  frenzy: number;
  comboSpan: number;
  /** Phones in the bag: lost if busted or knocked off, worth nothing until stashed or sold. */
  bag: Phone[];
  /** How many that is. */
  phonesHeld: number;
  /** Phones taken this session. */
  phonesSnatched: number;
  lastSnatch: { x: number; z: number } | null;
}

export type ScoreRules = typeof SCORE;

export function createScore(): ScoreState {
  return { score: 0, combo: 0, comboTimer: 0, bestCombo: 0, frenzy: 1, comboSpan: 1, bag: [], phonesHeld: 0, phonesSnatched: 0, lastSnatch: null };
}

/** Value multiplier for the `combo`-th phone of a run: 2x at three, 3x at five, 4x at eight, capped lower as it gets serious. */
export function frenzy(combo: number, stars: number, rules: ScoreRules = SCORE): number {
  const step = rules.frenzy[Math.max(0, Math.min(combo, rules.frenzy.length) - 1)]!;
  return Math.min(step, rules.frenzyCap[Math.min(stars, rules.frenzyCap.length - 1)]!);
}

export function comboWindow(stars: number, rules: ScoreRules = SCORE): number {
  return rules.comboWindow[Math.min(stars, rules.comboWindow.length - 1)]!;
}

/** A successful snatch: extends (or starts) the run and puts a phone worth `tier x frenzy` in the bag. Returns its value. */
export function registerSnatch(s: ScoreState, x: number, z: number, tier: PhoneTier = 'standard', stars = 0, rules: ScoreRules = SCORE, bonus = 0): number {
  s.combo = s.comboTimer > 0 ? Math.min(s.combo + 1, rules.comboMax) : 1;
  s.comboTimer = s.comboSpan = comboWindow(stars, rules);
  s.bestCombo = Math.max(s.bestCombo, s.combo);
  s.frenzy = frenzy(s.combo, stars, rules);
  const value = Math.round(CARRY.tiers[tier].value * s.frenzy * (1 + bonus));
  s.bag.push({ tier, value });
  s.phonesHeld = s.bag.length;
  s.phonesSnatched++;
  s.lastSnatch = { x, z };
  return value;
}

/** Many Hands: one more in the same grab, for what the first was worth by its tier. The combo is not a link longer for it. */
export function alsoTake(s: ScoreState, tier: PhoneTier): number {
  const value = Math.round(CARRY.tiers[tier].value * s.frenzy);
  s.bag.push({ tier, value });
  s.phonesHeld = s.bag.length;
  s.phonesSnatched++;
  return value;
}

/** Turn the bag into banked cash. `pay` may price phones differently (shops). */
export function bankBag(s: ScoreState, pay: (p: Phone) => number = (p) => p.value): { phones: number; cash: number; bonus: number } {
  let worth = 0;
  for (const p of s.bag) worth += Math.round(pay(p));
  const phones = s.bag.length;
  const bonus = haulBonus(phones);
  const cash = Math.round(worth * (1 + bonus));
  s.score += cash;
  emptyBag(s);
  return { phones, cash, bonus };
}

/** Confiscated or spilled. Returns what was lost. */
export function loseBag(s: ScoreState): { phones: number; value: number } {
  const lost = { phones: s.bag.length, value: bagValue(s.bag) };
  emptyBag(s);
  return lost;
}

/** Off a stunt: half of it, rounded up, the last ones in. */
export function dropHalf(s: ScoreState): Phone[] {
  const out = s.bag.splice(Math.floor(s.bag.length / 2));
  s.phonesHeld = s.bag.length;
  return out;
}

/** VERSUS: up to `n` phones, off the top. */
export function takeOut(s: ScoreState, n: number): Phone[] {
  const out = s.bag.splice(Math.max(0, s.bag.length - n));
  s.phonesHeld = s.bag.length;
  return out;
}

/** Picked up again: back in the bag for what it was worth, and not counted twice. */
export function putBack(s: ScoreState, phones: readonly Phone[]): void {
  s.bag.push(...phones);
  s.phonesHeld = s.bag.length;
}

/** Somebody takes one phone back: the last one in, as it is on top. */
export function losePhone(s: ScoreState): Phone | null {
  const p = s.bag.pop() ?? null;
  s.phonesHeld = s.bag.length;
  return p;
}

function emptyBag(s: ScoreState): void {
  s.bag.length = 0;
  s.phonesHeld = 0;
}

export function tickScore(s: ScoreState, dt: number): void {
  if (s.comboTimer <= 0) return;
  s.comboTimer = Math.max(0, s.comboTimer - dt);
  if (s.comboTimer === 0) s.combo = 0;
}

/** Hitting someone, fumbling, or getting busted ends the run of snatches. */
export function breakCombo(s: ScoreState): void {
  s.combo = 0;
  s.comboTimer = 0;
}
