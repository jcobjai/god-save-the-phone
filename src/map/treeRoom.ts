import { GFX } from '../config';
import { Cells } from './cells';
import type { CollisionData, NavData, NavProp } from './types';

type Seg = readonly [number, number, number, number];
const CELL = 8;

/** The nearest point of `segs` to (x, z): how far off, and the way from it to here. */
function nearest(segs: Iterable<Seg>, x: number, z: number): { d: number; ux: number; uz: number } {
  let best = { d: Infinity, ux: 0, uz: 0 };
  for (const [x0, z0, x1, z1] of segs) {
    const [dx, dz] = [x1 - x0, z1 - z0];
    const k = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1)));
    const [ox, oz] = [x - x0 - dx * k, z - z0 - dz * k];
    const d = Math.hypot(ox, oz);
    if (d < best.d) best = { d, ux: ox / (d || 1), uz: oz / (d || 1) };
  }
  return best;
}

/**
 * GFX-MAP, step 277: every tree told how far it is to the nearest house (`NavProp.room`, m), for its crown to be no wider
 * (`treeScale`). One that stands against a wall is put a little further out, short of the road and of what else stands there.
 */
export function withTreeRoom(nav: NavData, collision: CollisionData): NavData {
  const R = GFX.tree.room;
  const walls = new Map<string, Seg[]>();
  for (const w of collision.walls) {
    if (w.y1 < R.over) continue;
    for (let i = 0; i < w.ring.length; i += 2) {
      const j = (i + 2) % w.ring.length;
      const s: Seg = [w.ring[i]!, w.ring[i + 1]!, w.ring[j]!, w.ring[j + 1]!];
      for (let x = Math.floor((Math.min(s[0], s[2]) - R.look) / CELL); x <= Math.floor((Math.max(s[0], s[2]) + R.look) / CELL); x++)
        for (let z = Math.floor((Math.min(s[1], s[3]) - R.look) / CELL); z <= Math.floor((Math.max(s[1], s[3]) + R.look) / CELL); z++) {
          const key = `${x},${z}`;
          const l = walls.get(key);
          if (l) l.push(s);
          else walls.set(key, [s]);
        }
    }
  }
  const wall = (x: number, z: number) => nearest(walls.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? [], x, z);
  const clear = (p: NavProp, x: number, z: number): boolean =>
    !nav.roads.edges.some((e) => e.points.some((q, i) => i > 0 && nearest([[...e.points[i - 1]!, ...q]], x, z).d < e.width / 2 + R.kerb)) &&
    !nav.props.some((o) => o !== p && Math.abs(o.x - x) < R.other && Math.abs(o.z - z) < R.other);
  return {
    ...nav,
    props: nav.props.map((p) => {
      if (p.type !== 'tree') return p;
      const { d, ux, uz } = wall(p.x, p.z);
      if (d > R.look) return p;
      let [x, z, room] = [p.x, p.z, d];
      for (let m = R.step; m <= R.move + 1e-9 && room < R.want; m += R.step) {
        const [nx, nz] = [p.x + ux * m, p.z + uz * m];
        const there = wall(nx, nz).d;
        if (there <= room || !clear(p, nx, nz)) break;
        [x, z, room] = [nx, nz, there];
      }
      return { ...p, x, z, room };
    }),
  };
}

/**
 * GFX-MAP, step 287: which trees stand on grass (earth at the foot, not the pavement's iron grille), and for the others how
 * the nearest road runs, for the grille to lie square with it.
 */
export function onLawns(nav: NavData, lawn: (x: number, z: number) => boolean): NavData {
  const segs = nav.roads.edges.flatMap((e) => e.points.slice(1).map((b, i): Seg => [...e.points[i]!, ...b]));
  // The nearest is nearly always one near by: the whole map's are asked only where none is.
  const LOOK = 24;
  const near = new Cells<Seg>(LOOK);
  for (const s of segs) near.add(s, Math.min(s[0], s[2]) - LOOK, Math.min(s[1], s[3]) - LOOK, Math.max(s[0], s[2]) + LOOK, Math.max(s[1], s[3]) + LOOK);
  const along = (x: number, z: number): number => heading(near.at(x, z), x, z, LOOK) ?? heading(segs, x, z, Infinity)!;
  const heading = (list: readonly Seg[], x: number, z: number, within: number): number | null => {
    let [best, h] = [Infinity, 0];
    for (const s of list) {
      const { d } = nearest([s], x, z);
      if (d < best) [best, h] = [d, Math.atan2(s[2] - s[0], s[1] - s[3])];
    }
    return best < within || within === Infinity ? h : null;
  };
  return { ...nav, props: nav.props.map((p) => (p.type !== 'tree' ? p : lawn(p.x, p.z) ? { ...p, soft: true as const } : { ...p, along: along(p.x, p.z) })) };
}
