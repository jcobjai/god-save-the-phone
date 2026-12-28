import { STASH, STASH_FLOW, TUBE } from '../config';
import type { NavData } from '../map/types';
import type { PavementPaths } from './PavementPaths';
import { tubeDoors } from './tube';

export type StashKind = 'bin' | 'kebab' | 'bush' | 'repair' | 'phonebox' | 'locker' | 'cafe' | 'courier';

export interface StashPoint {
  kind: StashKind;
  name: string;
  x: number;
  z: number;
}

/** Where phones can be put: particular bins, a mate's kebab shop, garden bushes, a repair shop's back room, phone boxes, Deep Line lockers and café back doors. */
export function placeStashes(nav: NavData, paths: PavementPaths): StashPoint[] {
  const out: StashPoint[] = [];
  const inside = (x: number, z: number): boolean => x > nav.bounds.minX + 8 && x < nav.bounds.maxX - 8 && z > nav.bounds.minZ + 8 && z < nav.bounds.maxZ - 8;
  for (const v of nav.venues) if (v.kind === 'kebab' || v.kind === 'repair') out.push({ kind: v.kind, name: v.name, x: v.x, z: v.z });
  for (const name of STASH.bushes) {
    const p = nav.places.find((q) => q.name === name);
    const s = p && paths.nearestSample(p.x + STASH.bushOffset, p.z + STASH.bushOffset);
    if (s && inside(s.x, s.z)) out.push({ kind: 'bush', name: `${name.toUpperCase()} BUSH`, x: s.x, z: s.z });
  }
  for (const p of nav.props) {
    if (p.type !== 'bin' || !inside(p.x, p.z) || out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < (o.kind === 'bin' ? STASH.binSpacing : STASH.binClear))) continue;
    out.push({ kind: 'bin', name: 'A CERTAIN BIN', x: p.x, z: p.z });
  }
  for (const p of nav.props) {
    if (p.type !== 'phone_box' || !inside(p.x, p.z)) continue;
    if (out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < (o.kind === 'phonebox' ? STASH_FLOW.phoneboxSpacing : STASH.binClear))) continue;
    out.push({ kind: 'phonebox', name: 'A PHONE BOX', x: p.x, z: p.z });
  }
  const stairs = tubeDoors(nav);
  for (const p of nav.props) {
    if (p.type !== 'station' || !inside(p.x, p.z)) continue;
    if (stairs.some((d) => Math.hypot(d.x - p.x, d.z - p.z) < TUBE.radius + STASH.lockerStairsMargin) || out.some((o) => o.kind === 'locker' && Math.hypot(o.x - p.x, o.z - p.z) < STASH.lockerSpacing)) continue;
    out.push({ kind: 'locker', name: 'A DEEP LINE LOCKER', x: p.x, z: p.z });
  }
  // A café's back door shares its spot with the counter: the stash offer comes first, with a bag to hide.
  for (const v of nav.venues) if (v.kind === 'cafe' && inside(v.x, v.z)) out.push({ kind: 'cafe', name: `${v.name} BACK DOOR`, x: v.x, z: v.z });
  return out;
}
