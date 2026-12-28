import { LESSONS } from '../config';
import type { Device } from '../core/device';
import type { GameEvent } from '../sim/events';
import type { LessonId } from '../sim/profile';

/**
 * FB-1211-7: the first rides teach by doing. Each lesson is said when it is about to be useful (a phone in reach, a
 * heavy bag, the first star) and is ticked off, for good, when the player does the thing. How to play stays as the
 * reference. View only: it reads what the HUD already knows and the events, and decides nothing in the sim.
 */
export type { LessonId } from '../sim/profile';

export interface LessonView {
  /** Seconds since going on air. */
  airTime: number;
  /** Someone in reach of the arm. */
  inReach: boolean;
  phones: number;
  stars: number;
  /** An Anadroid in the bag to throw. */
  canThrow: boolean;
  /** Things in hand (ITEMS). */
  items: number;
}

export interface Lesson {
  id: LessonId;
  text: string;
  /** Said at once over the commentary (the chase is on), rather than waiting for quiet as advice does. */
  urgent: boolean;
}

const TEXT: Record<LessonId, string> = {
  snatch: 'The diamonds are people on their phones. Ride up beside one and press E (pad RB) as you pass.',
  double: 'Two diamonds side by side: press E twice, quickly, and take both.',
  bank: 'Phones in the bag are not money yet. Follow the £ on the radar to a stash and hold F (pad LB) to bank them.',
  escape: 'You are wanted. Get out of sight and stay out of it: the stars go once the Patrol has lost you. Alleys and the Deep Line help.',
  stunt: 'Tap Space (pad B) to hop. Hold it to put the front wheel in the air, and mind how far. Phones are worth more on one wheel.',
  throw: 'Press X (pad D-pad down) to throw an Anadroid. Officers stop to pick it up.',
  item: 'Things lie in the road, gold on the radar. Ride over one, then press X (pad D-pad down) to use it. Once each, two at most.',
};

/** MOBILE: the same, where the button is on the screen and has its name on it. */
const BY_HAND: Partial<Record<LessonId, string>> = {
  snatch: 'The diamonds are people on their phones. Ride up beside one and tap Take as you pass.',
  double: 'Two diamonds side by side: tap Take twice, quickly, and take both.',
  bank: 'Phones in the bag are not money yet. Follow the £ on the radar to a stash, pull a finger back to stop, and hold the button.',
  stunt: 'Tap Stunt to hop. Hold it to put the front wheel in the air, and mind how far. Phones are worth more on one wheel.',
  throw: 'Tap Throw to throw an Anadroid. Officers stop to pick it up.',
  item: 'Things lie in the road, gold on the radar. Ride over one, then tap its picture to use it. Once each, two at most.',
};

export class Lessons {
  private readonly said = new Set<LessonId>();

  constructor(private readonly done: Set<string>, private readonly device: Device = 'keys') {}

  /** A new ride: anything not yet done may be said again. */
  reset(): void {
    this.said.clear();
  }

  isDone(id: LessonId): boolean {
    return this.done.has(id);
  }

  /** The lesson worth saying now, if any; it is then not said again this ride. */
  next(v: LessonView): Lesson | null {
    const pick = (id: LessonId, when: boolean, urgent = false): Lesson | null => {
      if (!when || this.done.has(id) || this.said.has(id)) return null;
      this.said.add(id);
      return { id, text: (this.device === 'touch' ? BY_HAND[id] : undefined) ?? TEXT[id], urgent };
    };
    return (
      pick('escape', v.stars > 0, true) ??
      pick('throw', v.stars > 0 && v.canThrow && v.items === 0 && this.done.has('escape'), true) ??
      pick('item', v.items > 0) ??
      pick('snatch', v.stars === 0 && v.airTime > LESSONS.after) ??
      pick('bank', v.stars === 0 && v.phones >= LESSONS.bankAt && this.done.has('snatch')) ??
      pick('double', v.stars === 0 && v.inReach && this.done.has('snatch') && this.done.has('bank')) ??
      pick('stunt', v.stars === 0 && !v.inReach && v.airTime > LESSONS.stuntAfter && this.done.has('snatch'))
    );
  }

  /** What the player did; returns the lessons just learnt, to be saved (a double is a snatch too). */
  learn(e: GameEvent): LessonId[] {
    const ids: LessonId[] =
      e.type === 'snatch' ? (e.double ? ['snatch', 'double'] : ['snatch'])
      : e.type === 'banked' ? ['bank']
      : e.type === 'escaped' ? ['escape']
      : e.type === 'thrown' ? ['throw']
      : e.type === 'item_used' ? ['item']
      : e.type === 'hop' || e.type === 'wheelie' ? ['stunt']
      : [];
    const fresh = ids.filter((id) => !this.done.has(id));
    for (const id of fresh) this.done.add(id);
    return fresh;
  }
}
