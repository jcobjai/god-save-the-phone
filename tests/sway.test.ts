import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { dissolvable, dissolveTime } from '../src/render/dissolve';
import { SWAY_SUMS, swayable } from '../src/render/sway';
import { sum } from './sums';
import { Kit } from '../src/slice/kit';
import { tree } from '../src/slice/tree';

const high = sum(['y'], SWAY_SUMS.high);
const downwind = sum(['h', 'x', 'y', 'z', 'w', 't'], SWAY_SUMS.downwind);
const swayAt = (x: number, y: number, z: number, w: number, t: number): number => downwind(high(y), x, y, z, w, t);

describe('leaves move in the wind (GFX-MAP, step 93)', () => {
  const top = GFX.tree.trunk + GFX.tree.crown;
  const span = (y: number, over = 60): number => {
    let [lo, hi] = [Infinity, -Infinity];
    for (let t = 0; t < over; t += 0.05) {
      const v = swayAt(1, y, 0.5, 0, t);
      [lo, hi] = [Math.min(lo, v), Math.max(hi, v)];
    }
    return hi - lo;
  };
  it('more at the top of the tree than at the foot of its crown, and never far', () => {
    expect(span(top)).toBeGreaterThan(span(GFX.tree.clear) * 1.8);
    expect(span(GFX.tree.clear)).toBeGreaterThan(0.01);
    expect(span(top)).toBeLessThan(0.3);
  });
  it('smoothly: no leaf jumps from one frame to the next', () => {
    for (let t = 0; t < 30; t += 1 / 60) expect(Math.abs(swayAt(1, top, 0.5, 3, t + 1 / 60) - swayAt(1, top, 0.5, 3, t))).toBeLessThan(0.012);
  });
  it('two trees, and two leaves of one, not in step', () => {
    const run = (x: number, at: number): string => Array.from({ length: 20 }, (_, i) => swayAt(x, 7, 0.5, at, i * 0.3).toFixed(3)).join();
    expect(run(1, 0)).not.toBe(run(1, 9));
    expect(run(1, 0)).not.toBe(run(1.5, 0));
  });
  it('is done by the graphics card on the clock the street already has, along with the patch it had', () => {
    const m = new THREE.MeshStandardMaterial();
    swayable(m);
    swayable(m);
    dissolvable(m);
    const s = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} } as unknown as THREE.WebGLProgramParametersWithUniforms;
    m.onBeforeCompile(s, {} as THREE.WebGLRenderer);
    expect(s.uniforms.uSwayTime).toBe(dissolveTime);
    expect(s.vertexShader.match(/uniform float uSwayTime/g)).toHaveLength(1);
    expect(s.vertexShader).toContain('aDissolve');
    expect(m.customProgramCacheKey()).toContain('sway');
  });
  it('only a tree\'s leaves: they have a material of their own, not that of the plants indoors', () => {
    const k = new Kit();
    tree(k);
    const names = k.pack(false).map((p) => p.name);
    expect(names).toContain('crown');
    expect(names).not.toContain('leaf');
  });
});
