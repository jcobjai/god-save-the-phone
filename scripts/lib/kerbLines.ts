import type { Pt } from '../../src/map/geom2d';

/** A line along a kerb: its bends, whether it goes right round, and which kind of line it is. */
export interface KerbRun {
  pts: Pt[];
  closed: boolean;
  kind: number;
}

/**
 * GFX-MAP, step 95: where the painted lines at the kerb run. They were drawn beside the roads' middle lines, so they
 * stopped short of every corner. Here: along the outline of the road itself (`rings`, set in from the kerb). `kindAt`:
 * the line wanted at a place (from 1), 0 for none, -1 where none may be. A line goes on for `reach` m where none is
 * wanted (round the corner and into the side street), and one shorter than `least` m is left out.
 */
export function kerbRuns(rings: readonly (readonly Pt[])[], kindAt: (p: Pt) => number, rule: { step: number; reach: number; least: number }): KerbRun[] {
  const out: KerbRun[] = [];
  for (const ring of rings) {
    const at: { p: Pt; bend: boolean }[] = [];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / rule.step));
      for (let k = 0; k < n; k++) at.push({ p: k ? [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n] : a, bend: k === 0 });
    });
    const n = at.length;
    if (n < 3) continue;
    const next = (i: number): number => (i + 1) % n;
    const long = at.map((q, i) => Math.hypot(at[next(i)]!.p[0] - q.p[0], at[next(i)]!.p[1] - q.p[1]));
    const own = at.map((q, i) => kindAt([(q.p[0] + at[next(i)]!.p[0]) / 2, (q.p[1] + at[next(i)]!.p[1]) / 2]));
    const kind = [...own];
    for (const way of [1, -1])
      for (let i = 0; i < n; i++) {
        const [here, on] = [own[i]!, own[(i + way + n) % n]!];
        if (here < 1 || on !== 0) continue;
        for (let k = (i + way + n) % n, gone = 0; own[k] === 0 && (gone += long[k]!) <= rule.reach; k = (k + way + n) % n) if (kind[k] === 0) kind[k] = here;
      }
    // Begin where one kind gives way to another; if none does, it goes right round.
    const start = kind.findIndex((k, i) => k !== kind[(i + n - 1) % n]);
    if (start < 0) {
      if (kind[0]! > 0) out.push({ pts: at.filter((q) => q.bend).map((q) => q.p), closed: true, kind: kind[0]! });
      continue;
    }
    for (let i = 0; i < n; ) {
      const k = kind[(start + i) % n]!;
      const pts: Pt[] = [at[(start + i) % n]!.p];
      let gone = 0;
      for (; i < n && kind[(start + i) % n] === k; i++) {
        gone += long[(start + i) % n]!;
        const to = at[(start + i + 1) % n]!;
        const last = i + 1 >= n || kind[(start + i + 1) % n] !== k;
        if (to.bend || last) pts.push(to.p);
      }
      if (k > 0 && gone >= rule.least) out.push({ pts, closed: false, kind: k });
    }
  }
  return out;
}

/** A stripe `w` wide, `off` m to the left of a line, as quads (right side there and on, then left side back), mitred at the bends. */
export function band(pts: readonly Pt[], closed: boolean, off: number, w: number): [Pt, Pt, Pt, Pt][] {
  const n = pts.length;
  const way = (i: number): Pt | null => {
    if (!closed && (i < 0 || i >= n - 1)) return null;
    const [a, b] = [pts[(i + n) % n]!, pts[(i + 1 + n) % n]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const edge = (i: number, d: number): Pt => {
    const [u, v] = [way(i - 1) ?? way(i)!, way(i) ?? way(i - 1)!];
    const [mx, my] = [-(u[1] + v[1]), u[0] + v[0]];
    // As far as the mitre needs, but no spike at a sharp turn.
    const k = d / Math.max(0.5, mx * -v[1] + my * v[0]);
    return [pts[i % n]![0] + mx * k, pts[i % n]![1] + my * k];
  };
  const [lo, hi] = [off - w / 2, off + w / 2];
  return Array.from({ length: closed ? n : n - 1 }, (_, i) => {
    const j = (i + 1) % n;
    return [edge(i, lo), edge(j, lo), edge(j, hi), edge(i, hi)];
  });
}
