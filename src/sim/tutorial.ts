import { TUTORIAL } from '../config';
import type { GameEvent } from './events';

/** TUTORIAL (D-038): what there is to learn, in this order. */
export type PartId = 'ride' | 'boost' | 'snatch' | 'double' | 'stash' | 'hop' | 'wheelie' | 'item' | 'throw' | 'escape';
export const PARTS: readonly PartId[] = ['ride', 'boost', 'snatch', 'double', 'stash', 'hop', 'wheelie', 'item', 'throw', 'escape'];
/** The Patrol is there for these two. */
const CHASED: readonly PartId[] = ['throw', 'escape'];

export interface Tutorial {
  /** Index into `PARTS`; their number, once it is over. */
  at: number;
  /** Still to be shown and explained: nothing counts until `begin`. */
  brief: boolean;
  /** Seconds left of "Done", before the next part. */
  rest: number;
  /** Seconds since this part came up, and since it was explained. */
  waited: number;
  /** Metres ridden, and seconds of boost, in this part. */
  ridden: number;
  boosted: number;
  /** What this part wants and the rider has not got: a phone to stash, a thing to use. */
  lacking: boolean;
  /** Something is held that would do something here. */
  ready: boolean;
  /** Seconds since there was last a star, in the parts that need one. */
  quiet: number;
  /** This part has only just come up (whoever sets the scene for it puts this down). */
  fresh: boolean;
}

/** What a part needs to know about the ride each tick. */
export interface PartFacts {
  events: readonly GameEvent[];
  speed: number;
  boosting: boolean;
  phones: number;
  /** Street items held, and whether X would do something with one here. */
  items: number;
  ready: boolean;
  stars: number;
}

const partAt = (at: number): Tutorial => ({ at, brief: true, rest: 0, waited: 0, ridden: 0, boosted: 0, lacking: false, ready: false, quiet: TUTORIAL.again, fresh: true });

export const newTutorial = (): Tutorial => partAt(0);

export const partOf = (r: Tutorial): PartId | null => PARTS[r.at] ?? null;

/** Whether this event is what the part asks for. */
function shows(e: GameEvent, part: PartId): boolean {
  switch (part) {
    case 'snatch': return e.type === 'snatch';
    case 'double': return e.type === 'snatch' && e.double === true;
    case 'stash': return e.type === 'banked';
    case 'item': return e.type === 'item_used';
    case 'throw': return e.type === 'thrown';
    case 'escape': return e.type === 'escaped';
    default: return e.type === part;
  }
}

/** It has been explained: over to the rider. */
export function begin(r: Tutorial): void {
  r.brief = false;
  r.waited = 0;
}

function lack(r: Tutorial, f: PartFacts): void {
  const part = partOf(r);
  r.lacking = part === 'stash' ? f.phones === 0 : part === 'item' && f.items === 0;
}

/** One tick. Returns the part just done, if any. */
export function tickTutorial(r: Tutorial, dt: number, f: PartFacts): PartId | null {
  const part = partOf(r);
  if (part === null) return null;
  if (r.rest > 0) {
    r.rest -= dt;
    if (r.rest > 0) return null;
    Object.assign(r, partAt(r.at + 1));
    lack(r, f);
    return null;
  }
  r.waited += dt;
  r.quiet = f.stars > 0 ? 0 : r.quiet + dt;
  r.ready = f.ready;
  lack(r, f);
  if (r.brief) return null;
  r.ridden += Math.abs(f.speed) * dt;
  if (f.boosting) r.boosted += dt;
  const done = part === 'ride' ? r.ridden >= TUTORIAL.ride : part === 'boost' ? r.boosted >= TUTORIAL.boost : f.events.some((e) => shows(e, part));
  if (!done) return null;
  r.rest = TUTORIAL.rest;
  return part;
}

/** The Patrol is wanted and is not there: at the start of its parts, or a while after an arrest. */
export function wantsPatrol(r: Tutorial): boolean {
  const part = partOf(r);
  return part !== null && CHASED.includes(part) && r.rest <= 0 && r.quiet >= TUTORIAL.again;
}

/** Leave this part out. */
export function skipPart(r: Tutorial): void {
  if (partOf(r) !== null) Object.assign(r, partAt(r.at + 1));
}
