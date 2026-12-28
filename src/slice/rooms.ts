import { GFX } from '../config';

type XZ = readonly [number, number];

export interface RoomRule {
  /** A shop's room, front to back (m), where the building is deep enough. */
  depth: number;
  /** Kept clear of the wall behind (m). */
  back: number;
  /** Kept clear of the middle, where a shop on the other face has the other half (m). */
  share: number;
  /** Never shallower (m): a window with something in it. */
  min: number;
}

/**
 * GFX-MAP: how far it is through a building from the wall a -> b, going the way (ix, iz) points, to the next wall of the
 * same ring. Every shop's room was 4.2 m deep whatever it stood in; in a building thinner than that the back wall of the
 * shop on the other face stood a hand behind this one's glass, and the window was a flat colour.
 */
export function wallBehind(ring: ArrayLike<number>, a: XZ, b: XZ, ix: number, iz: number): number {
  let best = Infinity;
  const n = ring.length / 2;
  for (const t of [0.1, 0.5, 0.9]) {
    const px = a[0] + (b[0] - a[0]) * t;
    const pz = a[1] + (b[1] - a[1]) * t;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const cx = ring[j * 2]!;
      const cz = ring[j * 2 + 1]!;
      const ex = ring[i * 2]! - cx;
      const ez = ring[i * 2 + 1]! - cz;
      const det = ex * iz - ez * ix;
      if (Math.abs(det) < 1e-9) continue;
      // p + s * i = c + u * e
      const s = (ex * (cz - pz) - ez * (cx - px)) / det;
      const u = (ix * (cz - pz) - iz * (cx - px)) / det;
      if (s > 0.05 && u >= 0 && u <= 1) best = Math.min(best, s);
    }
  }
  return best;
}

/** The room for a wall with `behind` m of building behind it; `shared`: a shop on the far face wants its half. */
export function roomDepth(behind: number, shared: boolean, rule: RoomRule): number {
  return Math.max(rule.min, Math.min(rule.depth, shared ? behind / 2 - rule.share : behind - rule.back));
}

/**
 * GFX-MAP, step 295: how far in the rooms behind a front's windows may go where its wall is thin and the open air is behind it (a
 * passage, a yard): 1.6 m of room in a metre of wall came out on the other side as grey boxes. Undefined: as they are.
 */
export function windowRoom({ a, b, behind }: { a: XZ; b: XZ; behind: number }, inside: (x: number, z: number) => boolean): number | undefined {
  const { thin, window } = GFX.room;
  if (behind > window + 0.1) return undefined;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [ix, iz] = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L];
  for (const t of [0.1, 0.3, 0.5, 0.7, 0.9])
    for (let d = behind + 0.2; d <= window + 0.3; d += 0.2) if (!inside(a[0] + (b[0] - a[0]) * t + ix * d, a[1] + (b[1] - a[1]) * t + iz * d)) return Math.max(thin, behind - 0.1);
  return undefined;
}

/** Step 323: how far straight in (m) it is indoors behind a window `wide` in the middle of the wall a -> b, as far as a window's room goes. */
export function behindWindow({ a, b }: { a: XZ; b: XZ }, wide: number, inside: (x: number, z: number) => boolean): number {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  let least = GFX.room.window + 0.1;
  for (const s of [-0.5, 0, 0.5])
    for (let d = 0.1; d < least; d += 0.1) if (!inside(a[0] + ux * (L / 2 + s * wide) + uz * d, a[1] + uz * (L / 2 + s * wide) - ux * d)) least = d;
  return least;
}

/** Step 295: how far in behind a front (m) an old wall that looks the other way is the building's back, which stays, and no part of the face, which goes. */
export const backAt = (behind: number): number => Math.min(1.1, Math.max(0.3, behind - 0.2));

/** Step 326: how far in front of a face (z, m) a triangle of an old wall is: the middle of the wall, which its other triangle shares, not its own. */
export const midDepth = (corners: readonly { z: number }[]): number => (Math.min(...corners.map((c) => c.z)) + Math.max(...corners.map((c) => c.z))) / 2;

