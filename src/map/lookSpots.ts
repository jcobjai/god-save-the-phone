import { BAKE, LOOK_WORDS, PEOPLE_STREET, TACTILE } from '../config';
import { hash01 } from './geom2d';
import type { NavData } from './types';

/** A pair of words on the road at a crossing, for whoever stands at the kerb. */
export interface LookSpot {
  /** The foot of the kerb. */
  x: number;
  z: number;
  /** Which way they face, over the road. */
  fx: number;
  fz: number;
  /** Where the nearest vehicle comes from. */
  right: boolean;
  street: string;
}

/** GFX-MAP, step 227: every crossing that has them: those with lights, and some of the rest. */
export function lookSpots(nav: Pick<NavData, 'roads' | 'props' | 'tactile' | 'bounds'>): LookSpot[] {
  const W = LOOK_WORDS;
  const out: LookSpot[] = [];
  const b = nav.bounds;
  const zebras = nav.props.filter((p) => p.type === 'belisha');
  for (const t of nav.tactile ?? []) {
    if (t.x < b.minX + 2 || t.x > b.maxX - 2 || t.z < b.minZ + 2 || t.z > b.maxZ - 2) continue;
    if (!t.red && hash01(Math.round(t.x * 10) * 4099 + Math.round(t.z * 10), 227) > W.share) continue;
    if (zebras.some((p) => Math.hypot(p.x - t.x, p.z - t.z) < W.zebra + 1)) continue;
    const [fx, fz] = [-Math.cos(t.h), -Math.sin(t.h)];
    const foot = BAKE.kerbStone + TACTILE.depth / 2;
    const [x, z] = [t.x + fx * foot, t.z + fz * foot];
    // The street they step into: the one whose middle is nearest, and only if they cross it square.
    const [px, pz] = [x + fx * W.off, z + fz * W.off];
    let [near, tx, tz] = [Infinity, 0, 0];
    let into = null;
    for (const e of nav.roads.edges) {
      if (e.alley) continue;
      for (let i = 1; i < e.points.length; i++) {
        const [a, b] = [e.points[i - 1]!, e.points[i]!];
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        const l = Math.hypot(dx, dz);
        if (l < 0.01) continue;
        const s = Math.max(0, Math.min(l, ((px - a[0]) * dx + (pz - a[1]) * dz) / l));
        const d = Math.hypot(a[0] + (dx / l) * s - px, a[1] + (dz / l) * s - pz);
        if (d < near) [near, tx, tz, into] = [d, dx / l, dz / l, e];
      }
    }
    if (!into || into.width < W.narrowest || near > into.width / 2 || Math.abs(tx * fx + tz * fz) > 0.4) continue;
    if (PEOPLE_STREET.names.includes(into.name)) continue;
    // Two ways, the near side comes from the right; one way, from wherever it comes.
    out.push({ x, z, fx, fz, right: !into.oneway || tx * -fz + tz * fx < 0, street: into.name });
  }
  return out;
}
