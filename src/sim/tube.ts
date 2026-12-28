import { TUBE } from '../config';
import type { NavData } from '../map/types';

/** A way down to the Deep Line (an invented railway): a stair at each stop, each leading to the next and the last back to the first. */
export interface TubeDoor {
  id: string;
  name: string;
  x: number;
  z: number;
  /** Bearing to ride off on when coming up. */
  h: number;
  other: number;
}

/** The stairs nearest each of the line's stops that the map has and the bike can stand beside. */
export function tubeDoors(nav: NavData): TubeDoor[] {
  const out: TubeDoor[] = [];
  const roads = nav.roads.edges.flatMap((e) => e.points);
  for (const [name, place] of TUBE.ends) {
    const p = nav.places.find((q) => q.name === place);
    const s = p && nav.props.filter((q) => q.type === 'station').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (!s) return [];
    // Come up facing the nearest bit of road, clear of the railings.
    const r = roads.reduce((best, q) => (Math.hypot(q[0] - s.x, q[1] - s.z) < Math.hypot(best[0] - s.x, best[1] - s.z) ? q : best));
    const h = Math.atan2(r[0] - s.x, -(r[1] - s.z));
    out.push({ id: `tube:${place}`, name, x: s.x + Math.sin(h) * TUBE.step, z: s.z - Math.cos(h) * TUBE.step, h, other: (out.length + 1) % TUBE.ends.length });
  }
  return out;
}
