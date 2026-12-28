type XZ = readonly [number, number];

/** A street front as far as this needs it: its ends (the street is on the side (-dz, dx) of a -> b) and how far off its street is. */
export interface Wall {
  a: XZ;
  b: XZ;
  road: number;
}

/**
 * Does this wall face into the building behind it? True when walls running the other way, on its line or up to `inside` m
 * within it (overlapping blocks), and nearer their own street, cover more than `share` of its length between them. Two
 * blocks back to back are rarely cut into the same lengths, so this goes by how much is covered, not by matching ends.
 */
export function backsOnto(f: Wall, others: readonly Wall[], inside = 1.6, ahead = 0.4, share = 0.6): boolean {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  if (L < 1e-6) return false;
  const dx = (f.b[0] - f.a[0]) / L;
  const dz = (f.b[1] - f.a[1]) / L;
  let covered = 0;
  for (const o of others) {
    if (o === f || o.road >= f.road) continue;
    const ol = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
    if (ol < 1e-6 || ((o.b[0] - o.a[0]) * dx + (o.b[1] - o.a[1]) * dz) / ol > -0.97) continue;
    // Towards f's street: positive is in front of it (across an alley), negative is within it.
    const off = ((o.a[0] + o.b[0]) / 2 - f.a[0]) * -dz + ((o.a[1] + o.b[1]) / 2 - f.a[1]) * dx;
    if (off > ahead || off < -inside) continue;
    const t0 = (o.a[0] - f.a[0]) * dx + (o.a[1] - f.a[1]) * dz;
    const t1 = (o.b[0] - f.a[0]) * dx + (o.b[1] - f.a[1]) * dz;
    covered += Math.max(0, Math.min(L, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1)));
  }
  return covered > share * L;
}

/** GFX-MAP, step 275: does another building stand within `reach` m of the whole foot of this wall? (`inside`: is a place in a building.) */
export function shutIn({ a, b }: { a: XZ; b: XZ }, inside: (x: number, z: number) => boolean, reach: number): boolean {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const n = Math.max(2, Math.ceil(L / 0.5));
  for (let k = 0; k < n; k++) {
    const s = ((k + 0.5) / n) * L;
    let hit = false;
    for (let d = 0.1; d <= reach && !hit; d += 0.1) hit = inside(a[0] + ux * s - uz * d, a[1] + uz * s + ux * d);
    if (!hit) return false;
  }
  return true;
}

/** Step 552: how high (m, no more than `top`) other buildings stand that close before all of it, by the lowest of them; 0: they do not. */
export function roofBefore(f: { a: XZ; b: XZ }, top: number, inside: (x: number, z: number, y: number) => boolean, reach: number): number {
  if (!shutIn(f, (x, z) => inside(x, z, 0), reach)) return 0;
  let [from, to] = [0, top];
  while (to - from > 0.2) {
    const y = (from + to) / 2;
    if (shutIn(f, (x, z) => inside(x, z, y), reach)) from = y;
    else to = y;
  }
  return from;
}

/** GFX-MAP, step 495: does another building come within `reach` m of any of the foot of this wall, but for its very ends? What stands before it would stand in there. */
export function pinched({ a, b }: { a: XZ; b: XZ }, inside: (x: number, z: number) => boolean, reach: number): boolean {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  for (let s = 0.4; s <= L - 0.4; s += 0.4) for (let d = 0.25; d <= reach; d += 0.15) if (inside(a[0] + ux * s - uz * d, a[1] + uz * s + ux * d)) return true;
  return false;
}

/** What `buriedIn` needs of a front: its ends, its height (m), and whether it is a wall without a shop. */
export interface Face {
  a: XZ;
  b: XZ;
  h: number;
  side?: boolean;
}

/**
 * GFX-MAP, step 86: does this front stand on the face of others that look the same way, or up to `room` m behind it? A
 * building and a part of it are often two blocks cut into different lengths, and both had a shop, one through the other.
 * True when others at least as tall cover more than `share` of its length.
 */
export function buriedIn(f: Face, others: readonly Face[], room: number, share = 0.9): boolean {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  if (L < 1e-6) return false;
  const dx = (f.b[0] - f.a[0]) / L;
  const dz = (f.b[1] - f.a[1]) / L;
  const spans: [number, number][] = [];
  for (const o of others) {
    if (o === f || o.h < f.h - 0.6) continue;
    const ol = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
    if (ol < 1e-6 || ((o.b[0] - o.a[0]) * dx + (o.b[1] - o.a[1]) * dz) / ol < 0.97) continue;
    // How far in front of this one the other stands.
    const off = ((o.a[0] + o.b[0]) / 2 - f.a[0]) * -dz + ((o.a[1] + o.b[1]) / 2 - f.a[1]) * dx;
    if (off < -0.15 || off > room || (off < 0.4 && o.side && !f.side)) continue;
    const t0 = Math.max(0, (o.a[0] - f.a[0]) * dx + (o.a[1] - f.a[1]) * dz);
    const t1 = Math.min(L, (o.b[0] - f.a[0]) * dx + (o.b[1] - f.a[1]) * dz);
    if (t1 > t0) spans.push([t0, t1]);
  }
  // Covered once, however many cover it.
  let covered = 0;
  let to = 0;
  for (const [t0, t1] of spans.sort((p, q) => p[0] - q[0])) {
    covered += Math.max(0, t1 - Math.max(t0, to));
    to = Math.max(to, t1);
  }
  return covered > share * L;
}

