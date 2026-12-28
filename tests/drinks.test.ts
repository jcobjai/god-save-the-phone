import { expect, it } from 'vitest';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cup, pint } from '../src/slice/drinks';

// GFX-MAP, step 676: what people drink from was a cone with a ring on it, and two amber drums.
it('is as big as it was in the hand, one draw each, and no dearer than a drink should be', () => {
  for (const [make, high, wide] of [[cup, 0.085, 0.0395], [pint, 0.152, 0.0435]] as const) {
    const g = mergeGeometries(make())!;
    expect(g).not.toBeNull();
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.max.y - b.min.y).toBeCloseTo(high, 2);
    expect(b.max.x).toBeLessThanOrEqual(wide + 1e-3);
    expect(g.getAttribute('position').count / 3).toBeLessThan(460);
  }
});
it('beer is brighter near the top than at the foot, with a pale head on it', () => {
  const g = pint()[0]!;
  const [p, c] = [g.getAttribute('position'), g.getAttribute('color')];
  const red = (y0: number, y1: number, ch: 'getX' | 'getZ'): number => {
    const l = Array.from({ length: p.count }, (_, i) => i).filter((i) => p.getY(i) >= y0 && p.getY(i) <= y1);
    return l.reduce((n, i) => n + c[ch](i), 0) / l.length;
  };
  expect(red(0.02, 0.0366, 'getX')).toBeGreaterThan(1.5 * red(-0.0636, -0.03, 'getX'));
  expect(red(0.05, 0.0557, 'getZ')).toBeGreaterThan(4 * red(0.02, 0.0366, 'getZ'));
});
