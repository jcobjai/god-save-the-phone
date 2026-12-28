import { CITY_DETAIL as D } from '../../src/config';
import { type Pt, hash01 } from '../../src/map/geom2d';
import { type Family, tileLayer } from '../../src/map/tiles';
import type { MeshBuilder, V3 } from './glb';

/**
 * Coarse blocks outside the baked extent, so a street that runs off the map ends in more town and not in a field. Never
 * reachable, no collision. GFX-MAP, step 243: a block near the edge is six houses, back to back, each of its own height,
 * brick and roof, with stacks over the party walls; one further off is two. (They were cubes, all much alike.)
 */
export interface FarHouse {
  h: number;
  family: Family;
  bays: 'a' | 'b';
  k: number;
  /** How far its ridge is over its walls (m); 0: a flat roof. */
  ridge: number;
  stack: boolean;
}

const FAMILIES: readonly Family[] = ['stock', 'stock', 'portland', 'stucco', 'sooty', 'red'];

/** The houses of a block: two rows of three near the edge of the map, one row of two beyond. */
export function farHouses(id: number, near: boolean): FarHouse[] {
  const F = D.farBlocks;
  const pick = (h: number): Family => FAMILIES[Math.min(FAMILIES.length - 1, Math.floor(h * FAMILIES.length))]!;
  const block = F.height.min + hash01(id, 1) * (F.height.max - F.height.min);
  const own = pick(hash01(id, 2));
  return Array.from({ length: near ? 6 : 2 }, (_, i) => {
    const r = (n: number): number => hash01(id * 7 + i, n);
    // A block was mostly put up by one hand; no two in a row are of one height.
    const h = block * (0.78 + 0.2 * r(11) + (i % 2) * 0.16);
    return {
      h,
      family: r(12) < 0.45 ? own : pick(r(13)),
      bays: r(14) < 0.5 ? 'a' : 'b',
      k: 0.74 + r(15) * 0.24,
      ridge: near && r(16) < 0.45 ? 2.6 + r(17) * 1.6 : 0,
      stack: near && r(18) < 0.6,
    } as const;
  });
}

const world = (p: Pt, y: number): V3 => [p[0], y, -p[1]];

