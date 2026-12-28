import { insides } from '../map/cells';

/**
 * GFX-MAP, step 261: a building that goes over a passage. The map has it as a low part on each side and a high part over
 * both; the rebuilt fronts are the low parts', as tall as the house, so over the mouth there was no wall at all, and the
 * old one, which shared its triangles with the fronts beside it, was gone. Each such stretch is made a front of its own,
 * from over the mouth to the roof, a slice of the one beside it (`splay.ts`).
 */
type XZ = [number, number];
interface Volume {
  ring: readonly number[];
  y0: number;
  y1: number;
}
export interface Over {
  a: XZ;
  b: XZ;
  top: number;
  ring: readonly number[];
}

/** Is (x, z) inside the closed ring of flat x, z pairs? */
export function inRing(r: ArrayLike<number>, x: number, z: number): boolean {
  let inside = false;
  const n = r.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = r[i * 2]!, zi = r[i * 2 + 1]!, xj = r[j * 2]!, zj = r[j * 2 + 1]!;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const boxOf = (r: readonly number[]): [number, number, number, number] => {
  const b: [number, number, number, number] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < r.length; i += 2) {
    b[0] = Math.min(b[0], r[i]!);
    b[1] = Math.max(b[1], r[i]!);
    b[2] = Math.min(b[2], r[i + 1]!);
    b[3] = Math.max(b[3], r[i + 1]!);
  }
  return b;
};

/** The stretches of the high parts' walls with nothing under them and nothing in front, a -> b with the open side at (-dz, dx). */
export function spansOver(walls: readonly Volume[], o: { least: number; from: number; to: number }): Over[] {
  const all = walls.map((w) => ({ w, box: boxOf(w.ring) }));
  const out: Over[] = [];
  const STEP = 0.1;
  for (const { w, box } of all) {
    if (w.y0 < o.from || w.y0 > o.to) continue;
    const near = all.filter((q) => q.w !== w && q.box[0] < box[1] + 1 && q.box[1] > box[0] - 1 && q.box[2] < box[3] + 1 && q.box[3] > box[2] - 1);
    const low = near.filter((q) => q.w.y0 <= 1 && q.w.y1 >= 2.5);
    const high = near.filter((q) => q.w.y1 > w.y0 + 1);
    const n = w.ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      let a: XZ = [w.ring[i * 2]!, w.ring[i * 2 + 1]!];
      let b: XZ = [w.ring[j * 2]!, w.ring[j * 2 + 1]!];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < o.least) continue;
      if (inRing(w.ring, (a[0] + b[0]) / 2 - ((b[1] - a[1]) / L) * 0.1, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / L) * 0.1)) [a, b] = [b, a];
      const [dx, dz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      const open = (s: number): boolean => {
        const [x, z] = [a[0] + dx * s, a[1] + dz * s];
        return !low.some((q) => inRing(q.w.ring, x + dz * 0.3, z - dx * 0.3)) && !high.some((q) => inRing(q.w.ring, x - dz * 0.7, z + dx * 0.7));
      };
      let from = -1;
      const count = Math.round(L / STEP);
      for (let k = 0; k <= count; k++) {
        const free = k < count && open(((k + 0.5) * L) / count);
        if (free && from < 0) from = k;
        if (!free && from >= 0) {
          const [s0, s1] = [(from * L) / count, (k * L) / count];
          if (s1 - s0 >= o.least) out.push({ a: [a[0] + dx * s0, a[1] + dz * s0], b: [a[0] + dx * s1, a[1] + dz * s1], top: w.y1, ring: w.ring });
          from = -1;
        }
      }
    }
  }
  return out;
}

/** The front that one of them carries on (the longest in line with it; else one it touches at a bend; else the nearest, of any height), and its ends moved to meet the fronts at either end; null if there is none. */
export function besideOver<F extends { a: readonly [number, number]; b: readonly [number, number]; h: number; party: boolean; podium: boolean }>(q: Over, fronts: readonly F[], o: { meet: number; touch: number; reach: number }): { mate: F; a: XZ; b: XZ } | null {
  const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
  const [dx, dz] = [(q.b[0] - q.a[0]) / L, (q.b[1] - q.a[1]) / L];
  let mate: F | null = null;
  let bent: F | null = null;
  let near: F | null = null;
  let least: number = o.reach;
  let most = 0;
  let [s0, s1] = [0, L];
  for (const f of fronts) {
    if (f.party || f.podium) continue;
    const gap = Math.min(Math.hypot(f.b[0] - q.a[0], f.b[1] - q.a[1]), Math.hypot(f.a[0] - q.b[0], f.a[1] - q.b[1]));
    if (gap < least) [near, least] = [f, gap];
    if (Math.abs(f.h - q.top) > 0.6) continue;
    const l = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
    if (((f.b[0] - f.a[0]) * dx + (f.b[1] - f.a[1]) * dz) / l < 0.97) {
      // Step 263: at a bend, one that ends just where this begins, or the other way about.
      if (gap < o.touch) bent ??= f;
      continue;
    }
    const at = (p: readonly [number, number]): [number, number] => [(p[0] - q.a[0]) * dx + (p[1] - q.a[1]) * dz, Math.abs((p[1] - q.a[1]) * dx - (p[0] - q.a[0]) * dz)];
    const [before, after] = [at(f.b), at(f.a)];
    const start = Math.abs(before[0]) < o.meet && before[1] < 0.5;
    const end = Math.abs(after[0] - L) < o.meet && after[1] < 0.5;
    if (!start && !end) continue;
    if (start) s0 = before[0];
    if (end) s1 = after[0];
    if (l > most) [mate, most] = [f, l];
  }
  mate ??= bent ?? near;
  return mate && { mate, a: [q.a[0] + dx * s0, q.a[1] + dz * s0], b: [q.a[0] + dx * s1, q.a[1] + dz * s1] };
}

/** Whether (x, z) is under a house and in none: in a passage. */
export function overhead(walls: readonly Volume[], o: { from: number; to: number }): (x: number, z: number) => boolean {
  const high = insides(walls.filter((w) => w.y0 >= o.from && w.y0 <= o.to));
  const low = insides(walls.filter((w) => w.y0 <= 1 && w.y1 >= 2.5));
  return (x, z) => high(x, z) && !low(x, z);
}
