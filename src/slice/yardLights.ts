import type { Material } from 'three';
import { Walls } from '../map/backStreets';
import { CUT_LIST } from '../map/cuts';
import { inRing } from '../map/edge';
import type { CollisionWall, XZ } from '../map/types';
import { Faces, col } from './faces';
import { Kit } from './kit';
import type { MergePlan } from './merge';
import type { Piece } from './signature';

/**
 * GFX-MAP, step 718: over Neal's Yard, from house to house and to and fro: wires with a bulb every half metre and, between
 * them, paper lanterns in the colours of the houses.
 */
export const LANTERNS = [0xe88a4a, 0x5a94cc, 0xe8748e, 0xf0c452, 0x58b8aa, 0xa584cc, 0x8ab868] as const;
/** From one to the next along the yard, how high at the walls, how far its other end is on, the narrowest and the widest, from how far one sees them (m). */
const Y = { every: 4.2, up: 6.1, on: 2, span: [3.6, 18] as const, see: 150 };

export function yardWires(walls: readonly CollisionWall[]): { a: XZ; b: XZ }[] {
  const path = CUT_LIST.find((c) => c.name === "NEAL'S YARD")?.path ?? [];
  const tall = new Walls(walls.filter((w) => w.y1 > Y.up + 1 && w.y0 < Y.up - 0.5));
  // (A lower house is in its way, and nothing to hang it from.)
  const there = walls.filter((w) => w.y1 > Y.up - 1 && w.y0 < Y.up + 0.8);
  const any = new Walls(there);
  const out: { a: XZ; b: XZ }[] = [];
  let next = 5;
  let gone = 0;
  for (let i = 1; i < path.length; i++) {
    const [p, q] = [path[i - 1]!, path[i]!];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [tx, tz] = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
    for (; next < gone + len; next += Y.every) {
      const d = next - gone;
      // (One goes in under a house; and before the far mouth it is the street's sky.)
      if (i === path.length - 1 || there.some((w) => inRing(w.ring, p[0] + tx * d, p[1] + tz * d))) continue;
      const s = out.length % 2 ? 1 : -1;
      const end = (way: number, on: number): XZ | null => {
        const [x, z] = [p[0] + tx * (d + on), p[1] + tz * (d + on)];
        const l = tall.hit(x, z, -tz * way, tx * way, Y.span[1]);
        return l < Y.span[1] && any.hit(x, z, -tz * way, tx * way, Y.span[1]) > l - 0.05 ? [x - tz * way * l, z + tx * way * l] : null;
      };
      const [a, b] = [end(1, (-s * Y.on) / 2), end(-1, (s * Y.on) / 2)];
      if (!a || !b) continue;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < Y.span[0] || L > Y.span[1]) continue;
      // (Aslant as it is, a corner may stand in its way that neither end met.)
      const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      if (any.hit(a[0] + ux * 0.1, a[1] + uz * 0.1, ux, uz, L) > L - 0.25) out.push({ a, b });
    }
    gone += len;
  }
  return out;
}

/** Along x from 0 to `span`, its ends at height 0. */
export function garland(k: Kit, span: number, n: number): void {
  const at = (x: number): number => -0.045 * span * 4 * (x / span) * (1 - x / span);
  const parts = Math.max(6, Math.round(span / 0.9));
  for (let i = 0; i < parts; i++) k.rod('iron', [(span * i) / parts, at((span * i) / parts), 0], [(span * (i + 1)) / parts, at((span * (i + 1)) / parts), 0], 0.008, 0x1c1d20, 4);
  for (const x of [0.02, span - 0.02]) k.box('iron', x, -0.06, 0, 0.04, 0.12, 0.08, 0x26282c);
  const bulbs = Math.floor((span - 0.6) / 0.52);
  const from = (span - (bulbs - 1) * 0.52) / 2;
  const o = new Faces();
  for (let i = 0; i < bulbs; i++) {
    const x = from + i * 0.52;
    const y = at(x);
    if (i % 4 !== (n % 3) + 1) {
      k.tube('iron', x, y - 0.06, 0, 0.018, 0.014, 0.055, 0x1c1d20, 5);
      k.ball('festoon', x, y - 0.095, 0, 0.042, 0xffd9a0, 1.2, 7);
      continue;
    }
    // A lantern: a round of paper on hoops, dark rings at both ends, a tassel.
    const c = LANTERNS[(i + n * 3) % LANTERNS.length]!;
    const R = 0.17 + ((i + n) % 3) * 0.025;
    const mid = y - 0.09 - R * 0.86;
    const rings = [-1, -0.72, -0.36, 0, 0.36, 0.72, 1].map((v) => [R * Math.max(0.34, Math.sqrt(1 - (v * 0.94) ** 2)), mid + v * R * 0.86, col(c, (Math.abs(v) === 0.36 ? 0.78 : 1.02) + 0.26 * v)] as const);
    o.turned(x, 0, rings, 10);
    o.turned(x, 0, [[R * 0.35, mid - R * 0.9, col(0x2a2022)], [R * 0.35, mid - R * 0.82, col(0x2a2022)]], 8);
    o.turned(x, 0, [[R * 0.35, mid + R * 0.82, col(0x2a2022)], [R * 0.33, mid + R * 0.92, col(0x2a2022)]], 8);
    o.stick([x, y - 0.1, 0], [x + 0.001, y, 0], 0.006, col(0x1c1d20));
    o.tri([x - 0.014, mid - R * 0.9 - 0.13, 0], [x + 0.014, mid - R * 0.9 - 0.13, 0], [x, mid - R * 0.88, 0], col(0xd8b050));
  }
  // (Paper with a light in it: the same stuff as the bulbs, by day and by night.)
  o.put(k, 'festoon');
}

export function buildYardLights(walls: readonly CollisionWall[], kerb: number, mats: Map<string, Material>, plan?: MergePlan): Piece[] {
  return yardWires(walls).map(({ a, b }, i) => {
    const k = new Kit();
    k.move(a[0], kerb + Y.up + (i % 3) * 0.25, a[1], () => garland(k, Math.hypot(b[0] - a[0], b[1] - a[1]), i), -Math.atan2(b[1] - a[1], b[0] - a[0]));
    const group = k.build(mats, plan);
    group.name = `yardLights_${i}`;
    return { id: `yardLights${i}`, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, group, see: Y.see };
  });
}
