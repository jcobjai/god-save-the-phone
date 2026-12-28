import { ACTS, YARDS } from '../config';
import { chance, withBackStreets } from './backStreets';
import { CUT_LIST } from './cuts';
import { edgeDepth } from './edge';
import type { CollisionData, CollisionWall, NavData, NavProp } from './types';

/**
 * GFX-MAP, step 206: an open square or a yard between buildings was bare paving from wall to wall. It gets what a square has:
 * trees in rows with seats, planters and lamps between them, square to the longest wall by it. Worked out at load, never baked.
 *
 * The map is laid out in cells of `YARDS.cell` m; whatever must be kept clear is stamped out of it, and what is left in one piece
 * and big enough is a yard.
 */
export function yardProps(nav: NavData, walls: readonly CollisionWall[], lawn: (x: number, z: number) => boolean): NavProp[] {
  const Y = YARDS;
  const B = nav.bounds;
  const w = Math.ceil((B.maxX - B.minX) / Y.cell);
  const h = Math.ceil((B.maxZ - B.minZ) / Y.cell);
  const taken = new Uint8Array(w * h);
  const disc = (x: number, z: number, r: number): void => {
    const [i0, i1] = [Math.max(0, Math.floor((x - r - B.minX) / Y.cell)), Math.min(w - 1, Math.floor((x + r - B.minX) / Y.cell))];
    const [j0, j1] = [Math.max(0, Math.floor((z - r - B.minZ) / Y.cell)), Math.min(h - 1, Math.floor((z + r - B.minZ) / Y.cell))];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if ((B.minX + (i + 0.5) * Y.cell - x) ** 2 + (B.minZ + (j + 0.5) * Y.cell - z) ** 2 < r * r) taken[j * w + i] = 1;
  };
  const line = (a: readonly number[], b: readonly number[], r: number): void => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) / (r * 0.6)));
    for (let k = 0; k <= n; k++) disc(a[0]! + ((b[0]! - a[0]!) * k) / n, a[1]! + ((b[1]! - a[1]!) * k) / n, r);
  };
  const path = (p: readonly (readonly number[])[], r: number): void => {
    for (let i = 0; i + 1 < p.length; i++) line(p[i]!, p[i + 1]!, r);
  };
  /** Everything inside a ring, a row of cells at a time. */
  const fill = (ring: ArrayLike<number>): void => {
    const n = ring.length / 2;
    let [z0, z1] = [Infinity, -Infinity];
    for (let i = 0; i < n; i++) [z0, z1] = [Math.min(z0, ring[i * 2 + 1]!), Math.max(z1, ring[i * 2 + 1]!)];
    for (let j = Math.max(0, Math.floor((z0 - B.minZ) / Y.cell)); j <= Math.min(h - 1, Math.floor((z1 - B.minZ) / Y.cell)); j++) {
      const z = B.minZ + (j + 0.5) * Y.cell;
      const xs: number[] = [];
      for (let i = 0; i < n; i++) {
        const [ax, az, bx, bz] = [ring[i * 2]!, ring[i * 2 + 1]!, ring[((i + 1) % n) * 2]!, ring[((i + 1) % n) * 2 + 1]!];
        if (az > z !== bz > z) xs.push(ax + ((bx - ax) * (z - az)) / (bz - az));
      }
      xs.sort((a, b) => a - b);
      for (let q = 0; q + 1 < xs.length; q += 2)
        for (let i = Math.max(0, Math.floor((xs[q]! - B.minX) / Y.cell)); i <= Math.min(w - 1, Math.floor((xs[q + 1]! - B.minX) / Y.cell)); i++) taken[j * w + i] = 1;
    }
  };
  for (const { ring } of walls) {
    fill(ring);
    for (let i = 0; i < ring.length; i += 2) line([ring[i]!, ring[i + 1]!], [ring[(i + 2) % ring.length]!, ring[(i + 3) % ring.length]!], Y.wall);
  }
  for (const e of nav.roads.edges) path(e.points, e.width / 2 + Y.road);
  for (const e of nav.pavements.edges) path(e.points, Y.walk);
  for (const c of CUT_LIST) path(c.path, Y.walk);
  for (const p of nav.props) disc(p.x, p.z, Y.prop);
  for (const v of nav.venues) disc(v.x, v.z, Y.door);
  for (const s of nav.spawns) disc(s.x, s.z, Y.spawn);
  for (const a of ACTS.acts) disc(a.x, a.z, Y.act);
  for (const s of nav.sites ?? []) disc(s.x, s.z, Math.hypot(s.w, s.d) / 2 + Y.wall);
  for (const r of [...(nav.beds ?? []), ...(nav.play ?? []).map((p) => p.ring)]) {
    fill(r.flat());
    path([...r, r[0]!], Y.wall);
  }
  const at = (i: number): [number, number] => [B.minX + ((i % w) + 0.5) * Y.cell, B.minZ + (Math.floor(i / w) + 0.5) * Y.cell];
  const paved = (x: number, z: number): boolean => ![[0, 0], [Y.lawn, 0], [-Y.lawn, 0], [0, Y.lawn], [0, -Y.lawn]].some(([a, b]) => lawn(x + a!, z + b!));
  const free = (i: number): boolean => {
    if (taken[i]) return false;
    const [x, z] = at(i);
    if (edgeDepth(B, x, z) > Y.edge && paved(x, z)) return true;
    taken[i] = 1;
    return false;
  };

  const out: NavProp[] = [];
  const round = (v: number): number => Math.round(v * 100) / 100;
  const seen = new Uint8Array(w * h);
  for (let from = 0; from < w * h; from++) {
    if (seen[from] || !free(from)) continue;
    const yard = [from];
    seen[from] = 1;
    for (let q = 0; q < yard.length; q++) {
      const i = yard[q]!;
      const x = i % w;
      for (const k of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (k >= 0 && k < w * h && !seen[k] && free(k)) {
        seen[k] = 1;
        yard.push(k);
      }
    }
    if (yard.length * Y.cell * Y.cell < Y.least) continue;
    let [cx, cz] = [0, 0];
    for (const i of yard) {
      const [x, z] = at(i);
      cx += x / yard.length;
      cz += z / yard.length;
    }
    // Square to the longest wall by it.
    let [long, turn] = [0, 0];
    const reach = Math.sqrt(yard.length) * Y.cell * 0.6 + 12;
    for (const { ring } of walls)
      for (let i = 0; i < ring.length; i += 2) {
        const [ax, az, bx, bz] = [ring[i]!, ring[i + 1]!, ring[(i + 2) % ring.length]!, ring[(i + 3) % ring.length]!];
        const l = Math.hypot(bx - ax, bz - az);
        if (l > long && Math.hypot((ax + bx) / 2 - cx, (az + bz) / 2 - cz) < reach) [long, turn] = [l, Math.atan2(bz - az, bx - ax)];
      }
    const [ux, uz] = [Math.cos(turn), Math.sin(turn)];
    // The rows begin where the yard's own middle is, or as near it as the yard goes.
    const start = yard.reduce((p, i) => (Math.hypot(at(i)[0] - cx, at(i)[1] - cz) < Math.hypot(at(p)[0] - cx, at(p)[1] - cz) ? i : p), yard[0]!);
    const [ox, oz] = at(start);
    const mine = new Set(yard);
    const n = Math.ceil((Math.max(w, h) * Y.cell) / Y.apart);
    const span = Math.min(n, Math.ceil((Math.sqrt(yard.length) * Y.cell * 4) / Y.apart) + 1);
    const put = (type: string, a: number, b: number, heading: number): boolean => {
      const x = round(ox + ux * a - uz * b);
      const z = round(oz + uz * a + ux * b);
      if (x < B.minX || z < B.minZ || !mine.has(Math.floor((z - B.minZ) / Y.cell) * w + Math.floor((x - B.minX) / Y.cell))) return false;
      out.push({ type, x, z, h: round(heading) });
      return true;
    };
    for (let j = -span; j <= span; j++)
      for (let i = -span; i <= span; i++) {
        const [a, b] = [i * Y.apart, j * Y.apart];
        // Every other place in a row a tree, its neighbours in the next row seats and planters, and a lamp now and then.
        if ((i + j) % 2 === 0) {
          if (put('tree', a, b, chance(ox + a, oz + b, 21) * Math.PI * 2)) {
            // A seat with its back to the tree.
            const s = j % 4 === 0 ? 1 : -1;
            put('bench', a, b + s * Y.seat, turn + (s > 0 ? Math.PI : 0));
          }
        } else if (j % 2 === 0) put((((i % 4) + 4) % 4) === 1 ? 'lamp' : 'planter', a, b, turn);
      }
  }
  return out;
}

/** The map with its squares furnished, and rubbish in its back streets. `lawn`: is there grass at a point. */
export const withYards = (nav: NavData, collision: CollisionData, lawn: (x: number, z: number) => boolean): NavData => {
  const all = withBackStreets(nav, collision);
  return { ...all, props: [...all.props, ...yardProps(all, collision.walls, lawn)] };
};
