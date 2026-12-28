type XZ = readonly [number, number];

/** Smallest rectangle round a ring: centre, unit axis along its long side, length and width. */
export function fitRect(ring: readonly number[]): { c: XZ; u: XZ; L: number; W: number } {
  const n = ring.length / 2;
  let best = { c: [0, 0] as XZ, u: [1, 0] as XZ, L: 0, W: 0, area: Infinity };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const dx = ring[j * 2]! - ring[i * 2]!;
    const dz = ring[j * 2 + 1]! - ring[i * 2 + 1]!;
    const l = Math.hypot(dx, dz);
    if (l < 1) continue;
    const u: XZ = [dx / l, dz / l];
    let [a0, a1, b0, b1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let k = 0; k < n; k++) {
      const x = ring[k * 2]!;
      const z = ring[k * 2 + 1]!;
      const a = x * u[0] + z * u[1];
      const b = -x * u[1] + z * u[0];
      [a0, a1, b0, b1] = [Math.min(a0, a), Math.max(a1, a), Math.min(b0, b), Math.max(b1, b)];
    }
    const area = (a1 - a0) * (b1 - b0);
    if (area >= best.area) continue;
    const [am, bm] = [(a0 + a1) / 2, (b0 + b1) / 2];
    const c: XZ = [am * u[0] - bm * u[1], am * u[1] + bm * u[0]];
    best = a1 - a0 >= b1 - b0 ? { c, u, L: a1 - a0, W: b1 - b0, area } : { c, u: [-u[1], u[0]], L: b1 - b0, W: a1 - a0, area };
  }
  return { c: best.c, u: best.u, L: best.L, W: best.W };
}

/** Point the long axis at `toward` (so +x is the end facing it). */
export function facing(r: ReturnType<typeof fitRect>, toward: XZ | undefined): ReturnType<typeof fitRect> {
  if (!toward) return r;
  const d = (toward[0] - r.c[0]) * r.u[0] + (toward[1] - r.c[1]) * r.u[1];
  return d >= 0 ? r : { ...r, u: [-r.u[0], -r.u[1]] };
}

/** A small part that stands out from the side of a body, from x0 to x1 along it, on one side, so far (m). */
export interface Wing {
  x0: number;
  x1: number;
  side: -1 | 1;
  out: number;
}

/** Step 353: the rectangle of an outline's body, as wide as it is along most of its length, turned as `facing` has it, and what stands out from its sides. */
export function bodyRect(ring: readonly number[], toward: XZ | undefined): ReturnType<typeof fitRect> & { wings: Wing[] } {
  const r = facing(fitRect(ring), toward);
  const p = Array.from({ length: ring.length / 2 }, (_, i): XZ => {
    const [x, z] = [ring[i * 2]! - r.c[0], ring[i * 2 + 1]! - r.c[1]];
    return [x * r.u[0] + z * r.u[1], -x * r.u[1] + z * r.u[0]];
  });
  const STEP = 0.2;
  const n = Math.floor(r.L / STEP);
  const across = Array.from({ length: n }, (_, i): [number, number] => {
    const x = -r.L / 2 + ((i + 0.5) * r.L) / n;
    let [lo, hi] = [Infinity, -Infinity];
    p.forEach((a, k) => {
      const b = p[(k + 1) % p.length]!;
      if (a[0] > x === b[0] > x) return;
      const z = a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
      [lo, hi] = [Math.min(lo, z), Math.max(hi, z)];
    });
    return [lo, hi];
  });
  const middle = (l: number[]): number => l.sort((a, b) => a - b)[Math.floor(l.length / 2)]!;
  const [z0, z1] = [middle(across.map((q) => q[0])), middle(across.map((q) => q[1]))];
  const wings: Wing[] = [];
  for (const side of [-1, 1] as const) {
    let from = -1;
    let out = 0;
    for (let i = 0; i <= n; i++) {
      const past = i < n ? (side < 0 ? z0 - across[i]![0] : across[i]![1] - z1) : 0;
      if (past > 1) {
        if (from < 0) [from, out] = [i, 0];
        out = Math.max(out, past);
      } else if (from >= 0) {
        wings.push({ x0: -r.L / 2 + (from * r.L) / n, x1: -r.L / 2 + (i * r.L) / n, side, out });
        from = -1;
      }
    }
  }
  const m = (z0 + z1) / 2;
  return { c: [r.c[0] - r.u[1] * m, r.c[1] + r.u[0] * m], u: r.u, L: r.L, W: z1 - z0, wings };
}
