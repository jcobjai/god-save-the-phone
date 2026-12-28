import { VERSUS } from '../config';
import type { Phone } from './carry';
import type { ItemKind } from './items';

/**
 * VERSUS (D-045): what lies about in a match is for the other riders, not for the street. Behind: a skin. Ahead: a ball. All
 * round: a horn. On oneself: a vest. Whoever leads: a pigeon. And the arms, which reach into bags as well.
 */
export const MATCH_KINDS: readonly ItemKind[] = ['banana', 'ball', 'horn', 'vest', 'bird', 'hands'];

/** Bowled, and on its way to somebody. */
export interface Ball {
  x: number;
  z: number;
  /** Where it was a tick ago, for drawing. */
  px: number;
  pz: number;
  vx: number;
  vz: number;
  left: number;
  /** Which of the riders it was meant for. */
  at: number;
}

/** Sent to one of the riders, and on its way back with what it took. */
export interface Bird {
  x: number;
  z: number;
  px: number;
  pz: number;
  to: number;
  back: boolean;
  phones: Phone[];
}

interface Mover {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

const V = VERSUS.items;

/** A ball from `me` to where `o` will be when it gets there. */
export function bowl(me: { x: number; z: number }, o: Mover, at: number): Ball {
  let t = 0;
  let [dx, dz] = [0, 0];
  for (let i = 0; i < 3; i++) {
    [dx, dz] = [o.x + o.vx * t - me.x, o.z + o.vz * t - me.z];
    t = Math.hypot(dx, dz) / V.ball.speed;
  }
  const d = Math.hypot(dx, dz) || 1;
  return { x: me.x, z: me.z, px: me.x, pz: me.z, vx: (dx / d) * V.ball.speed, vz: (dz / d) * V.ball.speed, left: V.ball.lasts, at };
}

/** One tick of its way: it bends a little towards whoever it is for. */
export function roll(b: Ball, o: { x: number; z: number } | null, dt: number): void {
  b.px = b.x;
  b.pz = b.z;
  b.left -= dt;
  if (o) {
    const h = Math.atan2(b.vx, -b.vz);
    let off = Math.atan2(o.x - b.x, -(o.z - b.z)) - h;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    // (Once past, it is past.)
    if (Math.abs(off) < Math.PI / 2) {
      const to = h + Math.max(-V.ball.bend * dt, Math.min(V.ball.bend * dt, off));
      b.vx = Math.sin(to) * V.ball.speed;
      b.vz = -Math.cos(to) * V.ball.speed;
    }
  }
  b.x += b.vx * dt;
  b.z += b.vz * dt;
}

/** One tick towards (x, z), over the roofs; true when it is there. */
export function fly(b: Bird, x: number, z: number, dt: number): boolean {
  b.px = b.x;
  b.pz = b.z;
  const [dx, dz] = [x - b.x, z - b.z];
  const d = Math.hypot(dx, dz);
  const step = V.bird.speed * dt;
  if (d <= Math.max(step, V.bird.reach)) return true;
  b.x += (dx / d) * step;
  b.z += (dz / d) * step;
  return false;
}
