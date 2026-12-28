import { describe, expect, it } from 'vitest';
import { momentScale } from '../src/core/moment';

describe('the snatch moment (FB-1211-12, D-028)', () => {
  it('does not slow the bike or the world: a snatch costs no speed (D-028)', () => {
    for (let t = 0; t < 1; t += 0.01) expect(momentScale(t)).toBe(1);
  });

  // The slow-down is still there to be tuned back in: what it does when `slow` is under 1.
  const M = { slow: 0.45, hold: 0.1, ease: 0.22 };
  it('given a slow-down, holds the world slow, eases it back, then leaves it alone', () => {
    expect(momentScale(0, M)).toBe(M.slow);
    expect(momentScale(M.hold * 0.5, M)).toBe(M.slow);
    const mid = momentScale(M.hold + M.ease / 2, M);
    expect(mid).toBeGreaterThan(M.slow);
    expect(mid).toBeLessThan(1);
    expect(momentScale(M.hold + M.ease, M)).toBe(1);
    expect(momentScale(99, M)).toBe(1);
  });
  it('and is short: under a third of a second of game time lost', () => {
    let lost = 0;
    for (let t = 0; t < 1; t += 0.001) lost += (1 - momentScale(t, M)) * 0.001;
    expect(lost).toBeLessThan(0.33);
  });
});
