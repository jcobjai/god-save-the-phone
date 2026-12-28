/**
 * GFX-MAP, step 15: the twelve lamps of the hand-built street were lit, at no brightness, all day and all over the map,
 * and every lit pixel anywhere worked each of them out (a quarter of the time a frame takes to draw). How much of
 * themselves they are, `d` m from the middle of the street: nothing by day or beyond `off`, all within `full`. At
 * nothing they are taken out of the scene's lights (`Slice.update`), which is another set of shaders: both are made
 * while loading (`src/gfx/warm.ts`).
 */
export function lampShare(night: number, d: number, reach: { full: number; off: number }): number {
  if (night <= 0 || d >= reach.off) return 0;
  return d <= reach.full ? 1 : (reach.off - d) / (reach.off - reach.full);
}
