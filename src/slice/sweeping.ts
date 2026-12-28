import { SWEEPERS } from '../config';
import { hash01 } from '../map/geom2d';
import type { Holding } from './keepers';

const TURN = Math.PI * 2;
/** Where in a stroke the `i`-th sweeper is at `t` s: `side` -1 to 1 (to the gutter), and how far off the ground the broom is on its way back (0..1). */
export function stroke(i: number, t: number): { side: number; up: number; rest: number } {
  const at = t / SWEEPERS.stroke + hash01(i, 71);
  // A look at what is left, every dozen strokes or so.
  const w = (t / SWEEPERS.rest + hash01(i, 72)) % 1;
  const k = Math.max(0, Math.min(1, Math.min((w - 0.8) / 0.06, (1 - w) / 0.06)));
  const rest = k * k * (3 - 2 * k);
  const a = (at % 1) * TURN;
  return { side: Math.sin(a) * (1 - rest), up: Math.max(0, -Math.cos(a)) * (1 - rest), rest };
}

/** GFX-MAP, step 390: how a street sweeper holds themselves: both hands on the shaft, swinging from the waist, and now and then leaning on it. */
export function sweeping(i: number, t: number, p: Holding): Holding {
  const { side, rest } = stroke(i, t);
  p.sit = false;
  p.tip = 0;
  p.armR = 0.62 - side * 0.08 + rest * 0.12;
  p.elbow = 1.35 + rest * 0.2;
  p.armL = 0.66 - side * 0.08 + rest * 0.06;
  p.elbowL = 0.66 + rest * 0.3;
  p.twist = 0.1 - side * 0.26;
  p.lean = 0.2 - rest * 0.12;
  p.turn = side * 0.12 + rest * Math.sin(t * 0.7 + i) * 0.5;
  return p;
}
