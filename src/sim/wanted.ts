import { WANTED } from '../config';

/** Wanted level. Pure rules: heat in, stars out, and the hide / escape timers. */
export interface WantedState {
  heat: number;
  stars: number;
  /** True while at least one police unit can see the player. */
  seen: boolean;
  /** Seconds since police last had eyes on the player. */
  unseenTime: number;
  /** Out of sight long enough that heat is draining. */
  hidden: boolean;
  /** Seconds spent at zero heat while still hidden (the stars clear at `clearDelay`). */
  clearTime: number;
  /** Seconds left of the alert that follows a reported crime (no hiding yet). */
  alert: number;
  /** Recent-snatch streak; fades over time. */
  streak: number;
  streakTimer: number;
  /** The golden hour: nothing counts yet, no heat and no stars (D-023). */
  golden: boolean;
  /** Heat when the hiding began (the cooldown ring counts down from it). */
  coolFrom: number;
}

export type WantedRules = typeof WANTED;

/** The WANTED rules at 0..5 stars. */
const RULES_BY_STARS: readonly WantedRules[] = WANTED.byStar.hide.map((hideDelay, s) => ({
  ...WANTED,
  hideDelay,
  alertTime: WANTED.byStar.alert[s]!,
  decayRate: WANTED.byStar.decay[s]!,
  clearDelay: WANTED.byStar.clear[s]!,
}) as unknown as WantedRules);

export function rulesForStars(stars: number): WantedRules {
  return RULES_BY_STARS[Math.max(0, Math.min(stars, RULES_BY_STARS.length - 1))]!;
}

export function createWanted(): WantedState {
  return { heat: 0, stars: 0, seen: false, unseenTime: 0, hidden: false, clearTime: 0, alert: 0, streak: 0, streakTimer: 0, golden: false, coolFrom: 0 };
}

/** Stars for a given heat: the number of thresholds reached. */
export function starsForHeat(heat: number, rules: WantedRules = WANTED): number {
  let stars = 0;
  for (const t of rules.starThresholds) if (heat >= t) stars++;
  return stars;
}

export function addHeat(w: WantedState, amount: number, rules: WantedRules = WANTED): void {
  // The golden hour: nobody is counting yet (D-023).
  if (w.golden) return;
  w.heat = Math.max(0, Math.min(rules.maxHeat, w.heat + amount));
  // Stars never drop from new heat; they only fall as heat drains while hidden.
  w.stars = Math.max(w.stars, starsForHeat(w.heat, rules));
  if (amount > 0) {
    w.clearTime = 0;
    if (w.stars > 0) {
      // Reported: the alert restarts and any hiding so far is undone.
      w.alert = (rules === WANTED ? rulesForStars(w.stars) : rules).alertTime;
      w.hidden = false;
      w.unseenTime = 0;
    }
  }
}

/** Share of a snatch's or knockdown's heat that counts at this star level (D-023). */
export function climbShare(stars: number, rules: WantedRules = WANTED): number {
  const { climb } = rules.byStar;
  return climb[Math.max(0, Math.min(stars, climb.length - 1))]!;
}

/**
 * Heat for a snatch. Being seen costs more, and so do repeats and doing it in front of police, but no single phone is
 * worth a star: those come from the running total.
 */
export function snatchHeat(w: WantedState, witnessed: boolean, policeWatching: boolean, rules: WantedRules = WANTED, threat = 1): number {
  let heat = witnessed || policeWatching ? rules.snatchHeat : rules.unseenSnatchHeat;
  heat += Math.min(w.streak, rules.streakMax) * rules.repeatHeat;
  if (policeWatching && !w.golden) heat += rules.nearPoliceHeat;
  heat *= threat;
  // The higher the stars, the less each phone or knockdown adds: the climb slows, most of all from 3 to 4 (D-023).
  // Penalties (an officer hit, a watched stash) go straight to addHeat at full weight.
  heat *= climbShare(w.stars, rules);
  w.streak++;
  w.streakTimer = rules.streakFade;
  addHeat(w, heat, rules);
  return heat;
}

export type WantedTick = 'none' | 'hidden' | 'spotted' | 'escaped';