export function emitFarBlocks(ext: { minE: number; maxE: number; minN: number; maxN: number }, builderAt: (p: Pt) => MeshBuilder): number {
  const F = D.farBlocks;
  const [cos, sin] = [Math.cos(F.angle), Math.sin(F.angle)];
  const cE = (ext.minE + ext.maxE) / 2;
  const cN = (ext.minN + ext.maxN) / 2;
  const reach = Math.hypot(ext.maxE - ext.minE, ext.maxN - ext.minN) / 2 + F.depth;
  let count = 0;
  const n = Math.ceil(reach / F.pitch);
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const id = (i + 500) * 1009 + j + 500;
      const c: Pt = [cE + i * F.pitch * cos - j * F.pitch * sin, cN + i * F.pitch * sin + j * F.pitch * cos];
      const half = F.pitch / 2 - F.gap / 2;
      const out = Math.max(ext.minE - c[0], c[0] - ext.maxE, ext.minN - c[1], c[1] - ext.maxN);
      if (out < half * 1.45 || out > F.depth) continue;
      block(builderAt(c), id, c, half, out < F.near);
      count++;
    }
  return count;

  function block(b: MeshBuilder, id: number, c: Pt, half: number, near: boolean): void {
    const houses = farHouses(id, near);
    const [cols, rows] = near ? [3, 2] : [2, 1];
    // Along one street or the other.
    const turn = hash01(id, 6) < 0.5;
    const at = (u: number, v: number): Pt => {
      const [x, y] = turn ? [v, -u] : [u, v];
      return [c[0] + (x * cos - y * sin) * half, c[1] + (x * sin + y * cos) * half];
    };
    const height = (i: number, j: number): number => (i < 0 || j < 0 || i >= cols! || j >= rows! ? 0 : houses[j * cols! + i]!.h);
    houses.forEach((q, m) => {
      const [i, j] = [m % cols!, Math.floor(m / cols!)];
      const [u0, u1] = [-1 + (2 * i) / cols!, -1 + (2 * (i + 1)) / cols!];
      const [v0, v1] = [-1 + (2 * j) / rows!, -1 + (2 * (j + 1)) / rows!];
      const tint: V3 = [q.k, q.k, q.k * 0.97];
      const dark: V3 = [q.k * 0.6, q.k * 0.6, q.k * 0.58];
      const roof: V3 = [q.k * 0.9, q.k * 0.9, q.k * 0.9];
      const hash = hash01(id * 7 + m, 5);
      const face = tileLayer(`${q.family}_${q.bays}`);
      const blank = tileLayer(`${q.family}_blank`);
      for (const [p0, p1, over] of [
        [at(u0, v0), at(u1, v0), height(i, j - 1)],
        [at(u1, v0), at(u1, v1), height(i + 1, j)],
        [at(u1, v1), at(u0, v1), height(i, j + 1)],
        [at(u0, v1), at(u0, v0), height(i - 1, j)],
      ] as const) {
        if (q.h <= over + 0.05) continue;
        const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        const [u, v] = over ? [len / D.blankTile, (q.h - over) / D.blankTile] : [Math.max(1, Math.round(len / D.bayWidth)) / 2, Math.round(q.h / D.storeyHeight) / 2];
        const foot = over ? tint : dark;
        b.addQuad(world(p0, over), world(p1, over), world(p1, q.h), world(p0, q.h), foot, foot, tint, tint, { layer: over ? blank : face, hash, windows: !over, uv: [[0, 0], [u, 0], [u, v], [0, v]] });
      }
      const slate = tileLayer('roof_slate');
      if (q.ridge) {
        const vm = (v0 + v1) / 2;
        const y = q.h + q.ridge;
        for (const [a, d] of [[[u0, v0], [u1, v0]], [[u1, v1], [u0, v1]]] as const)
          b.addQuad(world(at(...a), q.h), world(at(...d), q.h), world(at(d[0], vm), y), world(at(a[0], vm), y), roof, roof, tint, tint, { layer: slate, uv: [[0, 0], [4, 0], [4, 3], [0, 3]] });
        b.addTri(world(at(u1, v0), q.h), world(at(u1, v1), q.h), world(at(u1, vm), y), tint, tint, tint, { layer: blank, uv: [[0, 0], [4, 0], [2, 1]] });
        b.addTri(world(at(u0, v1), q.h), world(at(u0, v0), q.h), world(at(u0, vm), y), tint, tint, tint, { layer: blank, uv: [[0, 0], [4, 0], [2, 1]] });
      } else b.addQuad(world(at(u0, v0), q.h), world(at(u1, v0), q.h), world(at(u1, v1), q.h), world(at(u0, v1), q.h), roof, roof, roof, roof, { layer: slate, flat: true, uv: [[0, 0], [4, 0], [4, 5], [0, 5]] });
      if (q.stack) {
        // Over the wall it shares, or its end wall, across the row.
        const v = v0 + (v1 - v0) * (0.3 + 0.4 * hash01(id * 7 + m, 19));
        const [du, dv] = [0.55 / half, 1.3 / half];
        const u = u1 - du * 1.2;
        const top = q.h + Math.max(q.ridge, 0.6) + 1.7;
        const k = [at(u - du, v - dv), at(u + du, v - dv), at(u + du, v + dv), at(u - du, v + dv)];
        for (let e = 0; e < 4; e++) b.addQuad(world(k[e]!, q.h), world(k[(e + 1) % 4]!, q.h), world(k[(e + 1) % 4]!, top), world(k[e]!, top), tint, tint, tint, tint, { layer: blank, uv: [[0, 0], [0.4, 0], [0.4, 0.8], [0, 0.8]] });
      }
    });
  }
}
