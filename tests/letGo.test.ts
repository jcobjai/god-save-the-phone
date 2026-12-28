import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GFX } from '../src/config';
import { letGo, render } from '../src/slice/textures';

// GFX-MAP, step 203: a wall's three pictures stayed in the page's memory for good, in case the graphics card lost its own.
class Canvas {
  width = 0;
  height = 0;
  px: Uint8ClampedArray | null = null;
  getContext(): unknown {
    return { putImageData: (d: { data: Uint8ClampedArray }) => void (this.px = d.data.slice()) };
  }
}
describe('the pictures of a wall', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { createElement: () => new Canvas() });
    vi.stubGlobal('ImageData', class { constructor(readonly data: Uint8ClampedArray) {} });
  });
  afterEach(() => vi.unstubAllGlobals());
  it('are let go of, and painted again just as they were', () => {
    const s = render([232, 226, 220], 41, 0.85);
    const all = [s.map, s.normalMap, s.roughnessMap].map((t) => t.image as unknown as Canvas);
    const was = all.map((c) => [c.width, c.height, c.px!] as const);
    const again = letGo(s)!;
    for (const c of all) expect([c.width, c.height]).toEqual([0, 0]);
    again();
    all.forEach((c, i) => {
      expect([c.width, c.height]).toEqual([was[i]![0], was[i]![1]]);
      expect(Buffer.compare(Buffer.from(c.px!), Buffer.from(was[i]![2]))).toBe(0);
    });
  });
  it('but only of a surface a painter made', () => {
    const t = new THREE.Texture();
    expect(letGo({ map: t, normalMap: t, roughnessMap: t })).toBeNull();
  });
  it('and never of one that something is drawn with by itself', () => {
    for (const n of ['paint', 'timber', 'bark', 'granite', 'marble', 'iron', 'lead', 'brass', 'chrome', 'paving', 'tarmac']) expect(GFX.merge.walls).not.toContain(n);
  });
});
