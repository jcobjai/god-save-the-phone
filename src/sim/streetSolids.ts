import { ACTS, GFX, SCAFFOLD, SOLIDS } from '../config';
import { polesOf } from '../map/scaffolds';
import type { NavData } from '../map/types';

export interface StreetSolid {
  x: number;
  z: number;
  radius: number;
  kind: string;
}

/** Street furniture hard enough to ride into. Anything in front of a shop door or on a spawn is left soft. */
export function streetSolids(nav: NavData): StreetSolid[] {
  const out: StreetSolid[] = [];
  for (const p of nav.props) {
    const radius = SOLIDS.radius[p.type];
    if (radius === undefined) continue;
    if (nav.venues.some((v) => Math.hypot(v.x - p.x, v.z - p.z) < SOLIDS.doorClear) || nav.spawns.some((v) => Math.hypot(v.x - p.x, v.z - p.z) < SOLIDS.spawnClear)) continue;
    out.push({ x: p.x, z: p.z, radius, kind: p.type });
  }
  // The street acts stand on a box.
  for (const a of ACTS.acts) out.push({ x: a.x, z: a.z, radius: ACTS.solid, kind: 'act' });
  for (const s of nav.scaffolds ?? []) for (const [x, z] of polesOf(s).at) out.push({ x, z, radius: SCAFFOLD.pole, kind: 'lamp' });
  for (const p of nav.pillars ?? []) out.push({ x: p.x, z: p.z, radius: GFX.pillars.radius, kind: 'lamp' });
  return out;
}

/** What a hard bump was against: a post if one is close in the direction of travel, otherwise the wall. */
export function bumpKind(solids: readonly StreetSolid[], x: number, z: number): 'pole' | 'wall' {
  return solids.some((s) => Math.hypot(s.x - x, s.z - z) < s.radius + SOLIDS.touch) ? 'pole' : 'wall';
}
