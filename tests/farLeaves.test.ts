import { LEAF_THROUGH } from '../src/render/leafLight';
import { LEAF_GONE } from '../src/render/look';
import { sum } from './sums';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { tileLayer } from '../src/map/tiles';
import { farTree } from '../src/render/Dressing';
import { applyLook } from '../src/render/look';
import { TileSoup } from '../src/render/tileSoup';

// GFX-MAP, step 72: a tree down the street was a heap of flat green facets, each one even colour.
describe('a far tree has leaves in it', () => {
  it('its crown, and nothing else of it, is marked as leaves', () => {
    const s = new TileSoup();
    farTree(s, new TileSoup(), 7);
    const g = s.geometry();
    const [tile, pos] = [g.getAttribute('aTile'), g.getAttribute('position')];
    let crown = 0;
    for (let i = 0; i < tile.count; i++) {
      if (tile.getX(i) !== tileLayer('gnd_grass')) continue;
      crown++;
      expect(pos.getY(i)).toBeGreaterThan(1.5);
      expect(tile.getZ(i)).toBe(0); // not ground
    }
    expect(crown).toBeGreaterThan(tile.count / 2);
  });
  it('light and dark by turns in the shader, about the same green on the whole, and even where a leaf is under a pixel', () => {
    const shader = { uniforms: {}, vertexShader: '#include <common>', fragmentShader: '#include <common>\n#include <color_fragment>' };
    applyLook(new THREE.MeshLambertMaterial(), { tiled: true }).onBeforeCompile(shader as never, null as never);
    expect(shader.fragmentShader).toContain('tileTexel.rgb = vec3(leafDapple(');
    expect(shader.fragmentShader).toContain('fwidth(p)');
    expect(GFX.tree.far.dapple.depth).toBeGreaterThan(0.2);
    expect(GFX.tree.far.dapple.depth).toBeLessThan(1);
  });
  // Step 233: a tree ridden up to with the sun behind it went from dull to bright as the near one came in.
  it('the sun comes through it as it does through the near one, and through nothing else drawn with it', () => {
    const made = (leafy: boolean): string => {
      const m = applyLook(new THREE.MeshLambertMaterial(), { tiled: true, leafy });
      const s = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
      m.onBeforeCompile(s as never, null as never);
      return s.fragmentShader;
    };
    expect(made(true)).toContain(LEAF_THROUGH);
    expect(made(true)).toContain(`if (lookLeaf > 0.5)`);
    expect(made(false)).not.toContain(LEAF_THROUGH);
    expect(applyLook(new THREE.MeshLambertMaterial(), { tiled: true, leafy: true }).customProgramCacheKey()).not.toBe(applyLook(new THREE.MeshLambertMaterial(), { tiled: true }).customProgramCacheKey());
  });
});

// Step 153: a far crown's clumps are five-sided, and against the sky they were green stones.
describe('the edge of a far crown', () => {
  const gone = sum(['rim', 'n', 'seen'], LEAF_GONE);
  it('is bitten into leaves: open in places right at the edge, whole in others', () => {
    expect(gone(0.02, 0.8, 1)).toBeGreaterThan(0);
    expect(gone(0.02, 0.2, 1)).toBeLessThanOrEqual(0);
  });
  it('and has no holes in the middle, wherever the leaves are', () => {
    for (let n = 0; n <= 1; n += 0.1) for (const rim of [0.96, 1]) expect(gone(rim, n, 1)).toBeLessThanOrEqual(0);
  });
  it('is whole where a leaf is finer than a pixel, so that it does not sparkle', () => {
    for (let n = 0; n <= 1; n += 0.1) expect(gone(0.02, n, 0)).toBeLessThanOrEqual(0);
  });
});
