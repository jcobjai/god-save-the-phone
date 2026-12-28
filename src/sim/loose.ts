import { STUNTS } from '../config';
import type { Rng } from '../core/rng';
import type { Phone } from './carry';
import type { LosTest } from './RoadMover';

/** STUNTS: a phone on the road after a fall, to be ridden over and had back. */
export interface Loose extends Phone {
  x: number;
  z: number;
  /** Seconds it will still be there, and before it can be picked up. */
  left: number;
  wait: number;
  /** VERSUS: whose they were. The wait is only for them. */
  by?: number;
}

/** All round where the rider came off, each with nothing solid between it and there, so that the bike can get to it. */
export function scatter(phones: readonly Phone[], x: number, z: number, rng: Rng, los: LosTest, by = 0): Loose[] {
  const S = STUNTS.spill;
  return phones.map((p) => {
    let to = { x, z };
    for (let i = 0; i < S.tries; i++) {
      const a = rng.next() * Math.PI * 2;
      const d = S.near + rng.next() * (S.far - S.near);
      const at = { x: x + Math.sin(a) * d, z: z - Math.cos(a) * d };
      if (!los(x, z, at.x, at.z)) continue;
      to = at;
      break;
    }
    return { ...p, ...to, left: S.lies, wait: S.wait, by };
  });
}

/** One tick: takes out of `list` what rider `who` is over (`able`: on the bike), and what has lain there too long. */
export function gather(list: Loose[], dt: number, x: number, z: number, able: boolean, who = 0): { got: Phone[]; gone: number } {
  const S = STUNTS.spill;
  const got: Phone[] = [];
  let gone = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]!;
    p.wait = Math.max(0, p.wait - dt);
    p.left -= dt;
    if (able && (p.wait === 0 || (p.by ?? 0) !== who) && (p.x - x) ** 2 + (p.z - z) ** 2 < S.reach ** 2) got.push({ tier: p.tier, value: p.value });
    else if (p.left <= 0) gone++;
    else continue;
    list.splice(i, 1);
  }
  return { got, gone };
}
