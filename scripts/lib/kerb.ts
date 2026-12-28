import type { Pt } from '../../src/map/geom2d';

/** An edge of the road, as its kerb's face is built on it: from `b` to `a`, the joints measured from `b`. */
export interface KerbEdge {
  a: Pt;
  b: Pt;
}

const distance = (p: Pt, e: KerbEdge): number => {
  const [dx, dy] = [e.a[0] - e.b[0], e.a[1] - e.b[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - e.b[0]) * dx + (p[1] - e.b[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - e.b[0] - dx * t, p[1] - e.b[1] - dy * t);
};

/**
 * GFX-MAP, step 82: how the kerb's tile lies on a triangle of its top: along the nearest edge of the road, so that the joints
 * run across the stones and meet those of the face below. `size`: metres to a tile; whole tiles are taken off to keep the numbers small.
 */
export function kerbUv(tri: readonly [Pt, Pt, Pt], edges: readonly KerbEdge[], size: number): [number, number][] {
  const mid: Pt = [(tri[0][0] + tri[1][0] + tri[2][0]) / 3, (tri[0][1] + tri[1][1] + tri[2][1]) / 3];
  let best = edges[0]!;
  let near = Infinity;
  for (const e of edges) {
    const d = distance(mid, e);
    if (d < near) [near, best] = [d, e];
  }
  const l = Math.hypot(best.a[0] - best.b[0], best.a[1] - best.b[1]) || 1;
  const [ux, uy] = [(best.a[0] - best.b[0]) / l, (best.a[1] - best.b[1]) / l];
  const uv = tri.map((p) => [((p[0] - best.b[0]) * ux + (p[1] - best.b[1]) * uy) / size, Math.abs((p[0] - best.b[0]) * uy - (p[1] - best.b[1]) * ux) / size] as [number, number]);
  const off = Math.round(uv[0]![0]);
  return uv.map(([u, v]) => [u - off, v]);
}
