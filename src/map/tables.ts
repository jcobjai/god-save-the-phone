import { DROPS, TABLES } from '../config';
import { chance, toSeg, wallsOf } from './backStreets';
import { Cells, insides } from './cells';
import { readShop } from '../slice/readShop';
import { edgeDepth } from './edge';
import { ShopUnits } from './shopUnits';
import type { CollisionData, CollisionWall, NavData, NavProp } from './types';

/** The two chairs at a cafe table, by side, and how each is turned (rad): for the near model, the far one and whoever sits there. */
export const CHAIRS = [[-1, -1.646], [1, 1.758]] as const;

/** Step 384: goods put out by their shop, not a place to sit. */
export const STANDS: readonly string[] = [...new Set(Object.values(TABLES.types))].filter((t) => t.startsWith('stand_'));

type XZ = [number, number];
/** The walls at the street's level, cut as the town's fronts are (`slice/town.ts`), each with the outside on the left of a to b. */
function* shopWalls(list: readonly CollisionWall[]): Generator<[XZ, XZ]> {
  for (const w of list) {
    if (w.y0 > 1 || w.y1 < 2.5 || w.hand) continue;
    const r = w.ring;
    let area = 0;
    for (let i = 0; i < r.length; i += 2) area += r[i]! * r[(i + 3) % r.length]! - r[(i + 2) % r.length]! * r[i + 1]!;
    for (let i = 0; i < r.length; i += 2) {
      let a: XZ = [r[i]!, r[i + 1]!];
      let b: XZ = [r[(i + 2) % r.length]!, r[(i + 3) % r.length]!];
      if (area > 0) [a, b] = [b, a];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < TABLES.unit) continue;
      const parts = len > 15 ? Math.max(2, Math.round(len / 8)) : 1;
      const at = (t: number): XZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      for (let q = 0; q < parts; q++) yield [at(q / parts), at((q + 1) / parts)];
    }
  }
}

/**
 * GFX-MAP, step 111: tables outside the cafes and barrels outside the pubs, against the glass, wherever the pavement has the
 * room: nobody walks through one however far they step aside. Worked out at load from the shopfronts, never baked.
 */
