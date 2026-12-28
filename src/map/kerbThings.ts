import { HIRE_BIKES, KERB_THINGS, PEOPLE_STREET } from '../config';
import { Walls, chance, toSeg } from './backStreets';
import { Cells, insides } from './cells';
import { edgeDepth } from './edge';
import { kerbLines } from './kerbLines';
import { halfAt } from './kerbs';
import type { CollisionData, NavData, NavProp } from './types';

/**
 * GFX-MAP, step 473: what stands along a kerb because somebody has to be connected, told or charged: the telephone company's
 * cabinets, plates about parking, and the machines that take the money. Worked out at load, after all else is in its place.
 */
export function withKerbThings(nav: NavData, collision: CollisionData): NavData {
  const K = KERB_THINGS;
  const walls = new Walls(collision.walls);
  const inside = insides(collision.walls.filter((w) => w.y0 < 2.5));
  const roads = nav.roads.edges.flatMap((e, of) => e.points.slice(1).map((b, i) => ({ of, half: e.width / 2, a: e.points[i]!, b })));
  const lines = nav.pavements.edges.filter((e) => !e.low && e.kind !== 'crossing').flatMap((e) => e.points.slice(1).map((b, i) => ({ a: e.points[i]!, b })));
  const over = nav.pavements.edges.filter((e) => e.kind === 'crossing').flatMap((e) => e.points.slice(1).map((b, i) => ({ a: e.points[i]!, b })));
  // Step 490: each by where it is, with what is kept clear of it.
  const by = <T extends { a: readonly number[]; b: readonly number[] }>(l: readonly T[], far: (l: T) => number): Cells<T> => {
    const c = new Cells<T>(16);
    for (const q of l) c.add(q, Math.min(q.a[0]!, q.b[0]!) - far(q), Math.min(q.a[1]!, q.b[1]!) - far(q), Math.max(q.a[0]!, q.b[0]!) + far(q), Math.max(q.a[1]!, q.b[1]!) + far(q));
    return c;
  };
  const walk0 = Math.max(K.walk, HIRE_BIKES.walk, HIRE_BIKES.alone.walk);
  const [lineAt, overAt, roadAt] = [by(lines, () => walk0), by(over, () => K.crossing), by(roads, (r) => r.half + 0.3)];
  const box = (l: { a: readonly number[]; b: readonly number[] }, x: number, z: number, d: number): boolean =>
    Math.min(l.a[0]!, l.b[0]!) < x + d && Math.max(l.a[0]!, l.b[0]!) > x - d && Math.min(l.a[1]!, l.b[1]!) < z + d && Math.max(l.a[1]!, l.b[1]!) > z - d;
  const within = (l: { a: readonly number[]; b: readonly number[] }, x: number, z: number, d: number): boolean => box(l, x, z, d) && toSeg(x, z, l.a[0]!, l.a[1]!, l.b[0]!, l.b[1]!) < d;
  const round = (v: number): number => Math.round(v * 100) / 100;
  const out: NavProp[] = [];
  const near = (l: readonly { x: number; z: number }[], x: number, z: number, d: number): boolean => l.some((q) => Math.abs(q.x - x) < d && Math.hypot(q.x - x, q.z - z) < d);
  /** Is there room at (x, z), by the road `of`? */
  const fits: Fits = (x, z, of, wall = K.wall, walk = K.walk) =>
    edgeDepth(nav.bounds, x, z) >= K.edge && walls.gap(x, z, wall) >= wall &&
    !near(nav.props, x, z, K.clear) && !near(out, x, z, K.clear) && !near(nav.venues, x, z, K.door) && !near(nav.spawns, x, z, K.door) &&
    !lineAt.at(x, z).some((l) => within(l, x, z, walk)) && !overAt.at(x, z).some((l) => within(l, x, z, K.crossing)) &&
    !roadAt.at(x, z).some((r) => r.of !== of && within(r, x, z, r.half + 0.3)) &&
    !inside(x, z);
  oneWays(nav, fits, out);
  nav.roads.edges.forEach((e, of) => {
    if (e.alley || !e.name || PEOPLE_STREET.names.includes(e.name)) return;
    const lens = e.points.slice(1).map((b, i) => Math.hypot(b[0] - e.points[i]![0], b[1] - e.points[i]![1]));
    const total = lens.reduce((s, l) => s + l, 0);
    for (const side of [-1, 1]) for (let s = K.end + chance(e.points[0]![0], e.points[0]![1] + side, 473) * K.each; s < total - K.end; s += K.each) {
      let [i, gone] = [0, 0];
      while (i < lens.length - 1 && s > gone + lens[i]!) gone += lens[i++]!;
      const [a, b] = [e.points[i]!, e.points[i + 1]!];
      const [ux, uz] = [(b[0] - a[0]) / lens[i]!, (b[1] - a[1]) / lens[i]!];
      // Away from the road's middle.
      const [nx, nz] = [-uz * side, ux * side];
      let draw = chance(a[0] + ux * s, a[1] + uz * s + side * 3, 474);
      const drawn = Object.keys(K.kinds).find((t) => (draw -= K.kinds[t]!.share) < 0);
      const type = drawn && (K.lined[drawn]?.[kerbLines(e.class, e.name)] ?? drawn);
      if (!type) continue;
      const off = halfAt(e, s, side) + K.kinds[type]!.off;
      const [x, z] = [round(a[0] + ux * (s - gone) + nx * off), round(a[1] + uz * (s - gone) + nz * off)];
      if (!fits(x, z, of)) continue;
      // As goods and tables stand: the street at -z.
      out.push({ type, x, z, h: round(Math.atan2(-nx, nz)) });
    }
  });
  hireBikes(nav, fits, out);
  return { ...nav, props: [...nav.props, ...out] };
}

