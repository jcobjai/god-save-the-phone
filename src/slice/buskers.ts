import * as THREE from 'three';
import { BUSKERS } from '../config';
import { Clear, chance, wallsOf } from '../map/backStreets';
import { insides, Spots } from '../map/cells';
import { edgeDepth } from '../map/edge';
import type { CollisionWall, NavData, NavProp } from '../map/types';
import type { Standing } from './kit';
import { SHIRTS } from './trades';

export { playing, squeezed } from './playing';

/**
 * GFX-MAP, step 405: somebody playing in the street, their back to the pier between two shops, where the pavement is broad;
 * the open case before them, and one, two or three who have stopped to listen, or nobody. `nav`: with everything put out in
 * it; `taken`: where others stand about.
 */
export function buskersAt(nav: NavData, wallList: readonly CollisionWall[], taken: readonly { x: number; z: number }[]): { spot: NavProp; people: Standing[] }[] {
  const B = BUSKERS;
  const walls = wallsOf(wallList);
  const inside = insides(wallList.filter((w) => w.y0 < 1));
  const props = new Spots(2, nav.props);
  const out: { spot: NavProp; people: Standing[] }[] = [];
  const near = (l: readonly { x: number; z: number }[], x: number, z: number, r: number): boolean => l.some((q) => Math.abs(q.x - x) < r && Math.hypot(q.x - x, q.z - z) < r);
  // One set of lines for each distance asked for.
  const kept = new Map<string, Clear>();
  const off = (what: 'roads' | 'pavements', d: number): Clear => {
    let c = kept.get(what + d);
    if (!c) {
      kept.set(what + d, (c = new Clear()));
      if (what === 'roads') for (const e of nav.roads.edges) c.add(e.points, e.width / 2 + d);
      else for (const e of nav.pavements.edges) c.add(e.points, d);
    }
    return c;
  };
  const free = (x: number, z: number, wall: number, road: number, walk: number, clear: number): boolean =>
    walls.gap(x, z, wall + 0.5) > wall && !inside(x, z) && !props.near(x, z, clear) && !near(taken, x, z, clear + 0.4) && !off('roads', road).hit(x, z) && !off('pavements', walk).hit(x, z);
  for (const s of nav.shops ?? []) {
    const [ax, az, bx, bz] = s as unknown as [number, number, number, number];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 2 || chance(ax, az, 111) > B.share) continue;
    for (const side of [1, -1]) {
      const [nx, nz] = [(-(bz - az) / len) * side, ((bx - ax) / len) * side];
      const [x, z] = [ax + nx * B.off, az + nz * B.off].map((v) => Math.round(v * 100) / 100) as [number, number];
      if (edgeDepth(nav.bounds, x, z) <= B.edge || near(out.map((o) => o.spot), x, z, B.apart)) continue;
      // Open before them as far as whoever listens; the wall at their back, and no corner.
      if (walls.gap(x, z, 1) < B.off - 0.08 || walls.gap(x, z, 1) > B.off + 0.04) continue;
      if (Number.isFinite(walls.hit(x, z, nx, nz, B.reachOut)) || !Number.isFinite(walls.hit(x, z, -nx, -nz, 1))) continue;
      if (!free(x, z, B.off - 0.09, B.road, B.walk, 1.2) || !free(x + nx * B.case, z + nz * B.case, 0.8, B.road, 0.5, 0.95)) continue;
      const h = Math.atan2(nx, -nz);
      const people: Standing[] = [{ at: new THREE.Matrix4().makeRotationY(-h).setPosition(x, nav.kerbHeight, z).toArray(), shirt: SHIRTS[Math.floor(chance(x, z, 112) * SHIRTS.length) % SHIRTS.length]!, apron: 0, sit: false, out: true, has: 'accordion' }];
      const most = Math.floor(chance(x, z, 113) * 4);
      for (let i = 0; i < B.places.length && people.length <= most; i++) {
        const [a, d] = B.places[(i + Math.floor(chance(x, z, 114) * B.places.length)) % B.places.length]!;
        const [lx, lz] = [x + Math.sin(h + a) * d, z - Math.cos(h + a) * d];
        if (!free(lx, lz, 0.45, 0.4, 0.3, 0.7)) continue;
        people.push({ at: new THREE.Matrix4().makeRotationY(-(h + a + Math.PI)).setPosition(lx, nav.kerbHeight, lz).toArray(), shirt: SHIRTS[Math.floor(chance(lx, lz, 115) * SHIRTS.length) % SHIRTS.length]!, apron: 0, sit: false, out: true });
      }
      out.push({ spot: { type: 'busker', x, z, h }, people });
      break;
    }
  }
  return out;
}