/** Advance timers. `seen` = some police unit has line of sight right now. */
export function tickWanted(w: WantedState, dt: number, seen: boolean, rules: WantedRules = WANTED, decayScale = 1, cover = false): WantedTick {
  if (w.streak > 0) {
    w.streakTimer -= dt;
    if (w.streakTimer <= 0) {
      w.streak--;
      w.streakTimer = rules.streakFade;
    }
  }
  w.seen = seen && w.stars > 0;
  if (w.stars === 0) {
    w.unseenTime = 0;
    w.hidden = false;
    if (!w.golden) w.heat = Math.max(0, w.heat - rules.decayRate * rules.subStarFade * dt); // nobody is looking yet: it fades quietly
    return 'none';
  }
  if (seen) {
    const wasHidden = w.hidden;
    w.unseenTime = 0;
    w.hidden = false;
    w.clearTime = 0;
    w.alert = 0; // they have eyes on you now; from here it is about breaking line of sight
    // Being spotted again tops the heat back up to the current star level.
    w.heat = Math.max(w.heat, rules.starThresholds[w.stars - 1]!);
    return wasHidden ? 'spotted' : 'none';
  }
  if (w.alert > 0) {
    // A crime was just reported: units are on their way and you are not hidden yet.
    w.alert -= dt * (cover ? rules.coverSpeed : 1);
    return 'none';
  }
  w.unseenTime += dt * (cover ? rules.coverSpeed : 1);
  if (w.unseenTime < rules.hideDelay) return 'none';
  const becameHidden = !w.hidden;
  if (becameHidden) w.coolFrom = Math.max(w.heat, 1);
  w.hidden = true;
  w.heat = Math.max(0, w.heat - rules.decayRate * decayScale * dt);
  // Stars step down as the heat drains, but the last one only goes after the clear delay.
  w.stars = Math.max(1, Math.min(w.stars, starsForHeat(w.heat, rules)));
  if (w.heat === 0) {
    w.clearTime += dt;
    if (w.clearTime >= rules.clearDelay) {
      clearWanted(w);
      return 'escaped';
    }
  }
  return becameHidden ? 'hidden' : 'none';
}

/** VERSUS (D-043): one tick when everybody is as wanted as everybody else: `stars` is what the clock says, and nobody hides it away. */
export function shareWanted(w: WantedState, dt: number, seen: boolean, stars: number): void {
  w.stars = stars;
  w.heat = stars > 0 ? WANTED.starThresholds[stars - 1]! : 0;
  w.seen = seen && stars > 0;
  w.unseenTime = seen || stars === 0 ? 0 : w.unseenTime + dt;
  w.hidden = false;
  w.alert = w.clearTime = 0;
}

/** The golden hour is over: counting starts now, from nothing (D-023). */
export function endGolden(w: WantedState): void {
  w.golden = false;
  // The file starts here: what was let go does not count towards the next one.
  w.streak = 0;
  w.heat = 0;
}

/** How far along the cooling off is: 0 just hidden, 1 clear. Null while not hidden. */
export function coolProgress(w: WantedState, rules?: WantedRules): number | null {
  if (w.stars === 0 || !w.hidden) return null;
  const total = coolTime(w.coolFrom, rules) + (rules ?? rulesForStars(1)).clearDelay;
  const left = coolTime(w.heat, rules) + Math.max(0, (rules ?? rulesForStars(1)).clearDelay - w.clearTime);
  return Math.max(0, Math.min(1, 1 - left / total));
}

/** Seconds to drain this much heat, at each star level's own rate. */
function coolTime(heat: number, rules?: WantedRules): number {
  if (rules) return heat / rules.decayRate;
  let t = 0;
  let h = heat;
  for (let s = starsForHeat(heat); s >= 0; s--) {
    const floor = s === 0 ? 0 : WANTED.starThresholds[s - 1]!;
    t += (h - floor) / rulesForStars(Math.max(1, s)).decayRate;
    h = floor;
  }
  return t;
}

export function clearWanted(w: WantedState): void {
  w.heat = 0;
  w.stars = 0;
  w.seen = false;
  w.unseenTime = 0;
  w.hidden = false;
  w.clearTime = 0;
  w.alert = 0;
}
