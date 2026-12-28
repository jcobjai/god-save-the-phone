import { PEDS } from '../config';

/** GFX-LIFE: what the bike coming past does to someone: nothing, a look, a step aside, a jump clear. */
export type Brush = 0 | 1 | 2 | 3;

const pass = { miss: 0, t: 0 };

/**
 * How near the bike will come and when, looking no further than `horizon` seconds ahead and never back.
 * `dx`, `dz`: the person from the bike. The result is reused: read it before the next call.
 */
export function closestPass(dx: number, dz: number, vx: number, vz: number, horizon: number): { miss: number; t: number } {
  const v2 = vx * vx + vz * vz;
  const t = v2 > 1e-6 ? Math.max(0, Math.min(horizon, (dx * vx + dz * vz) / v2)) : 0;
  pass.t = t;
  pass.miss = Math.hypot(dx - vx * t, dz - vz * t);
  return pass;
}

/** `absorbed`: lost in a phone, and aware of nothing. */
export function brushLevel(dx: number, dz: number, vx: number, vz: number, absorbed: boolean): Brush {
  const B = PEDS.brush;
  const speed = Math.hypot(vx, vz);
  // Someone on a phone is who the rider is there for: they must stay where they are to be robbed, however fast the pass.
  if (absorbed || speed <= B.notice.speed) return 0;
  const { miss, t } = closestPass(dx, dz, vx, vz, B.horizon);
  if (speed > PEDS.dodgeSpeed && miss < PEDS.dodgeRadius && t <= B.jump.lead) return 3;
  if (speed > B.give.speed && miss < B.give.miss && t <= B.give.lead) return 2;
  if (miss < B.notice.miss && dx * dx + dz * dz < B.notice.range * B.notice.range) return 1;
  return 0;
}

const stepped = { off: 0, speed: 0 };

/**
 * One tick of a step from `off` towards `goal` (m along one line): it gathers speed at `accel`, never passes `max`, and
 * slows so as to stop on the spot. The result is reused.
 */
export function stepToward(off: number, goal: number, speed: number, max: number, accel: number, dt: number): { off: number; speed: number } {
  const left = Math.abs(goal - off);
  if (left < 1e-5) {
    stepped.off = goal;
    stepped.speed = 0;
    return stepped;
  }
  const v = Math.min(speed + accel * dt, max, Math.sqrt(2 * accel * left));
  const move = Math.min(left, v * dt);
  stepped.off = off + Math.sign(goal - off) * move;
  stepped.speed = v;
  return stepped;
}
