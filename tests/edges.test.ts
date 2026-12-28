import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { EDGES, smoothed } from '../src/gfx/edges';
import { COMPOSITE } from '../src/gfx/shaders';

// GFX-MAP, step 511: two samples to a pixel are taken together before the film curve, so an edge of dark on bright kept its
// steps, and crawled as one rode. The finished picture has its edges smoothed once more.
describe('the last pass over the edges', () => {
  const W = 40;
  const H = 24;
  /** White over black, the edge going up one row every `run` pixels. */
  const stair = (run: number) => (x: number, y: number): number => (y > 8 + Math.floor(x / run) ? 1 : 0);
  /** What it ought to be: how much of the pixel is over the true line. */
  const truth = (run: number, x: number, y: number): number => Math.min(1, Math.max(0, y - (8 + (x + 0.5) / run) + 0.5));

  it('brings the steps of a slanting edge nearer to the line it stands for', () => {
    for (const run of [4, 8]) {
      const at = stair(run);
      let [was, is] = [0, 0];
      for (let y = 4; y < H - 4; y++) for (let x = 8; x < W - 8; x++) {
        was += Math.abs(at(x, y) - truth(run, x, y));
        is += Math.abs(smoothed(at, x, y) - truth(run, x, y));
      }
      expect(is, `1 in ${run}`).toBeLessThan(was * 0.7);
    }
  });
  it('leaves alone what is plain, and a straight edge', () => {
    expect(smoothed(() => 0.4, 5, 5)).toBeCloseTo(0.4, 6);
    expect(smoothed((_, y) => (y > 8 ? 1 : 0), 10, 6)).toBe(0);
    expect(smoothed((x) => 0.5 + (x % 2) * GFX.edges.least * 0.5, 10, 6)).toBeCloseTo(0.5, 6);
  });
  it('works on the picture as it is shown, after the curve', () => {
    expect(COMPOSITE).toContain('sRGBTransferOETF');
    expect(EDGES).not.toContain('colorspace_fragment');
  });
});
