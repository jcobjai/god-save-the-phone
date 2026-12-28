import { describe, expect, it } from 'vitest';
import { LANDMARKS } from '../src/config';
import { skyline } from '../src/render/skyline';

// GFX-MAP, step 243: the town beyond the haze was one small picture eighteen times round, with a hard line under it.
const S = skyline();
const TAU = Math.PI * 2;
/** The highest thing at each degree. */
const tops = (): number[] => {
  const out = new Array<number>(360).fill(0);
  const p = S.position;
  for (let i = 0; i < p.length; i += 9) {
    const a = [0, 3, 6].map((k) => (Math.atan2(p[i + k]!, -p[i + k + 2]!) + TAU) % TAU);
    if (Math.max(...a) - Math.min(...a) > Math.PI) continue;
    const y = Math.max(p[i + 1]!, p[i + 4]!, p[i + 7]!);
    for (let d = Math.ceil((Math.min(...a) / TAU) * 360); d <= (Math.max(...a) / TAU) * 360; d++) out[d % 360] = Math.max(out[d % 360]!, y);
  }
  return out;
};

describe('the town beyond the haze', () => {
  it('goes all the way round without a gap, low, with a few things standing out of it', () => {
    const t = tops();
    expect(Math.min(...t.slice(1))).toBeGreaterThan(12);
    const sorted = [...t].sort((a, b) => a - b);
    expect(sorted[180]!).toBeLessThan(90);
    expect(sorted.at(-1)!).toBeGreaterThan(105);
    expect(sorted.at(-1)!).toBeLessThan(LANDMARKS.ringHeight * 1.25);
  });
  it('never repeats: no stretch of twenty degrees is like another', () => {
    const t = tops();
    let least = Infinity;
    for (let a = 0; a < 340; a += 5) for (let b = a + 20; b < 340; b += 1) {
      let sum = 0;
      for (let k = 0; k < 20; k++) sum += Math.abs(t[a + k]! - t[b + k]!);
      least = Math.min(least, sum / 20);
    }
    expect(least).toBeGreaterThan(2);
  });
  it('comes out of the haze: as pale as it at the ground, darker above, the near rows darkest', () => {
    for (let i = 0; i < S.shade.length; i++) {
      const y = S.position[i * 3 + 1]!;
      if (y <= 0) expect(S.shade[i]).toBeCloseTo(1);
      else expect(S.shade[i]!).toBeGreaterThanOrEqual(LANDMARKS.skyline.rows.at(-1)!.shade - 0.05);
    }
    expect(Math.min(...S.shade)).toBeLessThan(0.86);
  });
  it('has windows, inside what it has, for the night', () => {
    expect(S.lights.length / 18).toBeGreaterThan(200);
    const p = S.position;
    // Each on some wall of it: across by its bearing, up by its height.
    const walls: number[][] = [];
    for (let i = 0; i < p.length; i += 9) {
      const a = [0, 3, 6].map((k) => (Math.atan2(p[i + k]!, -p[i + k + 2]!) + TAU) % TAU);
      if (Math.max(...a) - Math.min(...a) > Math.PI) for (const k of [0, 1, 2]) if (a[k]! > Math.PI) a[k]! -= TAU;
      walls.push([Math.min(...a), Math.max(...a), Math.max(p[i + 1]!, p[i + 4]!, p[i + 7]!)]);
    }
    for (let i = 0; i < S.lights.length; i += 18) {
      const a = (Math.atan2(S.lights[i]!, -S.lights[i + 2]!) + TAU) % TAU;
      expect(walls.some((w) => a >= w[0]! - 1e-6 && a <= w[1]! + 1e-6 && w[2]! > S.lights[i + 7]!)).toBe(true);
    }
  });
  it('is the same each time and costs little', () => {
    expect(skyline().position).toEqual(S.position);
    expect((S.position.length + S.lights.length) / 9).toBeLessThan(12000);
  });
});
