import { BAKE, IRON, LONDON, TACTILE } from '../../src/config';
import { type Pt, hash01 } from '../../src/map/geom2d';
import type { NavIron, NavProp, NavTactile } from '../../src/map/types';
import type { KerbEdge } from './kerb';
import { insideEdges } from './tactile';

export interface IronPlan {
  /** The road's outline, ring by ring (the road on the left of each), and as edges. */
  rings: readonly (readonly Pt[])[];
  edges: readonly KerbEdge[];
  roads: readonly { pts: readonly Pt[]; width: number }[];
  /** May a cover with this much round it (m) lie in the pavement here? */
  clear: (p: Pt, half: number) => boolean;
  /** Where there is to be nothing at all. */
  skip?: (p: Pt) => boolean;
  props: readonly Pick<NavProp, 'type' | 'x' | 'z'>[];
  tactile: readonly NavTactile[];
}

const r2 = (v: number): number => Math.round(v * 100) / 100 + 0;

/** Every `every` m or so of a line, a point on it with its way, out of step by up to a third; none within `ends` m of a corner. */
function* spaced(pts: readonly Pt[], every: number, seed: number, ends: number): Generator<{ p: Pt; t: Pt; k: number }> {
  let s = 0;
  let k = 0;
  let want = every * hash01(seed, 0);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i]!, pts[i + 1]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // A corner in the way: the next straight long enough takes it.
    if (l > ends * 2)
      while (want < s + l - ends) {
        const at = Math.max(ends, want - s);
        const t: Pt = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        yield { p: [a[0] + t[0] * at, a[1] + t[1] * at], t, k };
        k++;
        want = s + at + every * (0.67 + 0.66 * hash01(seed, k));
      }
    s += l;
  }
}

/**
 * GFX-MAP, step 98: manholes in the road, gullies in it at the kerb, and the covers of water, gas and telephone in the
 * pavement: flat things, each with its place, its heading (along the kerb or the road) and its kind (`IRON.kinds`).
 */
export function planIron({ rings, edges, roads, clear, skip = () => false, props, tactile }: IronPlan): NavIron[] {
  const out: NavIron[] = [];
  const cells = new Map<string, NavIron[]>();
  const about = <T>(from: Map<string, T[]>, p: Pt): T[] => {
    const l: T[] = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) l.push(...(from.get(`${Math.floor(p[0] / 8) + i},${Math.floor(p[1] / 8) + j}`) ?? []));
    return l;
  };
  const file = <T>(to: Map<string, T[]>, p: Pt, v: T): void => {
    const key = `${Math.floor(p[0] / 8)},${Math.floor(p[1] / 8)}`;
    const l = to.get(key);
    if (l) l.push(v);
    else to.set(key, [v]);
  };
  const things = new Map<string, Pt[]>();
  for (const p of props) file(things, [p.x, -p.z], [p.x, -p.z]);
  const sheets = new Map<string, NavTactile[]>();
  for (const t of tactile) file(sheets, [t.x, -t.z], t);
  const rows = new Map<number, KerbEdge[]>();
  for (const e of edges)
    for (let y = Math.floor(Math.min(e.a[1], e.b[1]) / 8) - 1; y <= Math.floor(Math.max(e.a[1], e.b[1]) / 8) + 1; y++) {
      const l = rows.get(y);
      if (l) l.push(e);
      else rows.set(y, [e]);
    }
  const road = (p: Pt): boolean => insideEdges(rows.get(Math.floor(p[1] / 8)) ?? [], p);
  const reach = (kind: number): number => Math.hypot(IRON.kinds[kind]!.w, IRON.kinds[kind]!.d) / 2;
  const lay = (p: Pt, t: Pt, kind: number, apart: number): void => {
    if (skip(p)) return;
    for (const o of about(cells, p)) if (Math.hypot(o[0] - p[0], -o[1] - p[1]) < Math.max(o[3] === kind ? apart : 0, reach(kind) + reach(o[3]) + 0.1)) return;
    const it: NavIron = [r2(p[0]), r2(-p[1]), r2(Math.atan2(t[0], t[1])), kind];
    file(cells, p, it);
    out.push(it);
  };
  const paved = (p: Pt, half: number): boolean => about(sheets, p).every((s) => Math.hypot(s.x - p[0], -s.z - p[1]) > half + s.w / 2 + (s.drop ? TACTILE.drop.flare : 0));

  rings.forEach((ring, n) => {
    const round = [...ring, ring[0]!];
    for (const { p, t } of spaced(round, IRON.gully.every, n * 2 + 1, IRON.gully.ends)) {
      // The road is on the left.
      const q: Pt = [p[0] - t[1] * IRON.gully.in, p[1] + t[0] * IRON.gully.in];
      if (paved(q, reach(1))) lay(q, t, 1, IRON.gully.every / 3);
    }
    for (const { p, t, k } of spaced(round, IRON.cover.every, n * 2 + 2, IRON.cover.ends)) {
      const kind = 2 + Math.min(2, Math.floor(hash01(n * 977 + k, 7) * 3));
      const half = reach(kind);
      const back = BAKE.kerbStone + 0.03 + IRON.kinds[kind]!.d / 2 + hash01(n * 977 + k, 8) * IRON.cover.back;
      const q: Pt = [p[0] + t[1] * back, p[1] - t[0] * back];
      if (road(q) || !clear(q, half) || !paved(q, half) || about(things, q).some((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < half + IRON.cover.post)) continue;
      if ([[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([i, j]) => road([q[0] + i! * (half + BAKE.kerbStone / 2), q[1] + j! * (half + BAKE.kerbStone / 2)]))) continue;
      lay(q, t, kind, 0);
    }
  });
  roads.forEach((r, n) => {
    const side = r.width / 2 - LONDON.yellow.inset - LONDON.yellow.gap - IRON.kinds[0]!.w;
    if (side < 0.2) return;
    for (const { p, t, k } of spaced(r.pts, IRON.round.every, n + 50_000, IRON.round.ends)) {
      const off = side * (0.35 + 0.55 * hash01(n * 977 + k, 9)) * (hash01(n * 977 + k, 10) < 0.5 ? 1 : -1);
      const q: Pt = [p[0] - t[1] * off, p[1] + t[0] * off];
      const far = IRON.kinds[0]!.w + 0.3;
      if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => road([q[0] + i! * far, q[1] + j! * far]))) lay(q, t, 0, IRON.round.every / 4);
    }
  });
  return out;
}
