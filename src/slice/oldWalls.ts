/**
 * GFX-MAP, step 236: old walls that a rebuilt front would take away but may not yet, as they run on across a front that is
 * not rebuilt. They were asked about once, as the first front was made; when the last one was, it did not look that far, and
 * the old wall stood in front of the new shop for good, or not, by which way one had come.
 */
export class Waiting {
  /** Per old triangle, the fronts that want it gone. */
  private readonly of = new Map<number, number[]>();
  /** Those not asked about yet since they came, or since another front wanted them. */
  private readonly fresh = new Set<number>();

  get size(): number {
    return this.of.size;
  }

  add(tri: number, front: number): void {
    const l = this.of.get(tri);
    if (!l) this.of.set(tri, [front]);
    else if (!l.includes(front)) l.push(front);
    this.fresh.add(tri);
  }

  gone(tri: number): void {
    this.of.delete(tri);
    this.fresh.delete(tri);
  }

  /** Ask about each again: `take` says whether it has gone now. Fronts no longer `there` are dropped. `near`: where the answer can have changed (all of them, without it). */
  again(there: (front: number) => boolean, take: (tri: number, front: number) => boolean, near?: (tri: number) => boolean): void {
    for (const [t, fronts] of this.of) {
      if (near && !this.fresh.has(t) && !near(t)) continue;
      this.fresh.delete(t);
      const left = fronts.filter(there);
      if (!left.length || left.some((f) => take(t, f))) this.of.delete(t);
      else if (left.length < fronts.length) this.of.set(t, left);
    }
  }
}

interface P3 {
  x: number;
  y: number;
  z: number;
}

/** No front is shorter than this (m): an old wall longer than it may have a whole front between its corners. */
const SHORT = 3;
const at: P3 = { x: 0, y: 0, z: 0 };

/** Does an edge of this triangle (or sheet, its corners in turn) run through somewhere that is `within`. Its corners are not asked about. */
export function across(c: readonly P3[], within: (p: P3) => boolean): boolean {
  for (let i = 0; i < c.length; i++) {
    const [a, b] = [c[i]!, c[(i + 1) % c.length]!];
    const long = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (long < SHORT) continue;
    const n = Math.ceil(long / (SHORT / 2));
    for (let k = 1; k < n; k++) {
      at.x = a.x + ((b.x - a.x) * k) / n;
      at.y = a.y + ((b.y - a.y) * k) / n;
      at.z = a.z + ((b.z - a.z) * k) / n;
      if (within(at)) return true;
    }
  }
  return false;
}

/**
 * Step 359: the corners in turn of the upright sheet that two triangles make, if they are its halves: they share its
 * diagonal and lie in one plane. Null if not. It goes round as the first does, from the corner that only that one has.
 */
export function sheetOf<P extends P3>(a: readonly P[], b: readonly P[]): P[] | null {
  const same = (p: P3, q: P3): boolean => Math.abs(p.x - q.x) < 0.01 && Math.abs(p.y - q.y) < 0.01 && Math.abs(p.z - q.z) < 0.01;
  const far = (p: P3, q: P3): number => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
  const i = a.findIndex((p) => !b.some((q) => same(p, q)));
  const other = b.find((q) => !a.some((p) => same(p, q)));
  if (i < 0 || !other) return null;
  const [own, s, t] = [a[i]!, a[(i + 1) % 3]!, a[(i + 2) % 3]!];
  if (!b.some((q) => same(s, q)) || !b.some((q) => same(t, q))) return null;
  const long = far(s, t);
  if (long < Math.max(far(own, s), far(own, t), far(other, s), far(other, t))) return null;
  const [ux, uy, uz, vx, vy, vz] = [s.x - own.x, s.y - own.y, s.z - own.z, t.x - own.x, t.y - own.y, t.z - own.z];
  const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const n = Math.hypot(nx, ny, nz);
  if (n < 1e-6 || Math.abs(ny) > n * 0.5 || Math.abs((other.x - own.x) * nx + (other.y - own.y) * ny + (other.z - own.z) * nz) > n * 0.05) return null;
  return [own, s, other, t];
}

/** What is left of an old wall beside a new front (as far past a front's end as a corner of it may lie and be the front's), and what a new front has of one, for it to be cut there (m). */
const LEFT = 0.3;
const HAS = 1.5;

/** Step 359: where along an old wall of this length to cut it: at the ends of what the fronts before it cover (from, to), where enough is on both sides. */
export function cutsOf(length: number, covers: readonly (readonly [number, number])[]): number[] {
  const runs: [number, number][] = [];
  for (const [p, q] of covers.map(([p, q]) => [Math.max(0, p), Math.min(length, q)] as const).filter(([p, q]) => q > p).sort((u, v) => u[0] - v[0])) {
    const last = runs[runs.length - 1];
    if (last && p - last[1] < LEFT) last[1] = Math.max(last[1], q);
    else runs.push([p, q]);
  }
  return runs.filter(([p, q]) => q - p >= HAS).flatMap(([p, q]) => [...(p >= LEFT ? [p] : []), ...(length - q >= LEFT ? [q] : [])]);
}

/** A front makes its own sides as deep as this (m). */
const SIDE = 3.5;

/** Step 359: may a new front stand in for an old wall so long, which looks its way so much (1: the same, -1: the opposite)? `side`: it stands at an end of the front where that makes a side of its own. */
export const standsIn = (way: number, long: number, side: boolean): boolean => !long || way > 0.5 || (side && way > -0.5 && long <= SIDE);
