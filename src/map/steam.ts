import { STEAM } from '../config';
import { chance } from './backStreets';
import type { NavIron, XZ } from './types';

/** GFX-MAP, step 372: the manholes in the road that steam: some of them, well apart. */
export function steamVents(iron: readonly NavIron[]): XZ[] {
  const out: XZ[] = [];
  for (const [x, z, , kind] of iron)
    if (kind === 0 && chance(x, z, 372) < STEAM.share && out.every((o) => Math.hypot(o[0] - x, o[1] - z) >= STEAM.apart)) out.push([x, z]);
  return out;
}
