import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { grimeOf } from '../src/slice/grime';
import { Kit } from '../src/slice/kit';
import { liningWall } from '../src/slice/lining';

// GFX-MAP, step 518: the walls of a passage were as clean as the day they were built, their red bricks toy bricks.
describe('the walls of a passage have been there a while', () => {
  const P = GFX.lining;
  const mean = (y: number, H = 4.2, house = 3): number => Array.from({ length: 200 }, (_, i) => grimeOf(i * 0.13, y, H, P.dado, house)).reduce((s, v) => s + v, 0) / 200;
  it('sooty under the ceiling, dusty at the foot, and nowhere black or lighter than they were', () => {
    expect(mean(4)).toBeLessThan(mean(2.6) * 0.8);
    expect(mean(0.22)).toBeLessThan(mean(0.9) * 0.85);
    for (let x = 0; x < 30; x += 0.17) for (let y = 0.2; y < 4.2; y += 0.2) {
      expect(grimeOf(x, y, 4.2, P.dado, 5)).toBeGreaterThan(0.25);
      expect(grimeOf(x, y, 4.2, P.dado, 5)).toBeLessThanOrEqual(1);
    }
  });
  it('unevenly, with water run down here and there, and each house its own', () => {
    const at = (y: number, house: number): number[] => Array.from({ length: 100 }, (_, i) => grimeOf(i * 0.3, y, 4.2, P.dado, house));
    const l = at(2.8, 3);
    expect(Math.max(...l) - Math.min(...l)).toBeGreaterThan(0.2);
    expect(l).not.toEqual(at(2.8, 4));
  });
  it('evenly at both ends, so that two in line are one', () => {
    for (const y of [0.4, 2, 3.8]) for (const house of [3, 4, 5]) expect(grimeOf(8, y, 4.2, P.dado, house, 8)).toBeCloseTo(grimeOf(0, y, 4.2, P.dado, 9, 5), 6);
  });
  it('close to in full, from afar as one plain wall about as dark, and not dear', () => {
    const k = new Kit();
    k.lean = true;
    k.lite = GFX.fronts;
    liningWall(k, 10, 4.2, 3);
    const tris = (lite: boolean): number => k.pack(lite).reduce((s, p) => s + p.position.length / 9, 0);
    expect(tris(false)).toBeLessThan(2600);
    expect(tris(true)).toBeLessThan(tris(false) * 0.5);
    const tones = (lite: boolean): Set<string> => new Set(k.pack(lite).flatMap((p) => Array.from({ length: p.position.length / 3 }, (_, i) => p.color[i * 3]!.toFixed(2))));
    expect(tones(false).size).toBeGreaterThan(tones(true).size * 2);
  });
});
