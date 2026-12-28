import { MISSION, TUTORIAL, VERSUS } from '../config';
import { type PartFacts, type Tutorial, newTutorial, partOf, tickTutorial } from './tutorial';

export type MissionId = 'tutorial' | 'free' | 'versus';

export interface MissionDef {
  id: MissionId;
  title: string;
  brief: string;
  /** Index into nav.json spawns. */
  spawn: number;
  /** Seconds allowed, or 0 for no limit. */
  timeLimit: number;
  /** Starts with the golden hour (the modes that are not about being chased). */
  golden: boolean;
  /** On air at this hour: the running order shows it and the clock is set to it (FB-1211-14). */
  hour: number;
}

export const MISSIONS: readonly MissionDef[] = [
  { id: 'tutorial', title: 'TUTORIAL', brief: 'Ten things to do, one at a time, each shown first. No clock.', spawn: 0, timeLimit: 0, golden: true, hour: TUTORIAL.hour },
  { id: 'free', title: 'FREE ROAM', brief: 'No clock. Snatch, stash, spend. Banked cash, your ride and your upgrades are kept.', spawn: 0, timeLimit: 0, golden: true, hour: MISSION.freeHour },
  { id: 'versus', title: 'VERSUS', brief: `One to three rivals, ${Math.floor(VERSUS.time / 60)} minutes ${VERSUS.time % 60}, a few streets. Most phones wins. Knock the others off.`, spawn: 0, timeLimit: VERSUS.time, golden: false, hour: VERSUS.hour },
];

/** The running order proper, Free Roam first: everything but the tutorial. */
export const PROGRAMMES: readonly MissionDef[] = MISSIONS.filter((m) => m.id !== 'tutorial');

export function missionDef(id: MissionId): MissionDef {
  return MISSIONS.find((m) => m.id === id) ?? PROGRAMMES[0]!;
}

export interface MissionRun {
  id: MissionId;
  status: 'active' | 'won' | 'failed';
  failReason: string;
  /** Seconds played. */
  time: number;
  /** Seconds left, or Infinity when there is no limit. */
  timeLeft: number;
  stage: number;
  /** Highest wanted level reached so far. */
  maxStars: number;
  /** One line for the HUD. */
  objective: string;
  /** True while the HUD should point at a stash. */
  showDropOff: boolean;
  /** How far the tutorial has got; null in every other programme. */
  tutorial: Tutorial | null;
}

/** What a mission needs to know about the world each tick. */
export interface MissionContext {
  phonesSnatched: number;
  phonesHeld: number;
  stars: number;
  busts: number;
  /** For the tutorial. */
  facts?: PartFacts;
}

export function startMission(id: MissionId): MissionRun {
  const def = missionDef(id);
  const run: MissionRun = {
    id,
    status: 'active',
    failReason: '',
    time: 0,
    timeLeft: def.timeLimit > 0 ? def.timeLimit : Infinity,
    stage: 0,
    maxStars: 0,
    objective: '',
    showDropOff: false,
    tutorial: id === 'tutorial' ? newTutorial() : null,
  };
  tickMission(run, 0, { phonesSnatched: 0, phonesHeld: 0, stars: 0, busts: 0 });
  return run;
}

/** Advance a mission by one tick. Pure: everything it needs comes in through `ctx`. */
export function tickMission(run: MissionRun, dt: number, ctx: MissionContext): void {
  if (run.status !== 'active') return;
  run.time += dt;
  run.timeLeft -= dt;
  run.maxStars = Math.max(run.maxStars, ctx.stars);

  switch (run.id) {
    case 'tutorial': {
      const r = run.tutorial!;
      if (ctx.facts) tickTutorial(r, dt, ctx.facts);
      run.stage = r.at;
      const part = partOf(r);
      run.showDropOff = part === 'stash' && r.rest <= 0 && ctx.phonesHeld > 0;
      if (part === null) run.status = 'won';
      return; // no clock, and an arrest is part of the exercise
    }
    case 'free':
      run.showDropOff = ctx.phonesHeld > 0;
      run.objective = ctx.phonesHeld > 0 ? 'Stash the phones before somebody takes them off you' : 'Snatch phones. Do not get busted.';
      return; // never ends, and a bust is only a setback
    case 'versus':
      run.objective = run.time < VERSUS.brief ? 'Most phones in the bag wins' : '';
      return; // the match itself says when it is over, and for whom (`versus.ts`)
  }
}
