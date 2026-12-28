import { describe, expect, it } from 'vitest';
import { CHASE_CAM } from '../src/config';
import { Jolt } from '../src/render/jolt';

// GFX-MAP, step 192: the bike could stop dead against a wall and the picture did not so much as tremble.
describe('a blow is felt in the picture', () => {
  const J = CHASE_CAM.jolt;
  const run = (j: Jolt, s: number, fps = 60): number => {
    let most = 0;
    for (let i = 0; i < s * fps; i++) {
      j.update(1 / fps);
      most = Math.max(most, Math.abs(j.pitch), Math.abs(j.roll));
    }
    return most;
  };
  it('at once, small, and over within half a second', () => {
    const j = new Jolt();
    expect(run(j, 1)).toBe(0);
    j.hit(1);
    const most = run(j, 0.15);
    expect(most).toBeGreaterThan(J.most * 0.4);
    expect(most).toBeLessThanOrEqual(J.most);
    run(j, 0.35);
    expect(run(j, 0.5)).toBeLessThan(J.most * 0.05);
    expect([j.pitch, j.roll, j.drop]).toEqual([0, 0, 0]);
  });
  it('more for a hard one, and never more however many at once', () => {
    const of = (n: number, k: number): number => { const j = new Jolt(); for (let i = 0; i < n; i++) j.hit(k); return run(j, 0.5); };
    expect(of(1, 0.3)).toBeLessThan(of(1, 1) * 0.5);
    expect(of(9, 1)).toBeLessThanOrEqual(J.most);
  });
});