/** Step 326: a wall as tall as a storey, or over the shops, that runs forward from a face (`way`: how far it looks the way the face does): the side of a house that stands out, not a part of the face. */
export function goesOff(corners: readonly { y: number; z: number }[], way: number): boolean {
  const low = Math.min(...corners.map((c) => c.y));
  return way < 0.5 && midDepth(corners) > 1.1 && (low > 5 || Math.max(...corners.map((c) => c.y)) - low > 3);
}

/**
 * Step 478: a part of the old house over the shops that is wholly before the new face (x along it, z out of it) and of no
 * other front (`others`, in the same frame): the ends and the parapet of an upper floor that stood out, left in the air.
 */
export function leftHanging(corners: readonly { x: number; y: number; z: number }[], length: number, others: readonly { a: XZ; b: XZ }[]): boolean {
  if (corners.some((c) => c.z < -0.15 || c.z > 2.3 || c.y < 5 || c.x < -0.3 || c.x > length + 0.3)) return false;
  const out = corners.reduce((m, c) => (c.z > m.z ? c : m));
  if (out.z < 0.3) return false;
  return others.every(({ a, b }) => {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((out.x - a[0]) * dx + (out.z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(a[0] + dx * t - out.x, a[1] + dz * t - out.z) > 0.4;
  });
}

/** Step 480: an old wall that starts at the top of a front `h` high and goes on up for a storey: another house's, behind it. */
export function overIt(corners: readonly { x: number; y: number; z: number }[], h: number): boolean {
  const ys = corners.map((c) => c.y);
  const [a, b] = [corners[0]!, corners.reduce((m, c) => (Math.hypot(c.x - corners[0]!.x, c.z - corners[0]!.z) > Math.hypot(m.x - corners[0]!.x, m.z - corners[0]!.z) ? c : m))];
  return Math.min(...ys) > h - 0.6 && Math.max(...ys) > h + 1.8 && Math.hypot(b.x - a.x, b.z - a.z) > 1.5;
}

/** Step 478: where a front's two chimneys stand, along it (share of its length) and behind it (m): `front.ts`. */
export const CHIMNEYS = [0.22, 0.8] as const;
export const CHIMNEY_BACK = 2.2;
/** Is there a roof under each of them? `roof`: is a building at least so high there. (A wing two metres deep has none.) */
export function chimneySeats({ a, b, h }: { a: XZ; b: XZ; h: number }, roof: (x: number, z: number, top: number) => boolean): [boolean, boolean] {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const on = (share: number): boolean =>
    [-0.55, 0.55].every((s) => [0.31, -0.31].every((d) => {
      const [along, back] = [L * share + s, CHIMNEY_BACK + d];
      return roof(a[0] + ux * along + uz * back, a[1] + uz * along - ux * back, h - 1.5);
    }));
  return [on(CHIMNEYS[0]), on(CHIMNEYS[1])];
}

/** Does another front stand on the far face, `behind` m through the building from a -> b, looking the other way. */
export function sharedBehind(a: XZ, b: XZ, ix: number, iz: number, behind: number, others: readonly { a: XZ; b: XZ }[]): boolean {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (const o of others) {
    const ol = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
    if (((o.b[0] - o.a[0]) * (b[0] - a[0]) + (o.b[1] - o.a[1]) * (b[1] - a[1])) / (ol * L) > -0.9) continue;
    const dx = (o.a[0] + o.b[0] - a[0] - b[0]) / 2;
    const dz = (o.a[1] + o.b[1] - a[1] - b[1]) / 2;
    if (Math.abs(dx * ix + dz * iz - behind) > 0.8) continue;
    if (Math.abs((dx * (b[0] - a[0]) + dz * (b[1] - a[1])) / L) < (L + ol) / 2 - 0.5) return true;
  }
  return false;
}

/**
 * Two fronts round a corner of one building: both rooms would fill the corner, each with a side wall a hand behind the
 * other's glass. Which end of `f` (0: a, 1: b) the room of `o` stands in, `depth` m deep; -1 if it does not.
 */
export function roomsMeet(f: { a: XZ; b: XZ }, o: { a: XZ; b: XZ }, depth: number): -1 | 0 | 1 {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const ol = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
  const fx = (f.b[0] - f.a[0]) / L;
  const fz = (f.b[1] - f.a[1]) / L;
  const ox = (o.b[0] - o.a[0]) / ol;
  const oz = (o.b[1] - o.a[1]) / ol;
  // Square corners only (15 degrees either way): at a sharper one the two floors would lie through each other.
  if (Math.abs(fx * ox + fz * oz) > 0.26) return -1;
  for (const e of [0, 1] as const) {
    const end = e ? f.b : f.a;
    if (Math.min(Math.hypot(o.a[0] - end[0], o.a[1] - end[1]), Math.hypot(o.b[0] - end[0], o.b[1] - end[1])) > 1.5) continue;
    // A metre along from the end and a metre in (inward is (z, -x) of a -> b).
    const px = end[0] + fx * (e ? -1 : 1) + fz - o.a[0];
    const pz = end[1] + fz * (e ? -1 : 1) - fx - o.a[1];
    const along = px * ox + pz * oz;
    const into = px * oz - pz * ox;
    if (along > 0 && along < ol && into > 0 && into < depth) return e;
  }
  return -1;
}

/**
 * Step 351: how far (m) past end `e` of `f` the front round the corner, `o`, stands at the least, over a room `depth` deep whose
 * back wall comes in by `pinch` there, and how far in from the street that front begins: the point of the corner is cut off. Null: no distance to speak of.
 */
export function pastEnd(f: { a: XZ; b: XZ }, o: { a: XZ; b: XZ }, e: 0 | 1, depth: number, pinch: number): { out: number; from: number } | null {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const [ux, uz] = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
  const end = e ? f.b : f.a;
  const way = e ? 1 : -1;
  /** Out past the end, and in from the street. */
  const at = (p: XZ): [number, number] => [((p[0] - end[0]) * ux + (p[1] - end[1]) * uz) * way, (p[0] - end[0]) * uz - (p[1] - end[1]) * ux];
  const [p, q] = [at(o.a), at(o.b)].sort((m, n) => m[1] - n[1]) as [[number, number], [number, number]];
  if (q[1] - p[1] < 0.5) return null;
  const from = Math.max(0, p[1]);
  if (from >= depth) return null;
  const line = (t: number): number => p[0] + ((q[0] - p[0]) * (t - p[1])) / (q[1] - p[1]) + (pinch * t) / depth;
  const out = Math.min(line(from), line(depth)) - 0.02;
  return out > 0.06 && out < GFX.room.past ? { out, from } : null;
}

/** Another shop at a corner: it has the corner ('before'), gives it up ('after'), or the corner is not square ('skew'). */
export interface AtCorner {
  length: number;
  kind: 'before' | 'after' | 'skew';
  /** How many of its ends are given up to shops before it. */
  taken: number;
}

/**
 * GFX-MAP, step 106: a room `depth` m deep, made shallower where it would take the whole of the shop round the corner, or
 * lie along behind its glass. A front of 5.3 m had nothing left when its neighbour took 4.2 m of it, so gave up nothing, and
 * both rooms stood in the same place, a blank wall behind one's window.
 */
export function cornerDepth(depth: number, corners: readonly AtCorner[], rule: { own: number; min: number; skew: number }): number {
  let d = depth;
  for (const c of corners) {
    const most = c.kind === 'before' ? c.length - 0.4 : c.kind === 'after' ? (c.length - rule.own) / Math.max(1, c.taken) : c.length * rule.skew;
    d = Math.min(d, Math.max(rule.min, most));
  }
  return d;
}

/** How much (0..1) of the room behind `f`, `depth` m deep, stands in the room behind `o`. */
export function roomShare(f: { a: XZ; b: XZ }, depth: number, o: { a: XZ; b: XZ }, deep: number): number {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const ol = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
  const [ux, uz] = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
  const [ox, oz] = [(o.b[0] - o.a[0]) / ol, (o.b[1] - o.a[1]) / ol];
  const [N, M] = [10, 6];
  let hit = 0;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const s = (L * (i + 0.5)) / N;
      const t = (depth * (j + 0.5)) / M;
      const px = f.a[0] + ux * s + uz * t - o.a[0];
      const pz = f.a[1] + uz * s - ux * t - o.a[1];
      const along = px * ox + pz * oz;
      const into = px * oz - pz * ox;
      if (along > 0 && along < ol && into > 0 && into < deep) hit++;
    }
  return hit / (N * M);
}

/**
 * GFX-MAP, step 107: how deep (`depth` at most) a room behind `f` can be before a metre or more of some other wall stands in
 * it. Buildings of the map data overlap: a guitar shop had the door and windows of a house for its back wall.
 */
export function wallWithin(f: { a: XZ; b: XZ }, depth: number, walls: readonly { a: XZ; b: XZ }[]): number {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const [ux, uz] = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
  let d = depth;
  for (const o of walls) {
    const [wx, wz] = [o.b[0] - o.a[0], o.b[1] - o.a[1]];
    const ol = Math.hypot(wx, wz);
    // One that looks the same way has its steps and its sills on this side of it.
    const clear = (wx * ux + wz * uz) / ol > 0.7 ? 0.6 : 0.1;
    const n = Math.max(4, Math.ceil(ol / 0.25));
    let near = Infinity;
    let inside = 0;
    for (let i = 0; i <= n; i++) {
      const px = o.a[0] + (wx * i) / n - f.a[0];
      const pz = o.a[1] + (wz * i) / n - f.a[1];
      const along = px * ux + pz * uz;
      const into = px * uz - pz * ux;
      if (along < 0.4 || along > L - 0.4 || into < 0.35 || into > depth) continue;
      inside++;
      near = Math.min(near, into);
    }
    if ((inside * ol) / n >= 1) d = Math.min(d, near - clear);
  }
  return d;
}

/** Half a pilaster: the glass, and the room, start this far in from each end of a front (m). */
export const ROOM_END = 0.34;

/**
 * GFX-MAP, step 235 (BUG-001, BUG-003): a room is square to its glass, a building need not be. At a sharp corner the side wall
 * of a shop came out through the house wall round it, a bare box on the pavement. How deep the room may be (`depth` at most,
 * `rule.min` at least), and how far (m) each end of its back wall comes in so that the side walls stay in the building, with
 * no less than `rule.left` of its width left at the back. `ends`: how far in from each end of the front the room starts.
 */
export function roomPinch(f: { a: XZ; b: XZ }, depth: number, inside: (x: number, z: number) => boolean, rule: { min: number; left: number }, ends: readonly [number, number] = [ROOM_END, ROOM_END]): { depth: number; pinch: [number, number] } {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const [ux, uz] = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
  const within = (s: number, t: number): boolean => inside(f.a[0] + ux * s + uz * t, f.a[1] + uz * s - ux * t);
  const wide = L - ends[0] - ends[1];
  const most = wide * (1 - rule.left);
  // Clear of the wall round the corner by this much; how fine it is looked at; how much shallower each time.
  const [WALL, STEP, LESS] = [0.15, 0.05, 0.35];
  /** How far in the side wall at end `e` has to be, `t` m back. */
  const past = (e: 0 | 1, t: number): number => {
    const at = (s: number): number => (e ? L - s : s);
    for (let p = 0; p <= most; p += STEP) if (within(at(ends[e] + p), t) && within(at(Math.max(0.02, ends[e] + p - WALL)), t)) return p;
    return Infinity;
  };
  for (let d = depth; ; d = Math.max(rule.min, d - LESS)) {
    const pinch: [number, number] = [0, 0];
    const rows = Math.max(2, Math.ceil(d / 0.6));
    for (let i = 1; i <= rows; i++) for (const e of [0, 1] as const) pinch[e] = Math.max(pinch[e], (past(e, (d * i) / rows) * rows) / i);
    const last = d <= rule.min;
    if (pinch[0] + pinch[1] <= most) {
      let clear = true;
      const n = Math.max(2, Math.ceil(wide / 0.5));
      for (let i = 1; i <= rows && clear; i++)
        for (let j = 0; j <= n && clear; j++) {
          const [x0, x1] = [ends[0] + (pinch[0] * i) / rows, L - ends[1] - (pinch[1] * i) / rows];
          clear = within(x0 + ((x1 - x0) * j) / n, (d * i) / rows);
        }
      if (clear || last) return { depth: d, pinch };
    } else if (last) return { depth: d, pinch: [Math.min(pinch[0], most / 2), Math.min(pinch[1], most / 2)] };
  }
}

/**
 * GFX-MAP, step 273: where the rooms of `others` (each `deep` m) and of `f` would stand in each other, a place is that shop's
 * whose glass is nearer: along the line that halves the corner between them, a hand clear on either side for the two walls.
 */
export function clearOf(f: { a: XZ; b: XZ }, others: readonly { a: XZ; b: XZ; deep: number }[]): (x: number, z: number) => boolean {
  const HAND = 0.06;
  const line = ({ a, b }: { a: XZ; b: XZ }) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { a, L, ux: (b[0] - a[0]) / L, uz: (b[1] - a[1]) / L };
  };
  const me = line(f);
  // (One that looks the same way laps this one or stands behind it: `coveredBy`.)
  const near = others.map((o) => ({ ...line(o), deep: o.deep })).filter((o) => o.ux * me.ux + o.uz * me.uz < 0.9);
  return (x, z) => {
    const into = (x - me.a[0]) * me.uz - (z - me.a[1]) * me.ux;
    return !near.some((o) => {
      const [px, pz] = [x - o.a[0], z - o.a[1]];
      const along = px * o.ux + pz * o.uz;
      const deep = px * o.uz - pz * o.ux;
      return along > 0 && along < o.L && deep > 0 && deep < o.deep + HAND && deep < into + HAND;
    });
  };
}

