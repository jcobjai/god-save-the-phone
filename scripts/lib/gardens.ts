import { BAKE } from '../../src/config';
import { difference, intersect, offsetPolylines, offsetRegion, type Paths, union } from './clip';
import type { Pt } from '../../src/map/geom2d';

/** GFX-MAP, step 161: the paved paths across the grass: every mapped footway over `green` that is not a trodden one. Slabs lie there, but
 * for a round of grass about each of the `trees`. */
export function gardenPaths(green: Paths, foot: readonly { pts: readonly Pt[]; kind: string; tags: { surface?: string } }[], trees: readonly Pt[] = []): Paths {
  const lines = foot.filter((f) => f.kind !== 'crossing' && !BAKE.garden.trodden.includes(f.tags.surface ?? '')).map((f) => f.pts);
  const rounds = offsetPolylines(trees.map(([e, n]) => [[e, n], [e + 0.01, n]]), BAKE.garden.tree, BAKE.garden.arc);
  return difference(intersect(offsetPolylines(lines, BAKE.garden.path / 2, BAKE.garden.arc), green), rounds);
}

/** Step 456: the lawns with a strip of slabs before every house, and what that leaves too narrow to mow gone. (A ribbon away from any house stays.) */
export function offWalls(green: Paths, houses: Paths): Paths {
  const { wall, ribbon, arc } = BAKE.garden;
  const strip = offsetRegion(houses, wall, arc);
  const left = difference(green, strip);
  const broad = offsetRegion(offsetRegion(left, -ribbon / 2, arc), ribbon / 2 + 0.05, arc);
  // Only close to the houses: elsewhere the map is right.
  return union(intersect(left, broad), difference(left, offsetRegion(houses, wall + ribbon * 2, arc)));
}
