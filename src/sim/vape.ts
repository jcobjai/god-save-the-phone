import { SHOPS } from '../config';

/** One puff: a mild buff, then a coughing fit that costs more than it gave. No chaining. */
export interface VapeState {
  phase: 'none' | 'buff' | 'cough';
  left: number;
  /** Until the next cough is heard. */
  next: number;
}

export function createVape(): VapeState {
  return { phase: 'none', left: 0, next: 0 };
}

export function canPuff(v: VapeState, stock: number): boolean {
  return stock > 0 && v.phase === 'none';
}

export function puff(v: VapeState): void {
  v.phase = 'buff';
  v.left = SHOPS.vape.buff.time;
}

/** Advance. Returns 'cough' each time there is something to hear, 'clear' when it is over. */
export function tickVape(v: VapeState, dt: number): 'none' | 'cough' | 'clear' {
  if (v.phase === 'none') return 'none';
  v.left -= dt;
  if (v.phase === 'buff') {
    if (v.left > 0) return 'none';
    v.phase = 'cough';
    v.left = SHOPS.vape.cough.time;
    v.next = SHOPS.vape.coughEvery;
    return 'cough';
  }
  if (v.left <= 0) {
    v.phase = 'none';
    return 'clear';
  }
  v.next -= dt;
  if (v.next > 0) return 'none';
  v.next = SHOPS.vape.coughEvery;
  return 'cough';
}

export function vapeScales(v: VapeState): { speed: number; accel: number } {
  if (v.phase === 'buff') return SHOPS.vape.buff;
  if (v.phase === 'cough') return SHOPS.vape.cough;
  return NORMAL;
}

const NORMAL = { speed: 1, accel: 1 } as const;
