import { LIGHTS as K } from '../config';
import { hash01 } from '../map/geom2d';
import type { NavProp } from '../map/types';

/** What a signal shows: `ready` is red and amber together. */
export type Aspect = 'red' | 'ready' | 'green' | 'amber';

export interface LightHead {
  readonly x: number;
  readonly z: number;
  /** Which way the traffic it stops is going. */
  readonly fx: number;
  readonly fz: number;
  state: Aspect;
  /** Step 228: whether people may start across in front of the traffic it holds. */
  man: boolean;
  /** Its crossing's round, and where in it this side's turn begins (s). */
  readonly round: number;
  readonly from: number;
  readonly go: number;
}

/**
 * GFX-MAP, step 217: the traffic signals. Those near each other are one crossing; at one where two roads meet, each takes its
 * turn; where there is only one road, it stops now and then for people crossing. Traffic heeds them; the Patrol does not.
 */
export class Lights {
  readonly heads: LightHead[];
  private time = 0;

  constructor(props: readonly NavProp[]) {
    const at = props.filter((p) => p.type === 'signal' && p.h !== undefined);
    const of = at.map((_, i) => i);
    const root = (i: number): number => (of[i] === i ? i : (of[i] = root(of[i]!)));
    for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) if (Math.hypot(at[i]!.x - at[j]!.x, at[i]!.z - at[j]!.z) < K.crossing) of[root(i)] = root(j);
    const crosses = (i: number): boolean => Math.abs(Math.cos(at[i]!.h! - at[root(i)]!.h!)) < Math.SQRT1_2;
    const two = new Set(at.map((_, i) => i).filter(crosses).map(root));
    const half = K.ready + K.green + K.amber + K.clear;
    this.heads = at.map((p, i) => {
      const r = root(i);
      const round = two.has(r) ? half * 2 : K.ready + K.alone + K.amber + K.walk;
      const start = hash01(r, 217) * round;
      return { x: p.x, z: p.z, fx: -Math.sin(p.h!), fz: Math.cos(p.h!), state: 'red', man: false, round, from: start + (crosses(i) ? half : 0), go: two.has(r) ? K.green : K.alone };
    });
    this.step(0);
  }

  step(dt: number): void {
    this.time += dt;
    for (const h of this.heads) {
      const u = (((this.time - h.from) % h.round) + h.round) % h.round;
      h.state = u < K.ready ? 'ready' : u < K.ready + h.go ? 'green' : u < K.ready + h.go + K.amber ? 'amber' : 'red';
      h.man = h.state === 'red' && h.round - u > K.man.clear;
    }
  }

  /** How far on (m) the middle of something at (x, z) going (fx, fz) comes to the nearest signal not green for it: Infinity if none within `reach`; `aspect` tells what it shows. */
  ahead(x: number, z: number, fx: number, fz: number, reach: number): number {
    let near = Infinity;
    for (const h of this.heads) {
      if (h.state === 'green') continue;
      const dx = h.x - x;
      const dz = h.z - z;
      const on = dx * fx + dz * fz;
      if (on < 0 || on > reach || on > near || h.fx * fx + h.fz * fz < K.facing) continue;
      const right = dz * fx - dx * fz;
      if (right > 0.5 || right < -K.beside) continue;
      near = on;
      this.aspect = h.state;
    }
    return near;
  }
  aspect: Aspect = 'red';

  /** Step 218: the signals (by index) that hold back the traffic a crossing from `a` to `b` goes over. */
  over(a: readonly [number, number], b: readonly [number, number]): number[] {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(dx, dz) || 1;
    const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return this.heads.flatMap((h, i) => {
      const on = (mx - h.x) * h.fx + (mz - h.z) * h.fz;
      const by = Math.abs((mz - h.z) * h.fx - (mx - h.x) * h.fz);
      return Math.abs(dx * h.fx + dz * h.fz) / long < K.people.across && on > -K.people.before && on < K.people.past && by < K.people.beside ? [i] : [];
    });
  }

  /** Whether the man is green (step 231) and there is time to walk `long` m over the road signal `i` holds back, at `speed` m/s. */
  walk(i: number, long: number, speed: number): boolean {
    const h = this.heads[i]!;
    if (!h.man) return false;
    const u = (((this.time - h.from) % h.round) + h.round) % h.round;
    const red = h.round - K.ready - h.go - K.amber;
    // A wide road and a short red: they go as it changes, and hurry.
    return h.round - u > Math.min(long / speed, red - K.people.start);
  }
}
