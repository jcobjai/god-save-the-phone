import { UP_KERB } from '../config';
import { Lines } from './avenue';
import { Cells, insides } from './cells';
import type { CollisionData, NavData, NavProp } from './types';

/** Is there raised ground (pavement, square, lawn) at a place, of triangles nine numbers each (x, y, z)? */
export function paving(tris: Float32Array): (x: number, z: number) => boolean {
  const cells = new Cells<number>(4);
  for (let i = 0; i < tris.length; i += 9) {
    if (Math.min(tris[i + 1]!, tris[i + 4]!, tris[i + 7]!) < UP_KERB.high) continue;
    const [a, b, c, d, e, f] = [tris[i]!, tris[i + 2]!, tris[i + 3]!, tris[i + 5]!, tris[i + 6]!, tris[i + 8]!];
    if (Math.abs((c - a) * (f - b) - (e - a) * (d - b)) < 1e-6) continue;
    cells.add(i, Math.min(a, c, e), Math.min(b, d, f), Math.max(a, c, e), Math.max(b, d, f));
  }
  return (x, z) => cells.at(x, z).some((i) => {
    const s = (p: number, q: number): number => (tris[i + q]! - tris[i + p]!) * (z - tris[i + p + 2]!) - (tris[i + q + 2]! - tris[i + p + 2]!) * (x - tris[i + p]!);
    const [p, q, r] = [s(0, 3), s(3, 6), s(6, 0)];
    return Math.min(p, q, r) >= -1e-6 || Math.max(p, q, r) <= 1e-6;
  });
}

/**
 * GFX-MAP, step 516: what belongs on the pavement and hangs over its kerb, or stands in the road, is put on it: the shortest way,
 * no nearer to the lines people walk, clear of walls and of what is there. The drawn kerb decides, not the street's width.
 */
export function upKerb(nav: NavData, collision: CollisionData, on: (x: number, z: number) => boolean): NavData {
  const U = UP_KERB;
  const RING = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)] as const);
  const walks = new Lines();
  for (const e of nav.pavements.edges) if (e.kind !== 'crossing') walks.add(e.points);
  const inside = insides(collision.walls);
  const there = new Cells<NavProp>(4);
  for (const p of nav.props) there.add(p, p.x - U.apart, p.z - U.apart, p.x + U.apart, p.z + U.apart);
  return {
    ...nav,
    props: nav.props.map((p) => {
      const half = U.half[p.type];
      if (half === undefined || p.y !== undefined) return p;
      const lies = (x: number, z: number): boolean => on(x, z) && RING.every(([u, v]) => on(x + u * half, z + v * half));
      if (lies(p.x, p.z)) return p;
      const walk = Math.min(U.walk, walks.off(p.x, p.z));
      for (let m = U.step; m <= U.move + 1e-9; m += U.step)
        for (const [u, v] of RING) {
          const [x, z] = [p.x + u * m, p.z + v * m];
          if (!lies(x, z) || walks.off(x, z) < walk || inside(x, z) || RING.some(([a, b]) => inside(x + a * half, z + b * half))) continue;
          if (there.at(x, z).some((o) => o !== p && Math.hypot(o.x - x, o.z - z) < U.apart)) continue;
          return { ...p, x, z };
        }
      return p;
    }),
  };
}
