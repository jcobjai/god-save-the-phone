import { STREET_NAMES } from '../config';
import { toSeg } from './backStreets';
import type { NavData } from './types';

type XZ = readonly [number, number];
interface Way {
  name: string;
  a: XZ;
  b: XZ;
  half: number;
  ux: number;
  uz: number;
}
const CELL = 16;

/**
 * GFX-MAP, step 472: which ends of a street front have the street's name on them: those by a crossing with a street of another
 * name, at the corner of the house. Each wall has the name of the street it looks at.
 */
export class StreetNames {
  /** Every name there is, by the row of the sheet it is painted in. */
  readonly all: readonly string[];
  private readonly ways = new Map<string, Way[]>();

  /** `inside`: is this in a building, at the level of the street? */
  constructor(nav: NavData, private readonly inside: (x: number, z: number) => boolean) {
    this.all = [...new Set(nav.roads.edges.flatMap((e) => (e.name ? [e.name] : [])))].sort();
    for (const e of nav.roads.edges) {
      if (!e.name) continue;
      const reach = e.width / 2 + STREET_NAMES.pavement;
      for (let i = 1; i < e.points.length; i++) {
        const [a, b] = [e.points[i - 1]!, e.points[i]!];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 0.01) continue;
        const w: Way = { name: e.name, a, b, half: e.width / 2, ux: (b[0] - a[0]) / len, uz: (b[1] - a[1]) / len };
        for (let x = Math.floor((Math.min(a[0], b[0]) - reach) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + reach) / CELL); x++)
          for (let z = Math.floor((Math.min(a[1], b[1]) - reach) / CELL); z <= Math.floor((Math.max(a[1], b[1]) + reach) / CELL); z++) {
            const l = this.ways.get(`${x},${z}`);
            if (l) l.push(w);
            else this.ways.set(`${x},${z}`, [w]);
          }
      }
    }
  }

  /** The nearest way to (x, z) of those that `will` do, no further from its kerb than a pavement. */
  private nearest(x: number, z: number, will: (w: Way) => boolean): Way | null {
    let [best, from]: [Way | null, number] = [null, STREET_NAMES.pavement];
    for (const w of this.ways.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
      const d = toSeg(x, z, w.a[0], w.a[1], w.b[0], w.b[1]) - w.half;
      if (d < from && will(w)) [best, from] = [w, d];
    }
    return best;
  }

  /** The names at the start and the end of the front from `a` to `b`, whose street is on the side (-dz, dx). */
  at(a: XZ, b: XZ): [string | null, string | null] {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < STREET_NAMES.least) return [null, null];
    const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const [nx, nz] = [-uz, ux];
    const end = (p: XZ, s: number): string | null => {
      // Its own street, a little way in from the end; `s`: which way is out past the corner.
      const [x, z] = [p[0] - s * ux, p[1] - s * uz];
      const own = this.nearest(x, z, (w) => Math.abs(w.ux * ux + w.uz * uz) > 0.8 && ((w.a[0] - x) * nx + (w.a[1] - z) * nz + (w.b[0] - x) * nx + (w.b[1] - z) * nz) > 0);
      if (!own) return null;
      // Past the end of it the house must not go on, nor another begin.
      for (const d of [0.7, 2]) if (this.inside(p[0] + s * ux * d - nx * 0.4, p[1] + s * uz * d - nz * 0.4)) return null;
      const across = this.nearest(p[0] + s * ux * 0.5, p[1] + s * uz * 0.5, (w) => {
        if (w.name === own.name || Math.abs(w.ux * ux + w.uz * uz) > 0.75) return false;
        const t = Math.max(0, Math.min(1, ((p[0] - w.a[0]) * (w.b[0] - w.a[0]) + (p[1] - w.a[1]) * (w.b[1] - w.a[1])) / ((w.b[0] - w.a[0]) ** 2 + (w.b[1] - w.a[1]) ** 2)));
        return (w.a[0] + (w.b[0] - w.a[0]) * t - p[0]) * s * ux + (w.a[1] + (w.b[1] - w.a[1]) * t - p[1]) * s * uz > 1;
      });
      return across ? own.name : null;
    };
    return [end(a, -1), end(b, 1)];
  }
}
