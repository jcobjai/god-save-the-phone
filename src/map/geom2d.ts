/** Small 2D polygon helpers. Points are [a, b] pairs in any consistent planar frame. */
export type Pt = readonly [number, number];

/** Signed area; positive when the ring is counter-clockwise (in a frame where the 2nd axis points "up"). */
export function signedArea(ring: readonly Pt[]): number {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const p = ring[j]!;
    const q = ring[i]!;
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

export function orient(ring: readonly Pt[], ccw: boolean): Pt[] {
  return signedArea(ring) > 0 === ccw ? [...ring] : [...ring].reverse();
}

export function pointInRing(p: Pt, ring: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) {
      inside = !inside;
    }
  }
  return inside;
}

/** Area-weighted centroid; falls back to the vertex mean for degenerate rings. */
/** From a point to the nearest of a line between two (m). */
export function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - a[0] - dx * k, p[1] - a[1] - dz * k);
}

export function centroid(ring: readonly Pt[]): Pt {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const p = ring[j]!;
    const q = ring[i]!;
    const f = p[0] * q[1] - q[0] * p[1];
    a += f;
    cx += (p[0] + q[0]) * f;
    cy += (p[1] + q[1]) * f;
  }
  if (Math.abs(a) < 1e-9) {
    let sx = 0;
    let sy = 0;
    for (const p of ring) {
      sx += p[0];
      sy += p[1];
    }
    return [sx / Math.max(ring.length, 1), sy / Math.max(ring.length, 1)];
  }
  return [cx / (3 * a), cy / (3 * a)];
}

function segDistSq(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len));
  const ex = p[0] - (a[0] + t * dx);
  const ey = p[1] - (a[1] + t * dy);
  return ex * ex + ey * ey;
}

/** Douglas–Peucker on an open polyline. */
export function simplifyLine(pts: readonly Pt[], tolerance: number): Pt[] {
  if (pts.length <= 2) return [...pts];
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  const tolSq = tolerance * tolerance;
  while (stack.length) {
    const [lo, hi] = stack.pop()!;
    let worst = -1;
    let worstD = tolSq;
    for (let i = lo + 1; i < hi; i++) {
      const d = segDistSq(pts[i]!, pts[lo]!, pts[hi]!);
      if (d > worstD) {
        worstD = d;
        worst = i;
      }
    }
    if (worst >= 0) {
      keep[worst] = 1;
      stack.push([lo, worst], [worst, hi]);
    }
  }
  return pts.filter((_, i) => keep[i] === 1);
}

/** Simplify a closed ring (no repeated closing point). Returns [] if it collapses below a triangle. */
export function simplifyRing(ring: readonly Pt[], tolerance: number): Pt[] {
  if (ring.length < 4) return ring.length === 3 ? [...ring] : [];
  // Split at the vertex farthest from vertex 0 so both halves have fixed, meaningful endpoints.
  let far = 1;
  let farD = -1;
  for (let i = 1; i < ring.length; i++) {
    const dx = ring[i]![0] - ring[0]![0];
    const dy = ring[i]![1] - ring[0]![1];
    const d = dx * dx + dy * dy;
    if (d > farD) {
      farD = d;
      far = i;
    }
  }
  const a = simplifyLine(ring.slice(0, far + 1), tolerance);
  const b = simplifyLine([...ring.slice(far), ring[0]!], tolerance);
  const out = [...a.slice(0, -1), ...b.slice(0, -1)];
  return out.length >= 3 ? out : [];
}

/** Deterministic 0..1 hash of an integer id and a salt (for stable per-feature variation). */
export function hash01(id: number, salt = 0): number {
  let h = (Math.imul(id | 0, 0x9e3779b1) ^ Math.imul((salt + 1) | 0, 0x85ebca6b)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39) >>> 0;
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
