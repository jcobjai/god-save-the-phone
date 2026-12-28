/** Fills outlines without a canvas, for the painter of tiles: lettering from `src/map/lettering.ts`. */
export type Pt = readonly [number, number];

/** An outline (M, L, Q, C, Z; absolute) as closed runs of straight lines, each curve in `steps`. */
export function flatten(d: string, steps = 8): Pt[][] {
  const out: Pt[][] = [];
  let run: Pt[] = [];
  for (const [, op, rest] of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    if (op === 'Z') continue;
    const n = rest!.trim().split(/[\s,]+/).map(Number);
    if (op === 'M') out.push((run = [[n[0]!, n[1]!]]));
    else if (op === 'L') run.push([n[0]!, n[1]!]);
    else {
      // Halfway points between points, over and over: a curve of either degree.
      const hull: Pt[] = [run[run.length - 1]!];
      for (let i = 0; i < n.length; i += 2) hull.push([n[i]!, n[i + 1]!]);
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        let q = hull;
        while (q.length > 1) q = q.slice(1).map((b, i): Pt => [q[i]![0] + (b[0] - q[i]![0]) * t, q[i]![1] + (b[1] - q[i]![1]) * t]);
        run.push(q[0]!);
      }
    }
  }
  return out;
}

/** How much of each pixel of a w by h window at (x0, y0) is inside, 0 to 1. Whatever is gone round more often one way than the other is in, so strokes may cross. */
export function coverage(runs: readonly (readonly Pt[])[], x0: number, y0: number, w: number, h: number, rows = 8): Float32Array {
  const out = new Float32Array(w * h);
  for (let r = 0; r < h * rows; r++) {
    const y = y0 + (r + 0.5) / rows;
    const hits: [x: number, way: number][] = [];
    for (const run of runs)
      for (let i = 0; i < run.length; i++) {
        const [a, b] = [run[i]!, run[(i + 1) % run.length]!];
        if (a[1] <= y !== b[1] <= y) hits.push([a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) - x0, b[1] > a[1] ? 1 : -1]);
      }
    hits.sort((p, q) => p[0] - q[0]);
    let round = 0;
    for (let i = 0; i + 1 < hits.length; i++) {
      round += hits[i]![1];
      if (!round) continue;
      const [from, to] = [Math.max(0, hits[i]![0]), Math.min(w, hits[i + 1]![0])];
      for (let x = Math.floor(from); x < to; x++) out[Math.floor(r / rows) * w + x]! += (Math.min(to, x + 1) - Math.max(from, x)) / rows;
    }
  }
  return out;
}
