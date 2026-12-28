import { BLOW } from '../config';

/** D-058: where somebody knocked off by another rider has got to. `up`: their hips over the ground (m); the rest are shares, and `over` rad. */
export interface Tumble {
  /** Of the way they are thrown. */
  out: number;
  up: number;
  /** Toppled, head first, the way they are thrown. */
  over: number;
  /** Arms and legs let go. */
  loose: number;
  /** On the way back to the saddle. */
  back: number;
}

const smooth = (u: number): number => u * u * (3 - 2 * u);
const share = (t: number, from: number, to: number): number => Math.max(0, Math.min(1, (t - from) / (to - from)));

/** `t` s after the blow, from a saddle `hip` m up, `high` m higher and `round` times over on the way: off, down with a bounce, still, and up again. Null: riding. Pure. */
export function tumble(t: number, hip: number, round = 0, high = 0.4, T = BLOW.thrown): Tumble | null {
  if (t < 0 || t >= T.up) return null;
  const fly = share(t, 0, T.fly);
  const bounce = share(t, T.fly, T.fly + T.bounce.time);
  const back = smooth(share(t, T.lie, T.up));
  return {
    out: 0.8 * fly + 0.2 * (1 - (1 - share(t, T.fly, T.fly + 0.35)) ** 2),
    up: hip + (T.low - hip) * fly * fly + high * 4 * fly * (1 - fly) + T.bounce.high * 4 * bounce * (1 - bounce),
    over: (T.over + round * Math.PI * 2) * (1 - (1 - fly) ** 1.6),
    loose: share(t, 0, 0.1) * (1 - back),
    back,
  };
}
