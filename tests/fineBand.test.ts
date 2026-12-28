import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { fineBand, hideRadius } from '../src/slice/fineList';

describe('street furniture changes from the far model to the near one by dissolving, not in one frame', () => {
  const P = GFX.props;
  const b = fineBand(P);

  it('dissolves over a band of some metres', () => {
    expect(b.to - b.from).toBeGreaterThanOrEqual(5);
  });

  it('has wholly given way before the near model is taken away', () => {
    // A near model is there while its foot is within `reach` of where the camera last was checked (`step` ago),
    // and its furthest pixel is `size` beyond its foot.
    expect(b.to + P.size + P.step).toBeLessThanOrEqual(P.reach);
  });

  it('drops the far model whole only where none of it could still show', () => {
    expect(b.hide + P.size + P.step).toBeLessThanOrEqual(b.from);
    expect(b.hide).toBeGreaterThan(0);
  });

  it('drops fewer far models whole the higher the camera is, and none from above the band', () => {
    // The near model dissolves by distance from the lens, height included: from high up it is gone, so the far one must stay.
    expect(hideRadius(b.hide, 0)).toBe(b.hide);
    expect(hideRadius(b.hide, 20)).toBeCloseTo(Math.sqrt(b.hide * b.hide - 400), 6);
    expect(hideRadius(b.hide, 20)).toBeLessThan(b.hide);
    expect(hideRadius(b.hide, 60)).toBe(0);
  });

  it('refuses a band that would pop', () => {
    expect(() => fineBand({ ...P, fade: [50, 54] })).toThrow();
  });
});