type Fits = (x: number, z: number, of: number, wall?: number, walk?: number) => boolean;

/** Step 476: hired bicycles, a few together with their wheels to the kerb, or one along it, or one on its side. */
function hireBikes(nav: NavData, fits: Fits, out: NavProp[]): void {
  const H = HIRE_BIKES;
  const round = (v: number): number => Math.round(v * 100) / 100;
  nav.roads.edges.forEach((e, of) => {
    if (e.alley || !e.name) return;
    const lens = e.points.slice(1).map((b, i) => Math.hypot(b[0] - e.points[i]![0], b[1] - e.points[i]![1]));
    const total = lens.reduce((s, l) => s + l, 0);
    /** `off` m beyond the kerb, `s` m along, and which way that is. */
    const at = (s: number, side: number, off: number): { x: number; z: number; nx: number; nz: number } => {
      let [i, gone] = [0, 0];
      while (i < lens.length - 1 && s > gone + lens[i]!) gone += lens[i++]!;
      const [a, b] = [e.points[i]!, e.points[i + 1]!];
      const [ux, uz] = [(b[0] - a[0]) / lens[i]!, (b[1] - a[1]) / lens[i]!];
      const [nx, nz] = [-uz * side, ux * side];
      const d = halfAt(e, s, side) + off;
      return { x: round(a[0] + ux * (s - gone) + nx * d), z: round(a[1] + uz * (s - gone) + nz * d), nx, nz };
    };
    for (const side of [-1, 1])
      for (let s = H.end + chance(e.points[0]![0], e.points[0]![1] + side, 476) * H.each; s < total - H.end; s += H.each) {
        const p = at(s, side, H.off);
        if (chance(p.x, p.z, 477) > H.share) continue;
        const n = H.few + Math.floor(chance(p.x, p.z, 478) * (H.many - H.few + 1));
        const lot: NavProp[] = [];
        for (let i = 0; i < n; i++) {
          const q = at(s + (i - (n - 1) / 2) * H.apart, side, H.off + (chance(p.x + i, p.z, 479) - 0.5) * 0.2);
          if (!fits(q.x, q.z, of, H.wall, H.walk) || lot.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < H.apart * 0.9)) continue;
          // Along x: the front wheel to the kerb. The last of a row may have gone over, if nobody stands where it falls.
          const h = Math.atan2(-q.nz, -q.nx) + (chance(p.x, p.z + i, 480) - 0.5) * H.skew;
          lot.push({ type: 'hire_bike', x: q.x, z: q.z, h: round(h) });
        }
        if (lot.length >= H.few) {
          out.push(...lot);
          continue;
        }
        const q = at(s, side, H.alone.off);
        if (chance(p.x, p.z, 481) > H.alone.share || !fits(q.x, q.z, of, H.alone.wall, H.alone.walk)) continue;
        const down = chance(p.x, p.z, 482) < H.down * 2;
        out.push({ type: down ? 'hire_down' : 'hire_bike', x: q.x, z: q.z, h: round(Math.atan2(q.nx, -q.nz) + (down ? 0 : (chance(p.x, p.z, 483) < 0.5 ? Math.PI : 0))) });
      }
  });
}

/** Step 474: at the end of a one-way street that traffic comes out of, no entry; at the end it goes in by, an arrow. */
function oneWays(nav: NavData, fits: (x: number, z: number, of: number) => boolean, out: NavProp[]): void {
  const W = KERB_THINGS.ways;
  const at = new Map<number, number[]>();
  nav.roads.edges.forEach((e, i) => {
    for (const n of [e.a, e.b]) at.set(n, [...(at.get(n) ?? []), i]);
  });
  const round = (v: number): number => Math.round(v * 100) / 100;
  nav.roads.edges.forEach((e, of) => {
    if (!e.oneway || e.alley || !e.name) return;
    const lens = e.points.slice(1).map((b, i) => Math.hypot(b[0] - e.points[i]![0], b[1] - e.points[i]![1]));
    const total = lens.reduce((s, l) => s + l, 0);
    for (const exit of [true, false]) {
      const by = at.get(exit ? e.b : e.a)!.filter((i) => i !== of).map((i) => nav.roads.edges[i]!);
      // Only where another street comes to it: not from one stretch of a street to its next.
      if (by.some((r) => r.name === e.name) || !by.some((r) => r.name && !r.alley)) continue;
      const wide = Math.max(...by.map((r) => r.width / 2));
      for (const side of [-1, 1])
        for (let d = wide + W.from; d < Math.min(total * 0.45, wide + W.to); d += W.step) {
          const s = exit ? total - d : d;
          let [i, gone] = [0, 0];
          while (i < lens.length - 1 && s > gone + lens[i]!) gone += lens[i++]!;
          const [a, b] = [e.points[i]!, e.points[i + 1]!];
          const [ux, uz] = [(b[0] - a[0]) / lens[i]!, (b[1] - a[1]) / lens[i]!];
          const off = (halfAt(e, s, side) + W.off) * side;
          const [x, z] = [round(a[0] + ux * (s - gone) - uz * off), round(a[1] + uz * (s - gone) + ux * off)];
          if (!fits(x, z, of)) continue;
          // Its face (-z) to whoever stands at the crossing.
          const f = exit ? 1 : -1;
          out.push({ type: exit ? 'no_entry' : 'one_way', x, z, h: round(Math.atan2(ux * f, -uz * f)) });
          break;
        }
    }
  });
}
