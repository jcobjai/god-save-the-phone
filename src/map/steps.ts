import { GFX } from '../config';
import { bodyRect } from './fitRect';
import { porticoDepth } from './porticoLights';
import type { CollisionData, CollisionWall, NavData } from './types';

/**
 * GFX-MAP, step 724: a trial of steps on a flat map (Leo, 24 December). A flight is a stack of flat slabs in a landmark's own frame, the
 * lowest first. The bike asks a ray for the height under each wheel (D-010), as it does at a kerb: so a slab needs only its top in the
 * ground's own group, no higher over the one before than a kerb, and the bike goes up it as it goes up a pavement.
 */
export interface Tier {
  /** From and to along the landmark (x) and across it (z), and the height of its top (m over the road). */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  y: number;
}
export type Flight = readonly Tier[];

/** The two flights of a church `L` by `W` m on pavement `kerb` high: round its portico (+x), and up to the door at its other end. */
export function churchFlights(L: number, W: number, kerb: number): { portico: Flight; door: Flight } {
  const { portico: P, door: D } = GFX.steps;
  const back = L / 2 - porticoDepth(L);
  const of = (s: { rise: number; tread: number; n: number }, at: (grow: number) => Omit<Tier, 'y'>): Flight => Array.from({ length: s.n }, (_, i) => ({ ...at((s.n - 1 - i) * s.tread), y: kerb + (i + 1) * s.rise }));
  return {
    portico: of(P, (g) => ({ x0: back, x1: L / 2 + P.out + g, z0: -W / 2 - P.side - g, z1: W / 2 + P.side + g })),
    door: of(D, (g) => ({ x0: -L / 2 - D.deep - g, x1: -L / 2, z0: -D.wide / 2 - g, z1: D.wide / 2 + g })),
  };
}

/** What stands on the portico's floor, by its middle and half its size: a pier at each corner, one against the wall behind it; and its columns. */
export function porticoPosts(L: number, W: number): { piers: [x: number, z: number, hx: number, hz: number][]; columns: [x: number, z: number, r: number][] } {
  const back = L / 2 - porticoDepth(L);
  return {
    piers: [-1, 1].flatMap((s): [number, number, number, number][] => [[L / 2 - 0.6, s * (W / 2 - 0.6), 0.7, 0.7], [back + 0.4, s * (W / 2 - 0.6), 0.4, 0.6]]),
    columns: [-1, 1].map((s) => [L / 2 - 0.6, (s * W) / 6, GFX.portico.column * 1.25]),
  };
}

const churchOf = (nav: Pick<NavData, 'landmarks'>): ReturnType<typeof bodyRect> | null => {
  const [church, market] = ['church', 'market'].map((id) => nav.landmarks?.find((l) => l.id === id));
  return church?.ring ? bodyRect(church.ring, market ? [market.x, market.z] : undefined) : null;
};

/** Every slab on the map, as a rectangle on the ground (four corners, x and z) and a height. */
export function stepSlabs(nav: Pick<NavData, 'landmarks' | 'kerbHeight'>): { ring: number[]; y: number }[] {
  const r = churchOf(nav);
  if (!r) return [];
  const f = churchFlights(r.L, r.W, nav.kerbHeight);
  return [...f.portico, ...f.door].map((t) => ({ y: t.y, ring: [[t.x0, t.z0], [t.x1, t.z0], [t.x1, t.z1], [t.x0, t.z1]].flatMap(([x, z]) => [r.c[0] + r.u[0] * x! - r.u[1] * z!, r.c[1] + r.u[1] * x! + r.u[0] * z!]) }));
}

/** Their tops, for the ground's collider: triangles, nine numbers each. */
export function stepTops(nav: Pick<NavData, 'landmarks' | 'kerbHeight'>): number[] {
  return stepSlabs(nav).flatMap(({ ring: q, y }) => [[0, 2, 1], [0, 3, 2]].flatMap((t) => t.flatMap((i) => [q[i * 2]!, y, q[i * 2 + 1]!])));
}

/** How high the ground is on a step; 0 where there is none. */
export function stepsAt(nav: Pick<NavData, 'landmarks' | 'kerbHeight'>): (x: number, z: number) => number {
  const slabs = stepSlabs(nav).map(({ ring: q, y }) => {
    const [ux, uz, vx, vz] = [q[2]! - q[0]!, q[3]! - q[1]!, q[6]! - q[0]!, q[7]! - q[1]!];
    return { x: q[0]!, z: q[1]!, ux, uz, vx, vz, uu: ux * ux + uz * uz, vv: vx * vx + vz * vz, y };
  });
  return (x, z) => {
    let high = 0;
    for (const s of slabs) {
      const [dx, dz] = [x - s.x, z - s.z];
      const [a, b] = [(dx * s.ux + dz * s.uz) / s.uu, (dx * s.vx + dz * s.vz) / s.vv];
      if (a >= 0 && a <= 1 && b >= 0 && b <= 1 && s.y > high) high = s.y;
    }
    return high;
  };
}

/**
 * The walls as the bike meets them: the church's was one, round its portico too; now it ends behind it, and what stands there is
 * solid by itself. (Its columns are marked `column`: the camera is not pushed about by one, as it is not by a lamp post.)
 */
export function stepped(collision: CollisionData, nav: Pick<NavData, 'landmarks'>): CollisionData {
  const r = churchOf(nav);
  const wall = collision.walls.find((w) => w.hand === 'church');
  if (!r || !wall) return collision;
  const at = (x: number, z: number): [number, number] => [r.c[0] + r.u[0] * x - r.u[1] * z, r.c[1] + r.u[1] * x + r.u[0] * z];
  const face = r.L / 2 - porticoDepth(r.L) + 0.2;
  const ring: number[] = [];
  for (let i = 0; i < wall.ring.length; i += 2) {
    const [dx, dz] = [wall.ring[i]! - r.c[0], wall.ring[i + 1]! - r.c[1]];
    ring.push(...at(Math.min(face, dx * r.u[0] + dz * r.u[1]), dz * r.u[0] - dx * r.u[1]));
  }
  const { piers, columns } = porticoPosts(r.L, r.W);
  const posts: CollisionWall[] = [
    ...piers.map(([x, z, hx, hz]) => ({ y0: 0, y1: 8, hand: 'pier', ring: [...at(x - hx, z - hz), ...at(x + hx, z - hz), ...at(x + hx, z + hz), ...at(x - hx, z + hz)] })),
    ...columns.map(([x, z, q]) => ({ y0: 0, y1: 8, hand: 'column', ring: Array.from({ length: 8 }, (_, i) => at(x + q * Math.cos((i * Math.PI) / 4), z + q * Math.sin((i * Math.PI) / 4))).flat() })),
  ];
  return { ...collision, walls: [...collision.walls.map((w) => (w === wall ? { ...wall, ring } : w)), ...posts] };
}
