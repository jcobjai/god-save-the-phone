import type { GameEvent } from './events';
import type { PhoneTier } from './carry';

/** What a ride amounted to, for the result screen (FB-1211-11). Fed from the same events the HUD hears. */
export interface RunStats {
  taken: number;
  banked: number;
  best: { gain: number; tier: PhoneTier } | null;
  longest: number;
  topStars: number;
  busts: number;
  /** How the last bust or hospital trip came about. */
  lastBust: Extract<GameEvent, { type: 'busted' }> | null;
}

export function newRunStats(): RunStats {
  return { taken: 0, banked: 0, best: null, longest: 0, topStars: 0, busts: 0, lastBust: null };
}

export function recordRun(s: RunStats, e: GameEvent): void {
  switch (e.type) {
    case 'snatch':
      s.taken++;
      s.longest = Math.max(s.longest, e.combo);
      if (!s.best || e.gain > s.best.gain) s.best = { gain: e.gain, tier: e.tier };
      break;
    case 'banked':
      s.banked += e.cash;
      break;
    case 'wanted_changed':
      s.topStars = Math.max(s.topStars, e.stars);
      break;
    case 'busted':
      s.busts++;
      s.lastBust = e;
      break;
    default:
      break;
  }
}
