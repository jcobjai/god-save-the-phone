import { RETURN } from './ends';

type XZ = readonly [number, number];

export interface Lone {
  a: XZ;
  b: XZ;
  /** The way it looks. */
  n: XZ;
  length: number;
  /** Which of the walls asked about it is a part of. */
  of: number;
}

interface Built {
  a: XZ;
  b: XZ;
  free: readonly [boolean, boolean];
  party: boolean;
}

/** The least of a wall that is asked about, and of a part of one (m). */
const LEAST = 0.8;
const PART = 1.2;
/** How near the end of a part the end of a front is that it is taken to (m). */
const MEETS = 0.7;
/** How far before a front's own side a wall may come and still be closed by it (m). */
const PROUD = 0.15;
/** A building lower than this is a shop unit (m). */
const TALL = 4.6;

/**
 * GFX-MAP, step 307: the walls of the map with open ground before them for which nothing is built: too short, or in the
 * angle of a court. The old wall there touches a new front at each end, so it went with their old faces, and one looked
 * into the block, at the backs of its rooms. These stay. (Not one that a front's own free end closes: `ends.ts`.)
 * `near`: the fronts about a wall. `slants` (step 750): and those that do go back from a free end, but at a slant, before the side it was given.
 * `topAt`: how high the building is at a wall, with what stands on that part of it.
 */
export function loneWalls(walls: readonly { ring: ArrayLike<number>; y0: number; y1: number }[], near: (a: XZ, b: XZ) => readonly Built[], inside: (x: number, z: number) => boolean, slants = false, topAt?: (of: number, x: number, z: number) => number): Lone[] {
  const out: Lone[] = [];
  for (const [of, { ring: r, y0, y1 }] of walls.entries()) {
    if (y0 > 1 || y1 < (topAt ? 2.5 : TALL)) continue;
    const m = r.length / 2;
    let area = 0;
    for (let i = 0, j = m - 1; i < m; j = i++) area += r[j * 2]! * r[i * 2 + 1]! - r[i * 2]! * r[j * 2 + 1]!;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      const a: XZ = [r[i * 2]!, r[i * 2 + 1]!];
      const b: XZ = [r[j * 2]!, r[j * 2 + 1]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < LEAST) continue;
      if (topAt && y1 < TALL && topAt(of, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) < TALL) continue;
      const s = area > 0 ? 1 : -1;
      const n: XZ = [((b[1] - a[1]) / length) * s, (-(b[0] - a[0]) / length) * s];
      // Step 333: asked every quarter of a metre: a long wall may be behind the next house for most of its length, or have a front along a part of it.
      const [vx, vz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const about = near(a, b).filter((f) => !f.party);
      // (Those that look the same way, with how each goes: the only ones that can stand before it.)
      const before = about.flatMap((f) => {
        const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
        const [ux, uz] = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
        return n[1] * ux - n[0] * uz > 0.8 ? [{ x: f.a[0], z: f.a[1], ux, uz, L }] : [];
      });
      const shut = about.flatMap((f) => {
        const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
        const [ux, uz] = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
        return ([f.a, f.b] as const).flatMap((p, e) => {
          if (!f.free[e] || (e ? 1 : -1) * (ux * n[0] + uz * n[1]) <= 0.5) return [];
          if (slants) {
            const back = Math.hypot(p[0] - a[0], p[1] - a[1]) < 0.7 ? 1 : -1;
            if ((e ? 1 : -1) * back * (ux * vx + uz * vz) * Math.min(length, RETURN) > PROUD) return [];
          }
          if (Math.hypot(p[0] - a[0], p[1] - a[1]) < 0.7) return [[0, RETURN] as const];
          return Math.hypot(p[0] - b[0], p[1] - b[1]) < 0.7 ? [[length - RETURN, length] as const] : [];
        });
      });
      const bare = (s: number): boolean => {
        const [x, z] = [a[0] + vx * s, a[1] + vz * s];
        // (What costs least is asked first.)
        if (shut.some(([from, to]) => s > from && s < to)) return false;
        const fronted = before.some((f) => {
          const along = (x - f.x) * f.ux + (z - f.z) * f.uz;
          return along > -0.2 && along < f.L + 0.2 && Math.abs((z - f.z) * f.ux - (x - f.x) * f.uz) < 0.8;
        });
        return !fronted && !inside(x + n[0] * 0.5, z + n[1] * 0.5);
      };
      const steps = Math.max(3, Math.round(length / 0.25));
      const on = (k: number): number => ((k + 0.5) / steps) * length;
      for (let k = 0; k < steps; k++) {
        if (!bare(on(k))) continue;
        const from = k;
        while (k + 1 < steps && bare(on(k + 1))) k++;
        const long = ((k + 1 - from) / steps) * length;
        if (long < (long > length - 0.3 ? LEAST : PART)) continue;
        const at = (q: number): XZ => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
        // Step 334: to where the front it meets begins, or a little way in behind the next house: a crack beside it shows the sky.
        const to = (d: number, way: 1 | -1): number => {
          let [best, end] = [MEETS, Math.max(0, Math.min(length, d + way * 0.3))];
          for (const f of about)
            for (const p of [f.a, f.b]) {
              const s = (p[0] - a[0]) * vx + (p[1] - a[1]) * vz;
              if (Math.abs((p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]) > 0.8 || Math.abs(s - d) >= best || s < -0.1 || s > length + 0.1) continue;
              [best, end] = [Math.abs(s - d), s];
            }
          return end;
        };
        const [p, q] = [to((from / steps) * length, -1), to(((k + 1) / steps) * length, 1)];
        out.push({ a: at(p / length), b: at(q / length), n, length: q - p, of });
      }
    }
  }
  return out;
}

/** Step 750: is an end of a part of a wall at a corner of its building: where it is not, the wall goes on, and has no side to close (it would stand across a room behind). */
export function atCorner(ring: ArrayLike<number>, p: XZ): boolean {
  for (let i = 0; i < ring.length; i += 2) if (Math.hypot(ring[i]! - p[0], ring[i + 1]! - p[1]) < 0.35) return true;
  return false;
}

/** Is an old face with its middle at x, z that looks the way nx, nz a part of this wall? */
export function onLone(w: Lone, x: number, z: number, nx: number, nz: number): boolean {
  if (nx * w.n[0] + nz * w.n[1] < 0.9) return false;
  const [dx, dz] = [x - w.a[0], z - w.a[1]];
  if (Math.abs(dx * w.n[0] + dz * w.n[1]) > 0.15) return false;
  const along = (dx * (w.b[0] - w.a[0]) + dz * (w.b[1] - w.a[1])) / w.length;
  return along > -0.05 && along < w.length + 0.05;
}
