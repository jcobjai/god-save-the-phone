import { GFX } from '../config';

/**
 * Step 421: what goes round on an axle that looks out of the wall (`aSurf.w` of 4). A point says in its two UVs where it is round the
 * hub: `uv.x` is the way along the wall (0 to 2 pi) and 8 for each of `PARTS` parts of a round; `uv.y` its distance, less than
 * nought for what turns fast.
 */
export const TURN = GFX.hung.turn;
const PARTS = 1024;
export const STEP = (Math.PI * 2) / PARTS;
export function turnUv(way: number, along: number, up: number, fast: boolean): [number, number] {
  const round = Math.PI * 2;
  const part = ((Math.round(Math.atan2(up, along) / STEP) % PARTS) + PARTS) % PARTS;
  return [(((way % round) + round) % round) + 8 * part, Math.hypot(along, up) * (fast ? -1 : 1)];
}
/** Where the shader puts such a point at `t` seconds: the same sum, for tests. */
export function turnedAt(p: readonly [number, number, number], uv: readonly [number, number], t: number): [number, number, number] {
  const part = Math.floor(uv[0] / 8);
  const way = uv[0] - part * 8;
  const [a, r] = [part * STEP, Math.abs(uv[1])];
  const b = a + t * (uv[1] < 0 ? TURN.fast : TURN.slow);
  const [x, y] = [r * (Math.cos(b) - Math.cos(a)), r * (Math.sin(b) - Math.sin(a))];
  return [p[0] + Math.cos(way) * x, p[1] + y, p[2] + Math.sin(way) * x];
}
