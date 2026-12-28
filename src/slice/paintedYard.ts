import { CUT_LIST } from '../map/cuts';
import { hash01 } from '../map/geom2d';
import type { Building } from './front';

/**
 * GFX-MAP, step 715: Neal's Yard, whose houses are painted every colour there is, with flowers at all the windows. (It was
 * stock brick, like the streets one comes to it from.) Only what looks on to the yard itself: the streets keep their brick.
 */
type XZ = readonly [number, number];
/** Wall, window frames. */
export const YARD: readonly (readonly [wall: number, frame: number])[] = [
  [0x7fa9d0, 0xf6e9c8], [0xf0b077, 0x2f5f94], [0xa3c58a, 0xf4efe2], [0xeba3b4, 0x2f5f52], [0xf6cf88, 0x3a6fa4], [0x8accc4, 0xc4553c], [0xb9a2d2, 0xf2e2a0],
];
/** How far (m) from the line one walks a wall may be, and how near a mouth it belongs to the street. */
const [WIDE, MOUTH] = [8.5, 4];
const path = (): readonly XZ[] => CUT_LIST.find((c) => c.name === "NEAL'S YARD")?.path ?? [];

/** Which of `YARD` the front from a to b of this house has; undefined: it is not in the yard. */
export function yardColour(a: XZ, b: XZ, house: number): number | undefined {
  const l = path();
  if (l.length < 2) return undefined;
  const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  // (Nearly all the map's fronts end here.)
  if (Math.abs(x - l[0]![0]) > 90 || Math.abs(z - l[0]![1]) > 90) return undefined;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [nx, nz] = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  for (const e of [l[0]!, l[l.length - 1]!]) if (Math.hypot(e[0] - x, e[1] - z) < MOUTH) return undefined;
  for (let i = 1; i < l.length; i++) {
    const [p, q] = [l[i - 1]!, l[i]!];
    const [ex, ez] = [q[0] - p[0], q[1] - p[1]];
    const t = Math.max(0, Math.min(1, ((x - p[0]) * ex + (z - p[1]) * ez) / (ex * ex + ez * ez)));
    const [dx, dz] = [p[0] + ex * t - x, p[1] + ez * t - z];
    const d = Math.hypot(dx, dz);
    if (d < WIDE && dx * nx + dz * nz > d * 0.55) return Math.floor(hash01(house, 715) * YARD.length);
  }
  return undefined;
}

/** The front as it is there. */
export function inYard<B extends Omit<Building, 'shop'>>(b: B, f: { a: XZ; b: XZ; house: number }): B {
  const n = b.office ? undefined : yardColour(f.a, f.b, f.house);
  if (n === undefined) return b;
  const [wallColor, frame] = YARD[n]!;
  return { ...b, wall: 'brickPaint', wallColor, boxes: true, win: { ...b.win, frame, arch: b.win.arch === undefined ? undefined : wallColor } };
}
