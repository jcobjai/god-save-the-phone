import { CUTS } from '../config';
import { CUT_LIST, type Cut } from '../map/cuts';
import type { XZ } from '../map/types';

/** A way in: the cut it belongs to and its line from that end. */
export interface Mouth {
  cut: Cut;
  x: number;
  z: number;
  path: readonly XZ[];
}

const length = (p: readonly XZ[]): number => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1]), 0);

/** Where the signposted cut-throughs are, which one is handiest, and when one has been used. */
export class CutThroughs {
  readonly mouths: readonly Mouth[];
  private readonly lengths: readonly number[];
  private readonly boxes: readonly (readonly [number, number, number, number])[];
  /** The one being pointed at. */
  private aim: Mouth | null = null;

  constructor(readonly list: readonly Cut[] = CUT_LIST) {
    this.lengths = list.map((c) => length(c.path));
    this.boxes = list.map((c) => [Math.min(...c.path.map((p) => p[0])), Math.max(...c.path.map((p) => p[0])), Math.min(...c.path.map((p) => p[1])), Math.max(...c.path.map((p) => p[1]))]);
    this.mouths = list.flatMap((cut) => (cut.kind === 'mews' ? [cut.path] : [cut.path, [...cut.path].reverse()]).map((path) => ({ cut, x: path[0]![0], z: path[0]![1], path })));
  }

  clear(): void {
    this.aim = null;
  }

  /** The cut being ridden: on its line and well in from the ends that are open. Arcades are told apart by their doors. */
  inside(x: number, z: number): Cut | null {
    for (let i = 0; i < this.list.length; i++) {
      const c = this.list[i]!;
      const b = this.boxes[i]!;
      const R = CUTS.reach;
      if (c.kind === 'arcade' || x < b[0] - R || x > b[1] + R || z < b[2] - R || z > b[3] + R) continue;
      let gone = 0;
      for (let k = 0; k + 1 < c.path.length; k++) {
        const [a, q] = [c.path[k]!, c.path[k + 1]!];
        const dx = q[0] - a[0];
        const dz = q[1] - a[1];
        const l = Math.hypot(dx, dz);
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (l * l || 1)));
        if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < R) {
          const d = gone + l * t;
          const need = Math.min(CUTS.depth, this.lengths[i]! * 0.35);
          if (d > need && (c.kind === 'mews' || this.lengths[i]! - d > need)) return c;
        }
        gone += l;
      }
    }
    return null;
  }

  byDoor(id: number): Cut | null {
    return this.list.find((c) => c.doors?.includes(id)) ?? null;
  }

  /** The handiest way in from here, steadily; null if there is none in range. A wide ride only fits the open ones. */
  nearest(x: number, z: number, heading: number, tight = true): Mouth | null {
    const cost = (m: Mouth): number => {
      const dx = m.x - x;
      const dz = m.z - z;
      const d = Math.hypot(dx, dz);
      const ahead = d < 1 ? 1 : (dx * Math.sin(heading) - dz * Math.cos(heading)) / d;
      return d * (1 + CUTS.behind * Math.max(0, -ahead));
    };
    let best: Mouth | null = null;
    let least = Infinity;
    for (const m of this.mouths) {
      if ((!tight && m.cut.kind !== 'through') || Math.hypot(m.x - x, m.z - z) > CUTS.range) continue;
      const c = cost(m) - (m === this.aim ? CUTS.stick : 0);
      if (c < least) [best, least] = [m, c];
    }
    return (this.aim = best);
  }
}
