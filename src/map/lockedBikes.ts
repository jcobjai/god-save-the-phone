import { GFX, TIDY } from '../config';
import { hash01 } from './geom2d';
import type { CollisionData, NavData, NavProp } from './types';

/**
 * GFX-MAP, step 332: which of the street's bicycle racks have a bicycle locked to them, and which kind (`s`, from 1:
 * `src/slice/locked.ts`). The same ones every time; none where it would stand in a wall, in something else or in the next one.
 */
export function withLockedBikes(nav: NavData, collision: CollisionData): NavData {
  const L = GFX.locked;
  const [hx, hz] = L.half;
  // Points over what one covers: it stands on the side of its rack away from the road (+z of its frame).
  const spots = [-1, -0.5, 0, 0.5, 1].flatMap((a) => [0, 0.5, 1].map((b) => [a * hx, b * hz * 2] as const));
  const over = (p: NavProp): [number, number][] => {
    const [c, s] = [Math.cos(p.h ?? 0), Math.sin(p.h ?? 0)];
    return spots.map(([a, b]) => [p.x + a * c - b * s, p.z + a * s + b * c]);
  };
  const walls = collision.walls.map((w) => {
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < w.ring.length; i += 2) {
      b[0] = Math.min(b[0]!, w.ring[i]!);
      b[1] = Math.min(b[1]!, w.ring[i + 1]!);
      b[2] = Math.max(b[2]!, w.ring[i]!);
      b[3] = Math.max(b[3]!, w.ring[i + 1]!);
    }
    return { ring: w.ring, b };
  });
  const walled = (at: readonly [number, number][]): boolean =>
    walls.some(({ ring, b }) => {
      if (at[0]![0] < b[0]! - 2 || at[0]![0] > b[2]! + 2 || at[0]![1] < b[1]! - 2 || at[0]![1] > b[3]! + 2) return false;
      return at.some(([x, z]) => {
        let within = false;
        for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2)
          if (ring[i + 1]! > z !== ring[j + 1]! > z && x < ((ring[j]! - ring[i]!) * (z - ring[i + 1]!)) / (ring[j + 1]! - ring[i + 1]!) + ring[i]!) within = !within;
        return within;
      });
    });
  const done: [number, number][][] = [];
  const props = nav.props.map((p, i) => {
    if (p.type !== 'bike_rack' || hash01(i, L.salt) >= L.full) return p;
    const at = over(p);
    if (walled(at)) return p;
    if (nav.props.some((q) => q !== p && q.type !== 'bike_rack' && Math.abs(q.x - p.x) < 3 && Math.abs(q.z - p.z) < 3 && at.some(([x, z]) => Math.hypot(q.x - x, q.z - z) < Math.min(...(TIDY.half[q.type] ?? [0.3, 0.3])) + L.clear))) return p;
    if (done.some((o) => Math.abs(o[0]![0] - at[0]![0]) < 4 && o.some(([x, z]) => at.some(([u, v]) => Math.hypot(x - u, z - v) < L.apart)))) return p;
    done.push(at);
    let r = hash01(i, L.salt + 1);
    let s = 0;
    while (s < L.share.length - 1 && r >= L.share[s]!) r -= L.share[s++]!;
    return { ...p, s: s + 1 };
  });
  return { ...nav, props };
}