/** How wide the hall of an arcade is behind a front with `wide` m of glass: `mouth` between two windows, or all of it (`arcadeFront`). */
export const hallWide = (wide: number, mouth: number, flank: number): number => (wide - mouth >= flank * 2 ? mouth : wide);

/** Step 258: is a place in the hall of the arcade whose front is `f`, `depth` m deep, or in the thickness of its wall, or in the windows beside its mouth. */
export function hallOf(f: { a: XZ; b: XZ }, depth: number, mouth: number, flank = 0.9): (x: number, z: number) => boolean {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const [ux, uz] = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
  const half = hallWide(L - ROOM_END * 2, mouth, flank) / 2 + 0.12;
  return (x, z) => {
    const [px, pz] = [x - f.a[0], z - f.a[1]];
    const into = px * uz - pz * ux;
    const off = Math.abs(px * ux + pz * uz - L / 2);
    return into > 0 && ((into < depth + 0.12 && off < half) || (into < 0.7 && off < L / 2 - ROOM_END));
  };
}

/** How long a room is left on a front `length` m long that gives up `t0` and `t1` m at its ends. */
export function roomLeft(length: number, t0: number, t1: number): number {
  return Math.min(length - ROOM_END, length - t1) - Math.max(ROOM_END, t0);
}

/**
 * GFX-MAP, step 86: how far back (m, `full` at most) the wall that closes end `e` (0: a, 1: b) of a front may come before
 * it is in the room of a shop round the corner. At a sharp corner it came out through the shelves.
 */
