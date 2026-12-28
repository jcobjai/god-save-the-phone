import { CLEANERS } from '../config';
import { hash01 } from '../map/geom2d';
import type { Holding } from './keepers';

const ease = (k: number): number => {
  const q = Math.max(0, Math.min(1, k));
  return q * q * (3 - 2 * q);
};

/** GFX-MAP, step 387: how a window cleaner holds themselves at `t` s: the blade from side to side down the glass, then down to the bucket and up again. */
export function wiping(i: number, t: number, p: Holding): Holding {
  const at = (t / CLEANERS.turn + hash01(i, 51)) % 1;
  // 0 at the glass, 1 down at the bucket.
  const low = ease((at - 0.78) / 0.07) * (1 - ease((at - 0.93) / 0.07));
  // (Back at the top while the hand is in the water.)
  const down = at > 0.89 ? 0 : ease(at / 0.76);
  const side = Math.sin(at * Math.PI * 10) * (1 - low);
  p.sit = false;
  p.tip = 0;
  p.armR = (2.35 - 1.1 * down + Math.cos(at * Math.PI * 20) * 0.05) * (1 - low) + 0.55 * low;
  p.elbow = (0.35 + 0.35 * Math.sin(down * Math.PI)) * (1 - low) + 0.55 * low;
  p.armL = 0.12 + low * 0.5;
  p.elbowL = 0.3 + low * 0.3;
  p.twist = side * 0.42 - low * 0.55;
  p.lean = 0.04 + 0.08 * down * (1 - low) + low * 0.62;
  p.turn = side * 0.2 - low * 0.3;
  return p;
}
