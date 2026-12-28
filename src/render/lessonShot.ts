import { STUNTS, TUTORIAL } from '../config';
import type { BikeSnapshot } from '../sim/Bike';
import type { Gameplay } from '../sim/Gameplay';
import type { PartId } from '../sim/tutorial';

interface Place {
  x: number;
  z: number;
}

/** What the camera looks at while a part of the tutorial is explained: from this way round to that. */
export interface Shot extends Place {
  part: PartId;
  /** The rider, showing how it is done; otherwise somebody or something in the street. */
  rider: boolean;
  from: number;
  to: number;
}

const far = (a: Place, b: Place): number => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = <T extends Place>(all: Iterable<T>, to: Place): T | null => {
  let best: T | null = null;
  for (const p of all) if (!best || far(p, to) < far(best, to)) best = p;
  return best;
};

/** Two people with their phones out and the least way between them, not far off: the middle of them. */
function pair(users: readonly Place[]): Place | null {
  let best: Place | null = null;
  let least: number = TUTORIAL.shot.pair;
  users.forEach((a, i) => {
    for (const b of users.slice(i + 1)) {
      if (far(a, b) >= least) continue;
      least = far(a, b);
      best = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    }
  });
  return best;
}

/** The officer to show: the nearest on the rider's trail. */
function officer(g: Gameplay, at: Place): Place | null {
  const u = nearest(g.police.units.filter((o) => o.active && (o.state === 'chase' || o.state === 'search')), at);
  return u && far(u, at) < TUTORIAL.shot.officer ? u : null;
}

function subject(part: PartId, g: Gameplay, at: Place): Place | null {
  const users = (): Place[] => g.peds.peds.filter((p) => p.active && p.state === 'using_phone' && far(p, at) < TUTORIAL.shot.reach);
  switch (part) {
    case 'snatch': return nearest(users(), at);
    case 'double': return pair(users());
    case 'stash': return g.nearestStash() ?? nearest(g.stashes, at);
    case 'item': return g.nearestItem();
    case 'throw': return officer(g, at);
    case 'escape': return nearest(g.cuts.mouths.filter((m) => m.cut.kind !== 'arcade'), at);
    default: return null;
  }
}

/** There is something to be seen of `part`, if there ever is. */
export const showable = (part: PartId, g: Gameplay, at: Place): boolean => part in TUTORIAL.shot.rider || subject(part, g, at) !== null;

/** Where to look for `part`, from a rider at `at`. Nothing to be seen of it: at the rider. */
export function shotOf(part: PartId, g: Gameplay, at: BikeSnapshot): Shot {
  const s = subject(part, g, at) ?? (part === 'double' ? subject('snatch', g, at) : null);
  if (!s) {
    const [from, to] = TUTORIAL.shot.rider[part] ?? TUTORIAL.shot.rider.ride!;
    return { part, x: at.x, z: at.z, rider: true, from: at.heading + from, to: at.heading + to };
  }
  // From the rider's side of it; an alley, straight in.
  const path = 'path' in s ? (s.path as readonly (readonly [number, number])[]) : null;
  const way = path ? Math.atan2(path[1]![0] - path[0]![0], path[0]![1] - path[1]![1]) : Math.atan2(s.x - at.x, at.z - s.z);
  const wide = TUTORIAL.shot.sweep;
  return { part, x: s.x, z: s.z, rider: false, from: way - wide, to: way + wide };
}

/** Which way the camera looks, `age` seconds in: quickly at first, then settling. */
export function shotYaw(s: Shot, age: number): number {
  const k = 1 - Math.min(1, age / TUTORIAL.shot.time);
  return s.to + (s.from - s.to) * k * k;
}

/** The rider going through it, over and over: how far along, how high, and how far up on one wheel. */
export function demonstrate(part: PartId, age: number, s: BikeSnapshot, room: number): void {
  const D = TUTORIAL.shot.demo;
  const speed = part === 'boost' ? D.fast : part === 'ride' ? D.slow : D.steady;
  const time = Math.min(D.time, room / speed);
  const t = time > 0 ? age % time : 0;
  s.x += Math.sin(s.heading) * speed * t;
  s.z -= Math.cos(s.heading) * speed * t;
  s.odometer += speed * t;
  s.lean = s.steer = 0;
  // With no room to ride, on the spot.
  const k = time > 0 ? t / time : (age % D.time) / D.time;
  const wave = Math.sin(Math.PI * Math.min(1, Math.max(0, (k - 0.2) / 0.6)));
  s.air = part === 'hop' ? D.high * wave : 0;
  s.wheelie = part === 'wheelie' ? STUNTS.wheelie.balance * Math.min(1, wave * 1.6) : 0;
  s.flip = s.spin = 0;
}
