import * as THREE from 'three';
import { GFX } from '../config';
import { overhead } from '../slice/over';
import type { CollisionWall, NavData, NavProp } from './types';

/** How high the lowest flat face over a place is, of those that could be a passage's ceiling (m); null with none. The collision has its ways through all of one height; the ceilings one sees are lower. */
export function ceilings(city: THREE.Object3D): (x: number, z: number) => number | null {
  const [lo, hi] = GFX.passage.ceiling;
  const tris: number[] = [];
  // By 8 m square: step 336 asks of tens of thousands of places.
  const cells = new Map<string, number[]>();
  city.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    const pos = g.getAttribute('position');
    for (let k = 0, n = g.index?.count ?? pos.count; k < n; k += 3) {
      const a = g.index?.getX(k) ?? k;
      const y = pos.getY(a);
      if (y < lo || y > hi) continue;
      const [b, c] = [g.index?.getX(k + 1) ?? k + 1, g.index?.getX(k + 2) ?? k + 2];
      if (Math.abs(pos.getY(b) - y) > 0.01 || Math.abs(pos.getY(c) - y) > 0.01) continue;
      tris.push(pos.getX(a), pos.getZ(a), pos.getX(b), pos.getZ(b), pos.getX(c), pos.getZ(c), y);
      const t = tris.length - 7;
      const [xs, zs] = [[tris[t]!, tris[t + 2]!, tris[t + 4]!], [tris[t + 1]!, tris[t + 3]!, tris[t + 5]!]];
      for (let i = Math.floor(Math.min(...xs) / 8); i <= Math.floor(Math.max(...xs) / 8); i++)
        for (let j = Math.floor(Math.min(...zs) / 8); j <= Math.floor(Math.max(...zs) / 8); j++) {
          const l = cells.get(`${i},${j}`);
          if (l) l.push(t);
          else cells.set(`${i},${j}`, [t]);
        }
    }
  });
  const side = (i: number, j: number, x: number, z: number): number => (tris[j]! - tris[i]!) * (z - tris[i + 1]!) - (tris[j + 1]! - tris[i + 1]!) * (x - tris[i]!);
  return (x, z) => {
    let best = Infinity;
    for (const t of cells.get(`${Math.floor(x / 8)},${Math.floor(z / 8)}`) ?? []) {
      const [p, q, r] = [side(t, t + 2, x, z), side(t + 2, t + 4, x, z), side(t + 4, t, x, z)];
      if (tris[t + 6]! < best && ((p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0))) best = tris[t + 6]!;
    }
    return best < Infinity ? best : null;
  };
}

/**
 * GFX-MAP, step 296: a lamp or more on the ceiling of every way through under a house: along each road and footway, wherever it is
 * covered for a few metres, evenly, and no two nearer than `apart` (two ways may cross in there).
 */
export function passageLights(nav: NavData, walls: readonly CollisionWall[], ceiling: (x: number, z: number) => number | null): NavProp[] {
  const P = GFX.passage;
  const under = overhead(walls, GFX.over);
  const out: NavProp[] = [];
  const hang = (run: readonly (readonly [number, number])[], h: number): void => {
    const long = (run.length - 1) * P.step;
    if (long < P.least) return;
    const n = Math.max(1, Math.round(long / P.every));
    for (let i = 0; i < n; i++) {
      const [x, z] = run[Math.round(((i + 0.5) / n) * (run.length - 1))]!;
      const y = ceiling(x, z);
      if (y !== null && out.every((q) => Math.hypot(q.x - x, q.z - z) >= P.apart)) out.push({ type: 'passage_lamp', x, z, h, y });
    }
  };
  // Roads first; step 338: then the ways on foot, the signed cuts among them, which were still black by night.
  const ways = [...nav.roads.edges, ...nav.pavements.edges.filter((q) => q.kind === 'pedestrian' || q.kind === 'footway')];
  for (const e of ways) {
    let run: (readonly [number, number])[] = [];
    let h = 0;
    let left = 0;
    for (let i = 1; i < e.points.length; i++) {
      const [a, b] = [e.points[i - 1]!, e.points[i]!];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let s = left;
      for (; s <= L; s += P.step) {
        const at = [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L] as const;
        if (under(at[0], at[1])) {
          if (!run.length) h = Math.atan2(b[0] - a[0], a[1] - b[1]);
          run.push(at);
        } else {
          hang(run, h);
          run = [];
        }
      }
      left = s - L;
    }
    hang(run, h);
  }
  return out;
}

export const withPassageLights = (nav: NavData, walls: readonly CollisionWall[], city: THREE.Object3D): NavData => ({ ...nav, props: [...nav.props, ...passageLights(nav, walls, ceilings(city))] });
