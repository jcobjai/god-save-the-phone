import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { lampShare } from '../src/slice/lit';

describe('the hand-built street lamps are lit only where they can be seen (GFX-MAP)', () => {
  const R = GFX.sliceLamps;

  it('are out by day, wherever one stands', () => {
    expect(lampShare(0, 0, R)).toBe(0);
    expect(lampShare(0, R.full, R)).toBe(0);
  });

  it('are fully lit at night on and near the street', () => {
    expect(lampShare(1, 0, R)).toBe(1);
    expect(lampShare(0.4, R.full, R)).toBe(1);
  });

  it('are out beyond their reach, and come up without a step between', () => {
    expect(lampShare(1, R.off, R)).toBe(0);
    expect(lampShare(1, R.off + 500, R)).toBe(0);
    let last = 1;
    for (let d = R.full; d <= R.off; d += 1) {
      const s = lampShare(1, d, R);
      expect(s).toBeLessThanOrEqual(last);
      expect(last - s).toBeLessThan(0.1);
      last = s;
    }
    expect(last).toBeLessThan(0.05);
  });

  it('reach further than the street can be seen lit from', () => {
    // The street is about 70 m long and its pools of light are seen down its length.
    expect(R.full).toBeGreaterThanOrEqual(100);
    expect(R.off).toBeGreaterThan(R.full + 20);
  });
});
