import type { Pt } from '../../src/map/geom2d';
import type { KerbEdge } from './kerb';

/** A way over the road; `red`: with lights or a zebra. */
export interface CrossingLine {
  pts: readonly Pt[];
  red: boolean;
}

/** One sheet of blister paving: its middle, the way of the kerb it lies along, how much of the kerb it takes (m). */
export interface TactileSpot {
  at: Pt;
  t: Pt;
  w: number;
  red: boolean;
}

/** Is `p` within the outlines these edges make (holes and all)? */
export function insideEdges(edges: readonly KerbEdge[], p: Pt): boolean {
  let c = false;
  for (const { a, b } of edges) if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  return c;
}

/**
 * GFX-MAP, step 83: where the blister paving lies: behind the kerbstones (`stone` m) wherever a crossing meets the edge of a
 * road. `edges`: the road's outline, the road on the left of a -> b. `clear`: is this pavement one can stand on? The widest
 * of `widths` that is clear all over is laid; none, if none is. Controlled crossings first: where two would overlap, one is laid.
 */
export function planTactile(crossings: readonly CrossingLine[], edges: readonly KerbEdge[], clear: (p: Pt) => boolean, rule: { depth: number; widths: readonly number[]; past: number; apart: number }, stone: number): TactileSpot[] {
  const out: TactileSpot[] = [];
  for (const c of [...crossings].sort((a, b) => Number(b.red) - Number(a.red))) {
    const n = c.pts.length;
    if (n < 2) continue;
    // Mapped from kerb to kerb, give or take: a little further at both ends.
    const on = (from: Pt, to: Pt): Pt => {
      const l = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
      return [to[0] + ((to[0] - from[0]) / l) * rule.past, to[1] + ((to[1] - from[1]) / l) * rule.past];
    };
    const line = [on(c.pts[1]!, c.pts[0]!), ...c.pts.slice(1, -1), on(c.pts[n - 2]!, c.pts[n - 1]!)];
    for (let i = 0; i + 1 < line.length; i++) {
      const [p, q] = [line[i]!, line[i + 1]!];
      const [rx, ry] = [q[0] - p[0], q[1] - p[1]];
      for (const { a, b } of edges) {
        const [sx, sy] = [b[0] - a[0], b[1] - a[1]];
        const den = rx * sy - ry * sx;
        if (Math.abs(den) < 1e-9) continue;
        const u = ((a[0] - p[0]) * sy - (a[1] - p[1]) * sx) / den;
        const v = ((a[0] - p[0]) * ry - (a[1] - p[1]) * rx) / den;
        if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
        const l = Math.hypot(sx, sy);
        const t: Pt = [sx / l, sy / l];
        const from = (along: number, back: number): Pt => [a[0] + sx * v + t[0] * along + t[1] * back, a[1] + sy * v + t[1] * along - t[0] * back];
        const at = from(0, stone + rule.depth / 2);
        if (out.some((o) => Math.hypot(o.at[0] - at[0], o.at[1] - at[1]) < rule.apart)) continue;
        const w = rule.widths.find((x) => [-0.5, -0.25, 0, 0.25, 0.5].every((k) => [0.05, 0.5, 1].every((d) => clear(from(x * k, stone + rule.depth * d)))));
        if (w) out.push({ at, t, w, red: c.red });
      }
    }
  }
  return out;
}
