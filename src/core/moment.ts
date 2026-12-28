import { SNATCH_MOMENT } from '../config';

/** How fast the world runs `t` seconds after a snatch (FB-1211-12): held slow, then eased back to full speed. `slow` 1: not at all (D-028). */
export function momentScale(t: number, M: { slow: number; hold: number; ease: number } = SNATCH_MOMENT): number {
  if (t < 0 || t >= M.hold + M.ease) return 1;
  if (t < M.hold) return M.slow;
  const k = (t - M.hold) / M.ease;
  return M.slow + (1 - M.slow) * k * k * (3 - 2 * k);
}
