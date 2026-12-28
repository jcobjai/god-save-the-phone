import { inRing, spansOver } from './over';

/**
 * GFX-MAP, step 470: a house with a lower one right before it (a shop of one storey, a shed, a lean-to in a lane). What of its
 * wall stands over that roof had nothing built for it, since on the ground it opens into the other: it was the bake's flat
 * face, among houses with real windows. Each such stretch is a front of its own from the roof up, as over a passage (`over.ts`).
 */
type XZ = [number, number];
interface Volume {
  ring: readonly number[];
  y0: number;
  y1: number;
}
export interface Behind {
  a: XZ;
  b: XZ;
  /** The roof before it, and its own (m). */
  foot: number;
  top: number;
  ring: readonly number[];
  /** Step 501: there is nothing under it. */
  air?: true;
}

/** Those stretches, a -> b with the open side at (-dz, dx). `least`: m long; `rise`: so much over a roof no higher than `most`. */
export function spansBehind(walls: readonly Volume[], o: { least: number; rise: number; most: number }): Behind[] {
  const CELL = 16;
  const by = new Map<number, Volume[]>();
  for (const w of walls) {
    let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < w.ring.length; i += 2) {
      [x0, x1] = [Math.min(x0, w.ring[i]!), Math.max(x1, w.ring[i]!)];
      [z0, z1] = [Math.min(z0, w.ring[i + 1]!), Math.max(z1, w.ring[i + 1]!)];
    }
    for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++)
      for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) {
        const k = x * 65536 + z;
        const l = by.get(k);
        if (l) l.push(w);
        else by.set(k, [w]);
      }
  }
  const out: Behind[] = [];
  for (const w of walls) {
    if (w.y0 > 1 || w.y1 < 2.5 + o.rise) continue;
    const n = w.ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      let a: XZ = [w.ring[i * 2]!, w.ring[i * 2 + 1]!];
      let b: XZ = [w.ring[j * 2]!, w.ring[j * 2 + 1]!];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < o.least) continue;
      if (inRing(w.ring, (a[0] + b[0]) / 2 - ((b[1] - a[1]) / L) * 0.1, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / L) * 0.1)) [a, b] = [b, a];
      const [dx, dz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      /** How high what is right before it goes there; 0: not one of these. */
      const roof = (s: number): number => {
        const [x, z] = [a[0] + dx * s - dz * 0.5, a[1] + dz * s + dx * 0.5];
        let y = 0;
        for (const q of by.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) ?? []) if (q !== w && q.y1 > y && inRing(q.ring, x, z)) y = q.y1;
        return y >= 2.5 && y <= o.most && y <= w.y1 - o.rise ? y : 0;
      };
      const count = Math.max(4, Math.round(L / 0.25));
      let [from, foot] = [0, 0];
      for (let k = 0; k <= count; k++) {
        const y = k < count ? roof(((k + 0.5) * L) / count) : 0;
        if (y === foot) continue;
        const [s0, s1] = [(from * L) / count, (k * L) / count];
        if (foot && s1 - s0 >= o.least) out.push({ a: [a[0] + dx * s0, a[1] + dz * s0], b: [a[0] + dx * s1, a[1] + dz * s1], foot, top: w.y1, ring: w.ring });
        [from, foot] = [k, y];
      }
    }
  }
  return out;
}

const area = (r: ArrayLike<number>): number => {
  let a = 0;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j]! * r[i + 1]! - r[i]! * r[j + 1]!;
  return Math.abs(a / 2);
};

/** A post, not a house: nothing of a front on it. */
export const isPost = (w: { ring: ArrayLike<number> }, o: { post: number }): boolean => area(w.ring) <= o.post;

/** Step 501: and those of storeys (`raised`) that stand out over the pavement on posts, or on nothing: from their own foot up. */
export function spansRaised(walls: readonly Volume[], raised: readonly Volume[], o: { least: number; rise: number; most: number; post: number }): Behind[] {
  const own = raised.filter((w) => w.y1 - w.y0 >= o.rise && w.y0 <= o.most);
  const rest = [...walls.filter((w) => !isPost(w, o)), ...raised.filter((w) => !own.includes(w) && w.y1 - w.y0 >= o.rise)];
  const foot = new Map(own.map((w) => [w.ring, w.y0]));
  return spansOver([...rest, ...own], { least: o.least, from: 2.5, to: o.most }).flatMap((q) => (foot.has(q.ring) ? [{ ...q, foot: foot.get(q.ring)!, air: true as const }] : []));
}

/** Whether somebody in one of these streets sees such a wall; `solid`: does a building stand at (x, z) at least y high. */
export function seenFrom(streets: readonly (readonly [Readonly<XZ>, Readonly<XZ>])[], o: { far: number }): (q: Behind, solid: (x: number, z: number, y: number) => boolean) => boolean {
  const CELL = 16;
  const by = new Map<string, Readonly<XZ>[]>();
  for (const [a, b] of streets) {
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
    for (let i = 0; i <= n; i++) {
      const p: XZ = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
      const k = `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`;
      const l = by.get(k);
      if (l) l.push(p);
      else by.set(k, [p]);
    }
  }
  return (q, solid) => {
    const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
    const [nx, nz] = [-(q.b[1] - q.a[1]) / L, (q.b[0] - q.a[0]) / L];
    const y = q.foot + (q.top - q.foot) * 0.7;
    for (const t of L > 6 ? [0.2, 0.8] : [0.5]) {
      const [x, z] = [q.a[0] + (q.b[0] - q.a[0]) * t + nx * 0.3, q.a[1] + (q.b[1] - q.a[1]) * t + nz * 0.3];
      const R = Math.ceil(o.far / CELL);
      for (let i = -R; i <= R; i++)
        for (let j = -R; j <= R; j++)
          for (const p of by.get(`${Math.floor(x / CELL) + i},${Math.floor(z / CELL) + j}`) ?? []) {
            const [px, pz] = [p[0] - x, p[1] - z];
            const d = Math.hypot(px, pz);
            if (d > o.far || d < 2 || (px * nx + pz * nz) / d < 0.2) continue;
            let clear = true;
            for (let s = 1; s < d && clear; s += 1.5) clear = !solid(x + (px * s) / d, z + (pz * s) / d, y + ((1.6 - y) * s) / d);
            if (clear) return true;
          }
    }
    return false;
  };
}
