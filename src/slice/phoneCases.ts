import type { Color } from 'three';
import { Faces, col } from './faces';

/**
 * GFX-MAP, step 710: cases for telephones, on their hooks: round at the corners, a hole for the camera, something printed on
 * most. (They were plain bricks of one colour with a black square.)
 */
export const PRINTS = ['stripes', 'halves', 'crown', 'dots', 'clear', 'heart', 'waves', 'plain'] as const;
export const CASE = { w: 0.092, h: 0.17 } as const;
const [CARD, HOLE] = [0xf4f2ea, 0x141416];

/** One hung with its foot at (x, y, z), of colour `c`, printed in `ink`. */
export function phoneCase(o: Faces, x: number, y: number, z: number, c: number, ink: number, n: number): void {
  const [w, h] = [CASE.w / 2, CASE.h];
  const flat = (up: number, dx: number, dy: number, ...l: readonly (readonly [number, number, Color])[]): void => {
    for (let i = 1; i < l.length - 1; i++) {
      const [a, b, e] = [l[0]!, l[i]!, l[i + 1]!];
      o.tri([x + a[0] + dx, y + a[1] + dy, z + up], [x + b[0] + dx, y + b[1] + dy, z + up], [x + e[0] + dx, y + e[1] + dy, z + up], a[2], b[2], e[2]);
    }
  };
  const r = 0.016;
  const shape = (low: Color, high: Color): readonly (readonly [number, number, Color])[] => [[-w + r, 0, low], [w - r, 0, low], [w, r, low], [w, h - r, high], [w - r, h, high], [-w + r, h, high], [-w, h - r, high], [-w, r, low]];
  // What it throws on the board, the card it hangs by, itself.
  flat(-0.011, 0.007, -0.009, ...shape(col(0x9a9a96), col(0x9a9a96)).filter((_, i) => i !== 6 && i !== 7));
  flat(-0.002, 0, 0, [-0.02, h - 0.01, col(CARD, 0.9)], [0.02, h - 0.01, col(CARD, 0.9)], [0.02, h + 0.026, col(CARD)], [-0.02, h + 0.026, col(CARD)]);
  const what = PRINTS[n % PRINTS.length]!;
  const body = what === 'clear' ? 0xdfe8ea : c;
  flat(0, 0, 0, ...shape(col(body, 0.74), col(body, 1.16)));
  const i0 = col(what === 'clear' ? c : ink);
  const at = (...l: readonly (readonly [number, number])[]): void => flat(0.001, 0, 0, ...l.map(([a, b]) => [a, b, i0] as const));
  if (what === 'stripes') for (const e of [0, 1, 2]) at([-w, 0.022 + e * 0.034], [w, 0.05 + e * 0.034], [w, 0.064 + e * 0.034], [-w, 0.036 + e * 0.034]);
  else if (what === 'halves') at([-w, r], [-w + r, 0], [w - r, 0], [w, r], [w, 0.05], [-w, 0.1]);
  else if (what === 'crown') {
    at([-0.026, 0.045], [0.026, 0.045], [0.026, 0.056], [-0.026, 0.056]);
    for (const e of [-1, 0, 1]) at([e * 0.017 - 0.009, 0.056], [e * 0.017 + 0.009, 0.056], [e * 0.024, 0.09 - Math.abs(e) * 0.004]);
  } else if (what === 'dots') for (let j = 0; j < 7; j++) {
    const [a, b, q] = [(((j * 2) % 5) - 2) * 0.017, 0.018 + j * 0.0135, 0.0075];
    at([a - q, b], [a, b - q], [a + q, b], [a, b + q]);
  } else if (what === 'heart') at([0, 0.03], [0.029, 0.066], [0.021, 0.084], [0, 0.074], [-0.021, 0.084], [-0.029, 0.066]);
  else if (what === 'waves') for (const e of [0, 1, 2]) for (const s of [-1, 1]) at([s < 0 ? -w : 0, 0.02 + e * 0.032], [s < 0 ? 0 : w, 0.02 + e * 0.032], [s * w * 0.5, 0.02 + e * 0.032 + 0.017]);
  else if (what === 'clear') at([-w * 0.6, 0.02], [w * 0.6, 0.02], [w * 0.6, 0.095], [-w * 0.6, 0.095]);
  // The hole for the camera, two eyes to it.
  const lens = (a: number, b: number, q: number, t: Color, up: number): void => flat(up, 0, 0, [a - q, b, t], [a, b - q, t], [a + q, b, t], [a, b + q, t]);
  flat(0.0015, 0, 0, [-0.039, h - 0.052, col(HOLE)], [-0.012, h - 0.052, col(HOLE)], [-0.012, h - 0.012, col(HOLE)], [-0.039, h - 0.012, col(HOLE)]);
  for (const e of [0.022, 0.041]) lens(-0.0255, h - e, 0.0065, col(0x5a6a78), 0.002);
}