export function returnReach(f: { a: XZ; b: XZ }, e: 0 | 1, shops: readonly { a: XZ; b: XZ; depth: number }[], full: number): number {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const ux = (f.b[0] - f.a[0]) / L;
  const uz = (f.b[1] - f.a[1]) / L;
  const end = e ? f.b : f.a;
  const STEP = 0.05;
  for (let t = 0; t < full; t += STEP)
    for (const x of [0, 0.2]) {
      const px = end[0] + (e ? -x : x) * ux + uz * t;
      const pz = end[1] + (e ? -x : x) * uz - ux * t;
      for (const o of shops) {
        const ol = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
        const ox = (o.b[0] - o.a[0]) / ol;
        const oz = (o.b[1] - o.a[1]) / ol;
        const along = (px - o.a[0]) * ox + (pz - o.a[1]) * oz;
        const into = (px - o.a[0]) * oz - (pz - o.a[1]) * ox;
        if (along > ROOM_END && along < ol - ROOM_END && into > 0 && into < o.depth) return Math.max(0, t - STEP);
      }
    }
  return full;
}

/** Step 304: how far back from its front's line the side of a house at end `e` can be seen, to where the next building begins (m). Nought with none within `full`: then it is a wall of its own on the map, windows and all, which is drawn. */
export function bareEnd(f: { a: XZ; b: XZ }, e: 0 | 1, inside: (x: number, z: number) => boolean, full: number): number {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const [ux, uz] = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
  const [x, z] = e ? [f.b[0] + ux * 0.25, f.b[1] + uz * 0.25] : [f.a[0] - ux * 0.25, f.a[1] - uz * 0.25];
  for (let d = 0; d < full; d += 0.1) if (inside(x + uz * (d + 0.05), z - ux * (d + 0.05))) return d;
  // Step 530: but where the house is not so deep itself, that wall is shorter than this one, which stands out behind it.
  if (indoorReach(f, e, inside, full) > full - 0.6) return 0;
  const s = e ? 1 : -1;
  for (const m of [0.6, 1.5, 3]) for (const d of [0.3, full / 2, full]) if (inside(x + ux * s * m + uz * d, z + uz * s * m - ux * d)) return 0;
  return full;
}

