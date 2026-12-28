import { describe, expect, it } from 'vitest';
import { paintTile } from '../scripts/lib/atlas';
import { GFX } from '../src/config';

const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const mean = (rgb: Float32Array): number[] => [0, 1, 2].map((k) => { let s = 0; for (let i = k; i < rgb.length; i += 3) s += linear(Math.min(1, rgb[i]! / 255)); return s / (rgb.length / 3); });

// GFX-MAP, step 252: a house was brown from far off and red close to, or two thirds as bright.
describe('a wall has one colour, near and far', () => {
  for (const [family, near] of Object.entries(GFX.farWall.near))
    it(`${family}`, () => {
      const far = mean(paintTile(`${family}_blank`).rgb);
      far.forEach((v, k) => expect(Math.abs((v * GFX.farWall.tint) / near[k]! - 1), `channel ${k}`).toBeLessThan(0.05));
    });
  it('a stone palace is stone between its windows, not dark glass', () => {
    const [wall, upper] = ['palace_blank', 'palace_a'].map((n) => mean(paintTile(n).rgb)[1]!);
    expect(upper! / wall!).toBeGreaterThan(0.6);
  });
});
