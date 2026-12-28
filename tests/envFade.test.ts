import { describe, expect, it } from 'vitest';
import { FadePlan } from '../src/slice/envFade';

describe('the street in the glass gives way to the next picture of it (step 637; it changed all at once every 40 m)', () => {
  it('goes there evenly, a size of the picture a frame, and ends exactly on the new one', () => {
    const p = new FadePlan(5, 12);
    expect(p.step()).toBeNull();
    p.start();
    const shown = [0, 0, 0, 0, 0];
    let frames = 0;
    let most = 0;
    for (let s = p.step(); s; s = p.step()) {
      const next = shown[s.level]! * (1 - s.share) + s.share;
      most = Math.max(most, next - shown[s.level]!);
      shown[s.level] = next;
      frames++;
      expect(Math.max(...shown) - Math.min(...shown)).toBeLessThan(1 / 12 + 1e-6);
    }
    expect(frames).toBe(60);
    expect(most).toBeCloseTo(1 / 12);
    for (const v of shown) expect(v).toBe(1);
  });
  it('starts again from what is shown when a newer one comes before it is there', () => {
    const p = new FadePlan(2, 4);
    p.start();
    p.step();
    p.start();
    let n = 0;
    while (p.step()) n++;
    expect(n).toBe(8);
  });
});
