import { GFX } from '../config';
import { toSeg, Walls } from './backStreets';
import { insides, Spots } from './cells';
import { edgeDepth } from './edge';
import type { CollisionWall, NavData, NavProp } from './types';

type XZ = readonly [number, number];

/** What stands on the ground and is a house: no garden wall, nothing that begins over one's head. */
const houses = (walls: readonly CollisionWall[], tall: number): CollisionWall[] => walls.filter((w) => w.y0 < 1 && w.y1 >= tall);

/**
 * GFX-MAP, step 361: a lamp on a bracket wherever a way is dark by night: no lamp near it and in sight of it, nor a shop's
 * window. The map has street lamps along its streets only; its courts and back lanes were black. On the nearer wall, or where
 * they are as near, now on one side and now on the other.
 */
export function wallLights(nav: NavData, wallList: readonly CollisionWall[]): NavProp[] {
  const W = GFX.wallLamp;
  const walls = new Walls(wallList.filter((w) => w.y0 < 1));
  const own = houses(wallList, W.tall);
  const within = insides(own);
  // (Step 527: a landmark built by hand stands a little otherwise than its outline, and has windows of its own.)
  const tall = new Walls(own.filter((w) => !w.hand));
  const lit = new Spots(Math.max(W.along, W.dark), nav.props.filter((p) => ['lamp', 'garden_lamp', 'lantern', 'wall_lamp'].includes(p.type)));
  const under = new Spots(W.passage, nav.props.filter((p) => p.type === 'passage_lamp'));
  const shops = new Spots(W.shop, (nav.shops ?? []).map(([ax, az, bx, bz]) => {
    const L = Math.hypot(bx - ax, bz - az) || 1;
    return { x: (ax + bx) / 2 - ((bz - az) / L) * 0.4, z: (az + bz) / 2 + ((bx - ax) / L) * 0.4 };
  }));
  const sees = (from: Spots<{ x: number; z: number }>, at: XZ, reach: number): boolean => from.near(at[0], at[1], reach, (q) => !walls.cut(at, [q.x, q.z]));
  // (A street has its own lamps, and is not dark between two of them; but some have none.)
  const lane = (e: NavData['roads']['edges'][number]): boolean => !!e.alley || e.width <= W.narrow;
  const streets = nav.roads.edges.filter((e) => !lane(e)).flatMap((e) => e.points.slice(1).map((q, i) => [...e.points[i]!, ...q, e.width / 2 + W.street] as [number, number, number, number, number]));
  const cells = new Map<number, typeof streets>();
  const cell = (i: number, j: number): number => i * 4096 + j;
  for (const q of streets) {
    const [ax, az, bx, bz, r] = q;
    for (let i = Math.floor((Math.min(ax, bx) - r) / 16); i <= Math.floor((Math.max(ax, bx) + r) / 16); i++)
      for (let j = Math.floor((Math.min(az, bz) - r) / 16); j <= Math.floor((Math.max(az, bz) + r) / 16); j++) {
        const l = cells.get(cell(i, j));
        if (l) l.push(q);
        else cells.set(cell(i, j), [q]);
      }
  }
  const beside = (x: number, z: number): boolean => cells.get(cell(Math.floor(x / 16), Math.floor(z / 16)))?.some(([ax, az, bx, bz, r]) => toSeg(x, z, ax, az, bx, bz) < r) ?? false;
  const out: NavProp[] = [];
  const hung = new Spots<{ x: number; z: number }>(Math.max(W.dark, W.apart * 0.7));
  const round = (v: number): number => Math.round(v * 100) / 100;
  const ways = [...nav.pavements.edges.filter((e) => e.kind === 'footway' || e.kind === 'pedestrian'), ...nav.roads.edges];
  for (const e of ways)
    for (let i = 1; i < e.points.length; i++) {
      const [a, b] = [e.points[i - 1]!, e.points[i]!];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-6) continue;
      const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      for (let s = Math.min(W.step, L) / 2; s < L; s += W.step) {
        const at: XZ = [a[0] + ux * s, a[1] + uz * s];
        if (edgeDepth(nav.bounds, ...at) < 1 || (beside(...at) && sees(lit, at, W.along)) || sees(lit, at, W.dark) || sees(hung, at, W.dark) || sees(under, at, W.passage) || sees(shops, at, W.shop) || within(...at)) continue;
        const first = out.length % 2 ? 1 : -1;
        // To its sides first; from the middle of a court, ahead, behind and aslant as well.
        const look = (turns: readonly number[]): { n: XZ; d: number }[] =>
          turns.map((q) => (q * Math.PI) / 4).map((q): XZ => [ux * Math.cos(q) - uz * Math.sin(q), uz * Math.cos(q) + ux * Math.sin(q)]).map((n) => ({ n, d: walls.hit(at[0], at[1], n[0], n[1], W.beside) }));
        const sides = look([2 * first, -2 * first]);
        if (Math.abs(sides[0]!.d - sides[1]!.d) >= 2) sides.sort((p, q) => p.d - q.d);
        sides.push(...look([0, 4, 1, -1, 3, -3]).sort((p, q) => (p.d === q.d ? 0 : p.d - q.d)));
        for (const { n, d } of sides) {
          // A house's own wall, square enough to the way, and none of its corners.
          if (!Number.isFinite(d) || Math.abs(tall.hit(at[0], at[1], n[0], n[1], W.beside) - d) > 0.01) continue;
          const [vx, vz] = [-n[1], n[0]];
          const face = [-W.off, W.off].map((t) => walls.hit(at[0] + vx * t, at[1] + vz * t, n[0], n[1], W.beside + 1));
          const lean = (face[1]! - face[0]!) / (2 * W.off);
          if (!Number.isFinite(lean) || Math.abs(lean) > 0.7 || Math.abs(face[0]! + face[1]! - 2 * d) > 0.06) continue;
          // Out of the wall: the way's own side, turned as the wall is.
          const k = Math.hypot(1, lean);
          const [ox, oz] = [(-n[0] + vx * lean) / k, (-n[1] + vz * lean) / k];
          const [x, z] = [at[0] + n[0] * d, at[1] + n[1] * d];
          const foot: XZ = [x + ox * 0.4, z + oz * 0.4];
          if (hung.near(foot[0], foot[1], W.apart * 0.7, (q) => !walls.cut([q.x, q.z], foot))) continue;
          out.push({ type: 'wall_lamp', x: round(x), z: round(z), h: Math.atan2(ox, -oz), y: W.up });
          hung.add({ x: foot[0], z: foot[1] });
          break;
        }
      }
    }
  return out;
}

export const withWallLights = (nav: NavData, walls: readonly CollisionWall[]): NavData => ({ ...nav, props: [...nav.props, ...wallLights(nav, walls)] });