/** A front as `coveredBy` needs it. `id` settles which of two gives way where all else is equal. */
export interface Placed {
  a: XZ;
  b: XZ;
  id: number;
}

/**
 * GFX-MAP, step 237: the part of front `f` (from, to; m along it) that `o`, looking the same way, stands in front of by no
 * more than `ahead` m; null if none. Mapped buildings overlap by a hand or two, and the shop of the one behind showed inside
 * the window of the one before it: its posts, its glass, the railings of its area. (The one behind is often taller, so its
 * upper floors are wanted; `buriedIn` is for one hidden altogether.) On one line, the shorter gives way.
 */
export function coveredBy(f: Placed, o: Placed, ahead = 0.9): [number, number] | null {
  const lap = beside(f, o);
  if (!lap) return null;
  const [from, to, off] = lap;
  const LINE = 0.02;
  if (off > ahead || off < -LINE) return null;
  if (off <= LINE && givesWay(f, o)) return null;
  return [from, to];
}

/** Of two on one line: does `o` give way to `f`? The shorter does. */
const givesWay = (f: Placed, o: Placed): boolean => {
  const [L, ol] = [f, o].map(({ a, b }) => Math.hypot(b[0] - a[0], b[1] - a[1])) as [number, number];
  return Math.abs(ol - L) > 0.05 ? ol < L : o.id > f.id;
};

/** Of two that look the same way: from where to where (m along `f`) they are side by side, and how far in front of `f` the other is there. */
function beside(f: Placed, o: Placed): [from: number, to: number, off: number] | null {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const ol = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
  if (L < 1e-6 || ol < 1e-6) return null;
  const dx = (f.b[0] - f.a[0]) / L;
  const dz = (f.b[1] - f.a[1]) / L;
  if (((o.b[0] - o.a[0]) * dx + (o.b[1] - o.a[1]) * dz) / ol < 0.97) return null;
  const at = (p: XZ): [number, number] => [(p[0] - f.a[0]) * dx + (p[1] - f.a[1]) * dz, (p[1] - f.a[1]) * dx - (p[0] - f.a[0]) * dz];
  const [[s0, z0], [s1, z1]] = [at(o.a), at(o.b)];
  const from = Math.max(0, s0);
  const to = Math.min(L, s1);
  if (to - from < 0.6) return null;
  // How far in front it is where the two are side by side.
  return [from, to, z0 + ((z1 - z0) * ((from + to) / 2 - s0)) / (s1 - s0)];
}

/** A front as `lapped` needs it: `over`: what is under it is open, up to there. */
export interface Lapping extends Placed {
  h: number;
  side?: boolean;
  over?: number;
}

/**
 * GFX-MAP, step 374: the part of front `f` (m along it, m up) that `o` stands in front of, whatever each is, to be cut out of it; null if none. One house
 * is in front of the next by a finger, and both were built: a sill across a door, a window full of bricks. (`coveredBy` is for what is in the shop.)
 * Between a front and a blank side wall within `finger` m of each other it is the blank one that gives way.
 */
export function lapped(f: Lapping, o: Lapping, ahead = 0.9, finger = 0.12): { x0: number; x1: number; y0: number; y1: number } | null {
  const lap = beside(f, o);
  if (!lap) return null;
  const [x0, x1, off] = lap;
  const LINE = 0.02;
  if (off > ahead || off < -finger) return null;
  const near = off <= finger;
  if (near && !!f.side !== !!o.side) {
    if (!f.side) return null;
  } else if (off < -LINE || (off <= LINE && givesWay(f, o))) return null;
  // (Down behind the other's parapet a little, unless they are as good as in one plane.)
  const [y0, y1] = [o.over ?? 0, o.h - (Math.abs(off) < 0.05 ? 0.1 : 0.5)];
  return y1 - y0 < 0.5 ? null : { x0, x1, y0, y1 };
}

/** Step 268: how far (m) the start of `o` is from the end of `f` where it carries on the same wall, end to end or lapping it; null where it does not. */
export function carriesOn(f: Placed, o: Placed): number | null {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const ol = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
  if (L < 1e-6 || ol < 1e-6) return null;
  const dx = (f.b[0] - f.a[0]) / L;
  const dz = (f.b[1] - f.a[1]) / L;
  if (((o.b[0] - o.a[0]) * dx + (o.b[1] - o.a[1]) * dz) / ol <= 0.97) return null;
  const gap = Math.hypot(o.a[0] - f.b[0], o.a[1] - f.b[1]);
  if (gap < 0.4) return gap;
  if (!coveredBy(f, o) && !coveredBy(o, f)) return null;
  const along = (p: XZ): number => (p[0] - f.a[0]) * dx + (p[1] - f.a[1]) * dz;
  return along(o.a) > 0 && along(o.a) < L && along(o.b) > L ? L - along(o.a) : null;
}