/** Step 285: how far back (m, `full` at most) the wall at end `e` of a front may go and still be in a building. */
export function indoorReach(f: { a: XZ; b: XZ }, e: 0 | 1, inside: (x: number, z: number) => boolean, full: number): number {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const [ux, uz] = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
  const [x, z] = e ? [f.b[0] - ux * 0.1, f.b[1] - uz * 0.1] : [f.a[0] + ux * 0.1, f.a[1] + uz * 0.1];
  for (let t = 0.2; t <= full + 0.05; t += 0.1) if (!inside(x + uz * t, z - ux * t)) return t - 0.1;
  return full;
}

/** The furthest apart (m) the ends of two shops are that still make one corner, cut off. */
const CUT = 3.4;

/**
 * Where the wall at end `e` of a front goes when it may not come back (`returnReach`): across the cut corner to the end of
 * the shop there, as (along this front, out from it) from that end. Null if no shop ends near, or its room is in between,
 * or there is nothing there but open ground (`indoors`).
 */
export function cornerJoin(f: { a: XZ; b: XZ }, e: 0 | 1, shops: readonly { a: XZ; b: XZ; depth: number }[], indoors?: (x: number, z: number) => boolean): [number, number] | null {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const ux = (f.b[0] - f.a[0]) / L;
  const uz = (f.b[1] - f.a[1]) / L;
  const end = e ? f.b : f.a;
  let best: XZ | null = null;
  let far = CUT;
  for (const o of shops)
    for (const q of [o.a, o.b]) {
      const d = Math.hypot(q[0] - end[0], q[1] - end[1]);
      if (d < far) [best, far] = [q, d];
    }
  if (!best || far < 0.3) return null;
  for (const t of [0.05, 0.25, 0.5, 0.75, 0.95])
    for (const o of shops) {
      const ol = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
      const px = end[0] + (best[0] - end[0]) * t - o.a[0];
      const pz = end[1] + (best[1] - end[1]) * t - o.a[1];
      const along = (px * (o.b[0] - o.a[0]) + pz * (o.b[1] - o.a[1])) / ol;
      const into = (px * (o.b[1] - o.a[1]) - pz * (o.b[0] - o.a[0])) / ol;
      // (Nor along its face, step 265: where two walls lap on one line it stood in front of the shop's window.)
      if (along > ROOM_END && along < ol - ROOM_END && into > (t > 0.1 && t < 0.9 ? -0.25 : 0.25) && into < o.depth) return null;
    }
  const dx = best[0] - end[0];
  const dz = best[1] - end[1];
  // Step 357: nor over open ground, with no house on either side of it: that is the mouth of a passage.
  if (indoors) {
    const [nx, nz] = [(-dz / far) * 0.5, (dx / far) * 0.5];
    const open = [0.3, 0.5, 0.7].filter((t) => ![1, -1].some((s) => indoors(end[0] + dx * t + nx * s, end[1] + dz * t + nz * s)));
    if (open.length > 1) return null;
  }
  return [dx * ux + dz * uz, dz * ux - dx * uz];
}

