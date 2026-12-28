import type * as THREE from 'three';
import { GFX } from '../config';
import { across, holds, type Underside } from '../map/undersides';
import type { NavData } from '../map/types';
import { Kit, wallFrame } from './kit';
import type { MergePlan } from './merge';
import type { Piece } from './signature';
import { type Pier, underpinned } from './underpin';

/** GFX-MAP, step 342: plaster under the storeys that stand out over the pavement, beams across that carry them and a band round the edge. (`cx`, `cz`: what it is built about.) */
export function soffit(k: Kit, u: Underside, [cx, cz]: readonly [number, number]): void {
  const { drop, beam, every, band } = GFX.soffit;
  const y = u.y - drop;
  for (const t of u.tris) k.poly('rubbed', t.map(([x, z]) => [x - cx, y, z - cz] as const), 0xe4decf);
  // Across the shorter way, from the house out.
  const [dx, dz] = [-u.way[1], u.way[0]];
  const [ox, oz] = u.edges[0]![0];
  const s = u.tris.flatMap((t) => t.map(([x, z]) => (x - ox) * u.way[0] + (z - oz) * u.way[1]));
  const [lo, hi] = [Math.min(...s), Math.max(...s)];
  const n = Math.max(1, Math.round((hi - lo) / every));
  for (let i = 1; i < n; i++) {
    const d = lo + ((hi - lo) * i) / n;
    const p = [ox + u.way[0] * d, oz + u.way[1] * d] as const;
    for (const [a, b] of across(u, p, [dx, dz])) {
      if (b - a < 0.6) continue;
      const at = (t: number): [number, number] => [p[0] + dx * t - cx, p[1] + dz * t - cz];
      k.at(wallFrame(at(a + 0.05), at(b - 0.05), 0).frame, () => {
        k.box('iron', (b - a - 0.1) / 2, y - beam, 0, b - a - 0.1, beam, 0.07, 0x4a5650);
        k.box('iron', (b - a - 0.1) / 2, y - beam - 0.012, 0, b - a - 0.1, 0.03, 0.2, 0x4a5650);
      });
    }
  }
  const mid = u.tris.flat().reduce(([x, z], q, _, l) => [x + q[0] / l.length, z + q[1] / l.length], [0, 0]);
  for (const [a, b] of u.edges) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.3) continue;
    // (The inside is on the side of the middle.)
    const side = Math.sign(-(b[1] - a[1]) * (mid[0] - a[0]) + (b[0] - a[0]) * (mid[1] - a[1])) || 1;
    k.at(wallFrame([a[0] - cx, a[1] - cz], [b[0] - cx, b[1] - cz], 0).frame, () => k.box('concrete', L / 2, y - band, side * 0.09, L, band, 0.16, 0xcfcabd));
  }
}

/** Step 538: a pillar under it at (x, z): a granite foot, a smooth round shaft of stone, an iron collar and a plate under the beams. */
export function pillar(k: Kit, x: number, z: number, y: number): void {
  const R = GFX.pillars.radius;
  const top = y - GFX.soffit.drop - GFX.soffit.beam - 0.012;
  k.box('granite', x, 0, z, R * 2 + 0.12, 0.3, R * 2 + 0.12, 0x8a8884, 0.02);
  k.tube('portland', x, 0.3, z, R - 0.02, R - 0.04, top - 0.52, 0xd6cfbf, k.lean ? 14 : 20);
  k.tube('iron', x, top - 0.3, z, R + 0.01, R + 0.01, 0.06, 0x4a5650, 14);
  k.box('portland', x, top - 0.22, z, R * 2 + 0.04, 0.1, R * 2 + 0.04, 0xcfcabd, 0.01);
  k.box('iron', x, top - 0.12, z, R * 2 + 0.24, 0.12, R * 2 + 0.24, 0x4a5650);
}

export function buildSoffits(all: readonly Underside[], posts: NonNullable<NavData['pillars']>, mats: Map<string, THREE.Material>, plan?: MergePlan, piers?: (u: Underside) => readonly Pier[]): Piece[] {
  return all.map((u) => {
    const l = u.tris.flat();
    const [x, z] = [l.reduce((s, p) => s + p[0], 0) / l.length, l.reduce((s, p) => s + p[1], 0) / l.length];
    const k = new Kit();
    soffit(k, u, [x, z]);
    const stood = posts.filter((p) => p.y === u.y && holds(u.tris, p.x, p.z));
    for (const p of stood) pillar(k, p.x - x, p.z - z, u.y);
    // Step 699: where there are no pillars, brackets from the house carry it.
    if (piers && !stood.length) underpinned(k, u, piers(u), [x, z]);
    const group = k.build(mats, plan);
    group.position.set(x, 0, z);
    group.name = 'soffit';
    return { id: 'soffit', x, z, group, see: GFX.soffit.see };
  });
}
