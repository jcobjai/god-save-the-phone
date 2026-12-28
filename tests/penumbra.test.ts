import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import '../src/render/look';
import { finer, shadeOf } from '../src/render/penumbra';

// GFX-MAP, step 517: the soft edge of the sun's shadow was five looks at the map, turned by lot from pixel to pixel: a weave, on every wall the sun fell across.
describe('the edge of a shadow is smooth', () => {
  const chunk = (THREE.ShaderChunk as Record<string, string>).shadowmap_pars_fragment!;
  it('is in what every material is made with, once', () => {
    expect(chunk.split('// Step 517').length).toBe(2);
    expect(finer(chunk)).toBe(chunk);
  });
  it('looks again only where the first five do not agree', () => {
    expect(chunk).toMatch(/if \( shadow > 0\.01 && shadow < 0\.99 \)/);
    expect(GFX.shadow.looks).toBeGreaterThanOrEqual(10);
  });
  it('and then one pixel is as its neighbour is, whatever its lot', () => {
    // A straight edge, `off` from its middle, of a disc of radius 1; what 40 lots make of it.
    const spread = (looks: number, off: number): number => {
      const all = Array.from({ length: 40 }, (_, i) => shadeOf(looks, i / 40, (x) => Math.min(1, Math.max(0, (x - off) / 0.33 + 0.5))));
      return Math.max(...all) - Math.min(...all);
    };
    for (const off of [-0.5, -0.2, 0, 0.3]) {
      expect(spread(GFX.shadow.looks, off)).toBeLessThan(0.1);
      expect(spread(5, off)).toBeGreaterThan(spread(GFX.shadow.looks, off) * 1.8);
    }
  });
});
