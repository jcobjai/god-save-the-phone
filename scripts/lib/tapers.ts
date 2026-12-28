import type { Pt } from '../../src/map/geom2d';

interface Street {
  pts: readonly Pt[];
  width: number;
}

const key = (p: Pt): string => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;

/**
 * GFX-MAP, step 100: where one stretch of a street goes on in a narrower one, what the narrower gains to come in over
 * `slope` m along for every metre the kerb moves, instead of in one step: rings to be joined to the road. Only where the
 * kerb moves by `least` m or more, the street goes more or less straight on (`turn`, rad), and nothing is in the way.
 */
export function tapers(streets: readonly Street[], rule: { slope: number; least: number; turn: number }, blocked: (p: Pt) => boolean): Pt[][] {
  const ends = new Map<string, { pts: readonly Pt[]; width: number; way: Pt }[]>();
  for (const s of streets) {
    if (s.pts.length < 2) continue;
    for (const pts of [s.pts, [...s.pts].reverse()]) {
      const [a, b] = [pts[0]!, pts[1]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const k = key(a);
      ends.set(k, [...(ends.get(k) ?? []), { pts, width: s.width, way: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }]);
    }
  }
  const out: Pt[][] = [];
  for (const at of ends.values())
    for (const thin of at) {
      // The one it goes on from: the straightest across the node.
      const from = at.filter((o) => o !== thin).sort((p, q) => p.way[0] * thin.way[0] + p.way[1] * thin.way[1] - (q.way[0] * thin.way[0] + q.way[1] * thin.way[1]))[0];
      if (!from || from.way[0] * thin.way[0] + from.way[1] * thin.way[1] > -Math.cos(rule.turn)) continue;
      const step = (from.width - thin.width) / 2;
      if (step < rule.least) continue;
      const long = step * rule.slope;
      const rings: Pt[][] = [];
      let s = 0;
      for (let i = 0; i + 1 < thin.pts.length && s < long; i++) {
        const [a, b] = [thin.pts[i]!, thin.pts[i + 1]!];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 0.01) continue;
        const part = Math.min(1, (long - s) / l);
        const c: Pt = [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];
        const n: Pt = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
        const [h0, h1] = [s, s + l * part].map((d) => thin.width / 2 + step * (1 - d / long)) as [number, number];
        rings.push([[a[0] - n[0] * h0, a[1] - n[1] * h0], [c[0] - n[0] * h1, c[1] - n[1] * h1], [c[0] + n[0] * h1, c[1] + n[1] * h1], [a[0] + n[0] * h0, a[1] + n[1] * h0]]);
        s += l * part;
      }
      // A street shorter than its taper would end in a step again.
      if (s < long - 0.01) continue;
      const clear = rings.every((r) => r.every((p, i) => [0, 0.25, 0.5, 0.75].every((t) => !blocked([p[0] + (r[(i + 1) % 4]![0] - p[0]) * t, p[1] + (r[(i + 1) % 4]![1] - p[1]) * t]))));
      if (clear) out.push(...rings);
    }
  return out;
}
