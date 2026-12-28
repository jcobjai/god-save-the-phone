/** GFX-MAP, step 478: which of the bake's triangles are one chimney, so that it is hidden whole or not at all (`town.ts`). */
export type P = readonly [number, number, number];
export interface Piece {
  /** Is it of a pot? Everything the bake draws with that tile is. */
  pot: boolean;
  at: readonly [P, P, P];
}

/** Half a stack from corner to corner, and a finger (m): `CITY_DETAIL.chimney`. */
const REACH = 0.86;
/** The pots of one stack are nearer to each other than this, those of two are not (m). */
const PAIR = 1.3;
/** The shortest a stack stands under its pots, foot in the roof (m). */
const DOWN = 7;

/** Indices into `all`, chimney by chimney. */
export function stacksOf(all: readonly Piece[]): number[][] {
  // Middles of the pots: by corner, from the box round those that hang together.
  const pots: { x0: number; x1: number; z0: number; z1: number; y: number }[] = [];
  for (const { pot, at } of all) {
    if (!pot) continue;
    const xs = at.map((p) => p[0]);
    const zs = at.map((p) => p[2]);
    const b = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), y: Math.min(...at.map((p) => p[1])) };
    const on = pots.find((o) => Math.hypot(Math.max(o.x1, b.x1) - Math.min(o.x0, b.x0), Math.max(o.z1, b.z1) - Math.min(o.z0, b.z0)) < PAIR && Math.abs(o.y - b.y) < 1);
    if (!on) pots.push(b);
    else [on.x0, on.x1, on.z0, on.z1, on.y] = [Math.min(on.x0, b.x0), Math.max(on.x1, b.x1), Math.min(on.z0, b.z0), Math.max(on.z1, b.z1), Math.min(on.y, b.y)];
  }
  return pots.map((o) => {
    const [x, z] = [(o.x0 + o.x1) / 2, (o.z0 + o.z1) / 2];
    return all.flatMap(({ at }, i) => (at.every((p) => Math.hypot(p[0] - x, p[2] - z) < REACH && p[1] > o.y - DOWN) ? [i] : []));
  });
}
