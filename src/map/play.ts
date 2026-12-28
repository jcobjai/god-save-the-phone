import { PLAY } from '../config';
import { type Pt, centroid, distToSegment, hash01, pointInRing } from './geom2d';
import type { NavData, NavPlay } from './types';

/**
 * GFX-MAP, step 170: what stands in the map's playgrounds, on its courts and where its table-tennis tables are. Worked out
 * from the outline and what is near it, the same by the bake (for the walls) and the town (for the models).
 */
export interface PlayThing {
  what: keyof typeof PLAY.things;
  x: number;
  z: number;
  /** Compass heading of its front. */
  h: number;
}

/** The heading its longest side lies along. */
export function lie(ring: NavPlay['ring']): number {
  let [h, most] = [0, 0];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > most) [h, most] = [Math.atan2(b[0] - a[0], -(b[1] - a[1])), l];
  });
  return h;
}

export function layPlay(a: NavPlay, nav: Pick<NavData, 'props' | 'pavements'>): PlayThing[] {
  const [cx, cz] = centroid(a.ring);
  const along = lie(a.ring);
  if (a.kind === 'table') return [{ what: 'table', x: cx, z: cz, h: along + Math.PI / 2 }];
  if (a.kind === 'court') {
    // Under the middle of its longest side, looking across.
    const [sx, sz] = [Math.cos(along), Math.sin(along)];
    let back = 0;
    while (back < 30 && pointInRing([cx + sx * (back + 0.1), cz + sz * (back + 0.1)], a.ring)) back += 0.1;
    back -= PLAY.things.hoop.r + 0.1;
    return [{ what: 'hoop', x: cx + sx * back, z: cz + sz * back, h: along - Math.PI / 2 }];
  }
  const out: PlayThing[] = [];
  const xs = a.ring.map((p) => p[0]);
  const zs = a.ring.map((p) => p[1]);
  // Step 490: only what is near enough to count, which is no further off than the fence can be, and the room to be left.
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const far = Math.min(x1 - x0, z1 - z0) / 2 + Math.max(PLAY.walk, 6) + 0.01;
  const by = (ax: number, az: number, bx: number, bz: number): boolean => Math.min(ax, bx) < x1 + far && Math.max(ax, bx) > x0 - far && Math.min(az, bz) < z1 + far && Math.max(az, bz) > z0 - far;
  const props = nav.props.filter((p) => by(p.x, p.z, p.x, p.z));
  const walks: [Pt, Pt][] = [];
  for (const { points } of nav.pavements.edges) for (let i = 1; i < points.length; i++) if (by(...points[i - 1]!, ...points[i]!)) walks.push([points[i - 1]!, points[i]!]);
  for (const what of PLAY.playground) {
    const r = PLAY.things[what].r;
    let best: PlayThing | null = null;
    let score = 0;
    for (let x = x0 + 0.25; x < x1; x += PLAY.step)
      for (let z = z0 + 0.25; z < z1; z += PLAY.step) {
        if (!pointInRing([x, z], a.ring)) continue;
        let room = Infinity;
        for (let i = 0; i < a.ring.length; i++) room = Math.min(room, distToSegment([x, z], a.ring[i]!, a.ring[(i + 1) % a.ring.length]!) - r);
        for (const o of out) room = Math.min(room, Math.hypot(o.x - x, o.z - z) - r - PLAY.things[o.what].r - PLAY.apart);
        if (room < 0) continue;
        for (const p of props) if (Math.abs(p.x - x) < 6 && Math.abs(p.z - z) < 6) room = Math.min(room, Math.hypot(p.x - x, p.z - z) - r - PLAY.prop);
        for (const [p, q] of walks) room = Math.min(room, distToSegment([x, z], p, q) - r - PLAY.walk);
        // Not all along the fence: near enough to it, with a little chance in where.
        const s = room < 0 ? 0 : 1 / (1 + room) + 0.15 * hash01(Math.round(x * 4) * 4099 + Math.round(z * 4), out.length);
        if (s > score) [best, score] = [{ what, x, z, h: along + (what === 'swings' ? Math.PI / 2 : hash01(out.length, 170) * Math.PI * 2) }, s];
      }
    if (best) out.push(best);
  }
  return out;
}

/** What of it stops a bike: outlines (x, z, x, z ...). The swings can be ridden between. */
export function playWalls(t: PlayThing): number[][] {
  // Across is to its right, out is the way it faces.
  const [ax, az, ox, oz] = [Math.cos(t.h), Math.sin(t.h), Math.sin(t.h), -Math.cos(t.h)];
  const at = (a: number, o: number): [number, number] => [t.x + ax * a + ox * o, t.z + az * a + oz * o];
  return PLAY.things[t.what].solid.map(([a, o, w, d]) => [at(a - w / 2, o - d / 2), at(a + w / 2, o - d / 2), at(a + w / 2, o + d / 2), at(a - w / 2, o + d / 2)].flat().map((v) => Math.round(v * 100) / 100));
}
