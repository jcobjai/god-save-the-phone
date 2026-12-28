import { BOOST } from '../config';
import type { NavData } from '../map/types';
import { GraphPaths, type PavementPaths, type PathPoint } from './PavementPaths';

/** A dropped battery pack or energy can. */
export interface Pickup {
  x: number;
  y: number;
  z: number;
  /** Seconds until it is back (0 = there now). */
  wait: number;
}

/** Boost pickups in alleys and parks: the same spots every time, well apart. */
export function placePickups(nav: NavData, paths: PavementPaths): Pickup[] {
  const P = BOOST.pickups;
  const out: Pickup[] = [];
  const add = (x: number, y: number, z: number): void => {
    const b = nav.bounds;
    if (out.length >= P.max || x < b.minX + 5 || x > b.maxX - 5 || z < b.minZ + 5 || z > b.maxZ - 5) return;
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < P.spacing)) return;
    out.push({ x, y, z, wait: 0 });
  };
  for (const p of nav.places) {
    if (!P.parkKinds.includes(p.kind)) continue;
    for (const [dx, dz] of [[9, 6], [-11, -7]] as const) {
      const s = paths.nearestSample(p.x + dx, p.z + dz);
      if (s && Math.hypot(s.x - p.x, s.z - p.z) < P.parkReach) add(s.x, nav.kerbHeight, s.z);
    }
  }
  const roads = new GraphPaths(nav.roads, 100, 100);
  const pt: PathPoint = { x: 0, z: 0, tx: 0, tz: 0 };
  nav.roads.edges.forEach((e, i) => {
    if (!e.alley || roads.lengths[i]! < P.minAlley) return;
    roads.pointAt(i, roads.lengths[i]! * 0.5, pt);
    add(pt.x, 0, pt.z);
  });
  return out;
}

/** Advance timers and collect. Returns how many were picked up this tick. */
export function stepPickups(list: readonly Pickup[], dt: number, x: number, z: number): number {
  let got = 0;
  for (const p of list) {
    if (p.wait > 0) {
      p.wait = Math.max(0, p.wait - dt);
      continue;
    }
    if ((p.x - x) ** 2 + (p.z - z) ** 2 > BOOST.pickups.radius ** 2) continue;
    p.wait = BOOST.pickups.respawn;
    got++;
  }
  return got;
}
