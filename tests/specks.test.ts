import { describe, expect, it } from 'vitest';
import { cleared } from '../src/gfx/specks';
import { COMPOSITE } from '../src/gfx/shaders';

// GFX-MAP, step 515: contact shade is worked out for one pixel in nine: where one of those fell into a joint of a wall 3 cm wide it left a black bead, and the joint was a string of them.
describe('contact shade has no beads', () => {
  const at = (dark: (x: number, y: number) => boolean) => (x: number, y: number): number => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const v = (a: number, b: number): number => (dark(a, b) ? 0.2 : 1);
    const [f, g] = [x - i, y - j];
    return (v(i, j) * (1 - f) + v(i + 1, j) * f) * (1 - g) + (v(i, j + 1) * (1 - f) + v(i + 1, j + 1) * f) * g;
  };
  it('one by itself goes, and so do those in a row with gaps', () => {
    expect(cleared(at((x, y) => x === 0 && y === 0), 0, 0)).toBeGreaterThan(0.95);
    expect(cleared(at((x, y) => y === 0 && x % 5 === 0), 0, 0)).toBeGreaterThan(0.95);
  });
  it('a line stays, whichever way it runs, and so does a corner of a room or a dark place', () => {
    expect(cleared(at((_, y) => y === 0), 0, 0)).toBeCloseTo(0.2, 2);
    expect(cleared(at((x, y) => x === y || x === y + 1), 0, 0)).toBeLessThan(0.35);
    expect(cleared(at((x, y) => x >= 0 || y >= 0), 0, 0)).toBeCloseTo(0.2, 2);
    expect(cleared(at((x) => x >= 0), 0, 0)).toBeCloseTo(0.2, 2);
  });
  it('nothing is made darker, and the picture is put together with it', () => {
    expect(cleared(at((x) => x === 2), 0, 0)).toBe(1);
    expect(COMPOSITE).toContain('shadeAt(vUv)');
  });
});