/** What to put out: which shops (`types`), how many of them, and the ground each covers. `salt`: another draw than the tables'. */
export interface PutOut {
  types: Record<string, string>;
  share: number;
  /** (`offs`: step 471, from, to and step instead of `off`, as far out as will do on this side of the road.) */
  kinds: Record<string, { off: number; offs?: readonly [number, number, number]; half: number; back: number; front: number }>;
  two: number;
  salt: number;
  /** How far apart at least (m), if further than the room each needs. */
  spread?: number;
  /** How far from anything else there (m), if further than a table. */
  clear?: number;
  /** Clear of the road (m), if by more than a table. */
  kerb?: number;
}
export function tableProps(nav: NavData, wallList: readonly CollisionWall[], what: PutOut = { ...TABLES, salt: 11 }): NavProp[] {
  const T = { ...TABLES, ...what };
  const walls = wallsOf(wallList);
  const out: NavProp[] = [];
  // Every road and walkers' line as a flat list, so that a place looks at the handful by it and not at all of them.
  const lines: { s: readonly [number, number, number, number]; keep: number; road: boolean }[] = [];
  const add = (points: readonly (readonly number[])[], keep: number, road = false): void => {
    for (let i = 0; i + 1 < points.length; i++) lines.push({ s: [points[i]![0]!, points[i]![1]!, points[i + 1]![0]!, points[i + 1]![1]!], keep, road });
  };
  for (const e of nav.roads.edges) add(e.points, e.width / 2 + T.kerb, true);
  for (const e of nav.pavements.edges) add(e.points, T.walk);
  // (As far off as `about` and `by` below look.)
  const reach = Math.max(1, ...Object.values(T.kinds).map((k) => k.offs?.[1] ?? 0));
  const lineAt = new Cells<(typeof lines)[number]>(16);
  for (const l of lines) {
    const [{ s }, m] = [l, l.keep + reach];
    lineAt.add(l, Math.min(s[0], s[2]) - m, Math.min(s[1], s[3]) - m, Math.max(s[0], s[2]) + m, Math.max(s[1], s[3]) + m);
  }
  const propAt = new Cells<NavProp>(16);
  const clear = what.clear ?? T.propClear;
  for (const p of nav.props) propAt.add(p, p.x - clear, p.z - clear, p.x + clear, p.z + clear);
  const round = (v: number): number => Math.round(v * 100) / 100;
  const inside = insides(wallList);
  const units = new ShopUnits(nav.shops ?? []);
  for (const [[x0, z0], [x1, z1]] of shopWalls(wallList)) {
    if (chance(x0, z0, T.salt) > T.share) continue;
    // The shop the street shows there, of the two or three the map may have in it (`Town.read`).
    const { glass, boards } = units.on([x0, z0], [x1, z1]);
    const type = readShop(glass, boards).type;
    const put = type && T.types[type];
    if (!put) continue;
    const len = Math.hypot(x1 - x0, z1 - z0);
    const kind = T.kinds[put]!;
    const [ux, uz] = [(x1 - x0) / len, (z1 - z0) / len];
    const [nx, nz] = [-uz, ux];
    const s = chance(x0, z0, T.salt + 1) < 0.5 ? 1 : -1;
    // One by one end; on a long front another beside it.
    for (let q = 0; q < (len >= T.two ? 2 : 1); q++) {
      const at = len / 2 - s * (len / 2 - T.inset - q * T.apart);
      const [from, to, step] = kind.offs ?? [kind.off, kind.off, 1];
      let best: NavProp | null = null;
      const [mx, mz] = [x0 + ux * at, z0 + uz * at];
      const about = kind.offs ? lineAt.at(mx, mz).filter(({ s, keep, road }) => road && toSeg(mx, mz, ...s) < keep + to) : [];
      for (let off = from; off <= to + 1e-6; off += step) {
        const x = round(x0 + ux * at + nx * off);
        const z = round(z0 + uz * at + nz * off);
        // (At the kerb is as far as it goes: not over the road to the other side.)
        if (kind.offs && about.some(({ s, keep }) => toSeg(x, z, ...s) < keep)) break;
        if (edgeDepth(nav.bounds, x, z) <= T.edge || T.not.some(([ox, oz, r]) => Math.hypot(ox - x, oz - z) < r)) continue;
        const near = (l: readonly { x: number; z: number }[], d: number): boolean => l.some((q) => Math.hypot(q.x - x, q.z - z) < d);
        if (near(nav.venues, T.doorClear) || near(nav.spawns, T.spawnClear) || near(propAt.at(x, z), clear) || near(out, what.spread ?? T.propClear)) continue;
        // Where two buildings overlap or one shop has another's corner, the map's own unit there may be of another trade: nobody's table.
        const own = units.on([x - nx * off - ux * 0.5, z - nz * off - uz * 0.5], [x - nx * off + ux * 0.5, z - nz * off + uz * 0.5]);
        const theirs = readShop(own.glass, own.boards).type;
        if (!theirs || T.types[theirs] !== put) continue;
        // (A wall between two buildings.)
        if (inside(x, z)) continue;
        const gap = walls.gap(x, z, 2);
        if (kind.offs ? gap < 2 - 1e-6 : gap < 0.38 || gap > 0.7) continue;
        const corner = (along: number, to: number): [number, number] => [x + ux * along + nx * to, z + uz * along + nz * to];
        const c = [corner(-kind.half, -kind.back), corner(kind.half, -kind.back), corner(kind.half, kind.front), corner(-kind.half, kind.front)];
        if (c.some((p, q) => walls.cut(p, c[(q + 1) % 4]!))) continue;
        const by = lineAt.at(x, z).filter(({ s, keep }) => Math.min(s[0], s[2]) < x + keep + 1 && Math.max(s[0], s[2]) > x - keep - 1 && Math.min(s[1], s[3]) < z + keep + 1 && Math.max(s[1], s[3]) > z - keep - 1);
        if ([...c, corner(0, kind.front)].some((p) => by.some(({ s, keep }) => toSeg(p[0], p[1], ...s) < keep))) continue;
        best = { type: put, x, z, h: round(Math.atan2(nx, -nz)) };
      }
      if (best) out.push(best);
    }
  }
  return out;
}

/** Where along a front of `w` m (0..1 between its end posts, 0.34 m each) its door goes: as near `want` as is clear of the tables `taken` m along. */
export function clearDoor(want: number, w: number, taken: readonly number[]): number {
  const span = w - 0.68;
  const x = (d: number): number => 0.34 + span * d;
  const free = (d: number): boolean => taken.every((t) => Math.abs(x(d) - t) >= TABLES.door);
  // As far as a door's own half width from either post.
  const [lo, hi] = [0.53 / span, 1 - 0.53 / span];
  for (let i = 0; i <= 40; i++) for (const s of [-1, 1]) {
    const d = i ? want + (s * i) / 40 : want;
    if ((!i || (d > lo && d < hi)) && free(d)) return d;
  }
  return want;
}

/** The map with its tables out. */
export const withTables = (nav: NavData, collision: CollisionData): NavData => {
  const out = { ...nav, props: [...nav.props, ...tableProps(nav, collision.walls)] };
  return { ...out, props: [...out.props, ...deliveries(out, collision.walls)] };
};
/** Step 389: what has been delivered, where the tables and goods leave room. `nav`: with those in it. */
export const deliveries = (nav: NavData, walls: readonly CollisionWall[]): NavProp[] => tableProps(nav, walls, DROPS);
