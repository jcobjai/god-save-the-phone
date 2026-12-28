import type { NavData, NavSpawn } from './types';

/**
 * FB-1211-5: where a mission starts when its stage names one. A point `ahead` metres (straight line) from a named place
 * along the named road, on the side `toward` points (compass radians), facing along the road that way. Used for streets
 * shut to traffic, so a start there cannot be met head-on by a bus. Null if the road is not in the map.
 */
export interface StartSpec {
  road: string;
  from: string;
  ahead: number;
  toward: number;
  /** Which side of the place to look (compass radians), if not the way `toward` points. */
  side?: number;
  /** Two-way roads: sit in the left-hand lane (a quarter of the road's width left of the middle), with the traffic. */
  keepLeft?: boolean;
}

/** The middle of the left-hand lane, as a share of the road's width left of its centre; and the sampling step (m). */
const LANE_SHARE = 0.25;
const SAMPLE = 2;

export function startOn(nav: NavData, spec: StartSpec): NavSpawn | null {
  const place = nav.places.find((p) => p.name === spec.from) ?? nav.spawns.find((s) => s.name === spec.from);
  if (!place) return null;
  const fx = Math.sin(spec.toward);
  const fz = -Math.cos(spec.toward);
  const sx = Math.sin(spec.side ?? spec.toward);
  const sz = -Math.cos(spec.side ?? spec.toward);
  let best: NavSpawn | null = null;
  let bestErr = Infinity;
  for (const e of nav.roads.edges) {
    if (e.name !== spec.road) continue;
    for (let i = 0; i + 1 < e.points.length; i++) {
      const [ax, az] = e.points[i]!;
      const [bx, bz] = e.points[i + 1]!;
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.01) continue;
      // A one-way street is only ever started on with the traffic.
      if (e.oneway && (bx - ax) * fx + (bz - az) * fz < 0) continue;
      const steps = Math.max(1, Math.ceil(len / SAMPLE));
      for (let k = 0; k <= steps; k++) {
        const x = ax + ((bx - ax) * k) / steps;
        const z = az + ((bz - az) * k) / steps;
        const dx = x - place.x;
        const dz = z - place.z;
        if (dx * sx + dz * sz <= 0) continue;
        const err = Math.abs(Math.hypot(dx, dz) - spec.ahead);
        if (err >= bestErr) continue;
        bestErr = err;
        // Face along the segment, the way `toward` points.
        let ux = (bx - ax) / len;
        let uz = (bz - az) / len;
        if (ux * fx + uz * fz < 0) {
          ux = -ux;
          uz = -uz;
        }
        // Left of a heading (ux, uz) is (uz, -ux) in world x, z (north is -z).
        const side = spec.keepLeft ? e.width * LANE_SHARE : 0;
        best = { name: spec.from, x: x + uz * side, z: z - ux * side, heading: Math.atan2(ux, -uz), road: spec.road };
      }
    }
  }
  return best;
}

/** The spawn of this name. */
export const spawnOf = (nav: Pick<NavData, 'spawns'>, name: string): NavData['spawns'][number] | undefined => nav.spawns.find((s) => s.name === name);