/** How far back (m, `full` at most) the wall that closes end `e` of a front may come, at any height, before it lies on or goes out through the face of another. */
export function faceReach(f: { a: XZ; b: XZ }, e: 0 | 1, others: readonly { a: XZ; b: XZ }[], full: number): number {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const ux = (f.b[0] - f.a[0]) / L;
  const uz = (f.b[1] - f.a[1]) / L;
  const end = e ? f.b : f.a;
  const STEP = 0.05;
  for (let t = STEP; t < full; t += STEP)
    for (const x of [0, 0.2]) {
      const px = end[0] + (e ? -x : x) * ux + uz * t;
      const pz = end[1] + (e ? -x : x) * uz - ux * t;
      for (const o of others) {
        const ol = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
        const along = ((px - o.a[0]) * (o.b[0] - o.a[0]) + (pz - o.a[1]) * (o.b[1] - o.a[1])) / ol;
        const into = ((px - o.a[0]) * (o.b[1] - o.a[1]) - (pz - o.a[1]) * (o.b[0] - o.a[0])) / ol;
        if (along > 0.1 && along < ol - 0.1 && into > -0.3 && into < 0.25) return t - STEP;
      }
    }
  return full;
}

/** GFX-MAP, step 340: is a place behind the wall of `f` no farther from it than from that of `o`, which meets it at a corner? */
export function nearerTo(f: { a: XZ; b: XZ }, o: { a: XZ; b: XZ }, x: number, z: number): boolean {
  const back = ({ a, b }: { a: XZ; b: XZ }): number => ((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
  return back(f) <= back(o) + 0.02;
}

/** GFX-MAP, step 309: how deep (`most` m at most) the hall behind an office's front a -> b may be, all of it `free`; undefined with no more than `least`. */
export function hallDepth({ a, b }: { a: XZ; b: XZ }, most: number, least: number, free: (x: number, z: number) => boolean): number | undefined {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const n = Math.max(2, Math.ceil((L - 0.4) / 0.6));
  const STEP = 0.2;
  let d = 0;
  for (; d < most - 1e-6; d += STEP) for (let i = 0; i <= n; i++) {
    const s = 0.2 + ((L - 0.4) * i) / n;
    // (A hand past it, for the wall behind.)
    const t = Math.min(most, d + STEP) + 0.12;
    if (!free(a[0] + ux * s + uz * t, a[1] + uz * s - ux * t)) return d > least + 0.3 ? d : undefined;
  }
  return most;
}

/** Step 309: how much (m) of the start and of the end of the front `f` is before the hall, `deep` m, of the front `o`: a window there `into` m deep would stand in it. */
export function hallOver(f: { a: XZ; b: XZ }, o: { a: XZ; b: XZ }, deep: number, into: number): [number, number] {
  const line = ({ a, b }: { a: XZ; b: XZ }): { x: number; z: number; ux: number; uz: number; L: number } => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return { x: a[0], z: a[1], ux: (b[0] - a[0]) / L, uz: (b[1] - a[1]) / L, L };
  };
  const [me, on] = [line(f), line(o)];
  const STEP = 0.1;
  const out: [number, number] = [0, 0];
  for (let s = STEP; s < me.L; s += STEP)
    for (let t = STEP; t <= into; t += STEP) {
      const [px, pz] = [me.x + me.ux * s + me.uz * t - on.x, me.z + me.uz * s - me.ux * t - on.z];
      const along = px * on.ux + pz * on.uz;
      const behind = px * on.uz - pz * on.ux;
      if (along <= 0 || along >= on.L || behind <= 0 || behind >= deep) continue;
      if (s < me.L / 2) out[0] = Math.max(out[0], s + STEP);
      else out[1] = Math.max(out[1], me.L - s + STEP);
      break;
    }
  return out;
}

/**
 * Step 360: how far (m, `full` at most) one can look in through a short front, clear of the rooms of the shops round it (each
 * `depth` m deep, begun `ends` m from its own ends). `side`: how much of the front at each end is no opening.
 */
export function behindGlass(f: { a: XZ; b: XZ }, rooms: readonly { a: XZ; b: XZ; depth: number; ends: readonly [number, number] }[], side: number, full: number): number {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const [ux, uz] = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
  const STEP = 0.05;
  const n = 8;
  for (let t = STEP; t < full; t += STEP)
    for (let i = 0; i <= n; i++) {
      const s = side + ((L - side * 2) * i) / n;
      const [x, z] = [f.a[0] + ux * s + uz * t, f.a[1] + uz * s - ux * t];
      for (const o of rooms) {
        const ol = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
        const [ox, oz] = [(o.b[0] - o.a[0]) / ol, (o.b[1] - o.a[1]) / ol];
        const [px, pz] = [x - o.a[0], z - o.a[1]];
        const along = px * ox + pz * oz;
        const into = px * oz - pz * ox;
        if (along > o.ends[0] && along < ol - o.ends[1] && into > 0 && into < o.depth) return t;
      }
    }
  return full;
}