/** Spans of one front in order, those that touch (or stop `near` m short of each other or of an end) as one. */
export function joined(spans: readonly (readonly [number, number])[], length: number, near = 0.4): [number, number][] {
  const out: [number, number][] = [];
  for (const [a, b] of [...spans].sort((p, q) => p[0] - q[0])) {
    const last = out[out.length - 1];
    if (last && a - last[1] < near) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out.map(([a, b]) => [a < near ? 0 : a, b > length - near ? length : b]);
}

/**
 * GFX-MAP, step 297: is this old wall (its corners on the ground, and the way it faces) the step at the end of one of `fronts`
 * to a wall that stands further out, with no front closing its own end at the outer foot? Nothing is built for it, so it
 * stays: gone, one looked into the block through the crack.
 */
export function stepAlone(foot: readonly XZ[], way: XZ, fronts: readonly { a: XZ; b: XZ; free: readonly [boolean, boolean]; splay?: boolean }[]): boolean {
  for (const f of fronts) {
    if (f.splay) continue;
    const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
    const [dx, dz] = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
    if (Math.abs(way[1] * dx - way[0] * dz) > 0.3) continue;
    const at = foot.map((p) => [(p[0] - f.a[0]) * dx + (p[1] - f.a[1]) * dz, (p[1] - f.a[1]) * dx - (p[0] - f.a[0]) * dz] as const);
    if (!at.every(([x]) => x > L - 0.12 && x < L + 0.5) && !at.every(([x]) => x < 0.12 && x > -0.5)) continue;
    const out = at.reduce((m, [, z], i) => (z > at[m]![1] ? i : m), 0);
    if (at[out]![1] < 0.3 || at[out]![1] > 1.3 || at.some(([, z]) => z < -0.3)) continue;
    const p = foot[out]!;
    if (!fronts.some((o) => o !== f && [o.a, o.b].some((q, e) => o.free[e] && Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.35))) return true;
  }
  return false;
}

/**
 * GFX-MAP, step 298: is this old face a flat roof, at `y`, looking up by `up` (its normal's y)? `at`: its corners from the
 * start of a front `length` m long and `h` m high, along it and out from it. No front builds one, so it stays: its own
 * house's, or another's that only touches it. (A ledge or a coping is narrow; and one in the house below its top would be
 * a floor across a new room.)
 */
export function roofStays(h: number, length: number, y: number, up: number, at: readonly XZ[]): boolean {
  if (up < 0.9) return false;
  const [a, b, c] = [at[0]!, at[1]!, at[2]!];
  const side = (p: XZ, q: XZ): number => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const wide = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / Math.max(side(a, b), side(b, c), side(c, a), 1e-6);
  if (wide < 0.8) return false;
  const [x, z] = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
  return y > h - 0.35 || x < 0 || x > length || z > 0;
}

/** Step 422: how much (m) of a front `length` m long, from its end `e`, stands behind others (`spans` as `joined` gives them). */
export function endHidden(spans: readonly (readonly [number, number])[], length: number, e: 0 | 1): number {
  const s = spans[e ? spans.length - 1 : 0];
  if (!s) return 0;
  if (e) return s[1] === length ? length - s[0] : 0;
  return s[0] === 0 ? s[1] : 0;
}

/** Step 451: does one of these walls begin or end at `p`? */
export const endsAt = (p: XZ, walls: readonly { readonly a: XZ; readonly b: XZ }[]): boolean =>
  walls.some((w) => [w.a, w.b].some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.6));

/** Step 454: how high the house goes at (x, z) on the wall of a part `y1` high: what stands on that, and on that again, with its own wall there. */
export function raisedTop(raised: readonly { y0: number; y1: number; ring: ArrayLike<number> }[], y1: number, x: number, z: number): number {
  let top = y1;
  const here = raised.filter((u) => {
    if (u.y0 < y1 - 0.3) return false;
    const n = u.ring.length / 2;
    for (let i = 0; i < n; i++) {
      const [ax, az, bx, bz] = [u.ring[i * 2]!, u.ring[i * 2 + 1]!, u.ring[((i + 1) % n) * 2]!, u.ring[((i + 1) % n) * 2 + 1]!];
      const [dx, dz] = [bx - ax, bz - az];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(ax + dx * t - x, az + dz * t - z) < 0.6) return true;
    }
    return false;
  });
  for (let more = true; more; ) {
    more = false;
    for (const u of here)
      if (Math.abs(u.y0 - top) <= 0.3 && u.y1 > top) {
        top = u.y1;
        more = true;
      }
  }
  return top;
}
