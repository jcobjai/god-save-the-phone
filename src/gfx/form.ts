/** GFX-FRONTS: the two forms of a rebuilt street front. */
export type Form = 'full' | 'lite';

/** Metres from (x, z) to the box [minX, minZ, maxX, maxZ]: 0 inside it. */
export function boxDistance(box: readonly [number, number, number, number], x: number, z: number): number {
  return Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - z, 0, z - box[3]));
}

/** Which form fronts `d` metres off should be in: full inside `full`, lite beyond `lite`, and as they are in between. */
export function formAt(now: Form, d: number, at: { full: number; lite: number }): Form {
  return now === 'full' ? (d > at.lite ? 'lite' : 'full') : d < at.full ? 'full' : 'lite';
}
