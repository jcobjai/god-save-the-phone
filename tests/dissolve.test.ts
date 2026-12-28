import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { dissolvable, setDissolve } from '../src/render/dissolve';
import { applyLook } from '../src/render/look';

/** FB-1210-1: models give way to each other a pixel at a time, never in one frame. */
describe('dissolve', () => {
  const compile = (m: THREE.Material, lib: { vertexShader: string; fragmentShader: string }): THREE.WebGLProgramParametersWithUniforms => {
    const shader = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: {} } as unknown as THREE.WebGLProgramParametersWithUniforms;
    m.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    return shader;
  };

  // Step 579: the baked railings, which have a band of their own, were not drawn at all while a street went over into its near form.
  it('may be put on a material that has a band already: the graphics card is told of the pattern once', () => {
    const m = applyLook(new THREE.MeshLambertMaterial(), { tiled: true, cutout: true, band: { in: { value: new THREE.Vector2(1, 2) } } });
    dissolvable(m);
    const f = compile(m, THREE.ShaderLib.lambert).fragmentShader;
    let [told, count] = [false, 0];
    let skip = false;
    for (const line of f.split('\n')) {
      if (line.startsWith('#ifndef DISSOLVE_HASH')) skip = told;
      else if (skip && line.startsWith('#endif')) skip = false;
      else if (!skip && line.startsWith('#define DISSOLVE_HASH')) told = true;
      else if (!skip && line.includes('float dissolveHash()')) count++;
    }
    expect(count).toBe(1);
  });

  it('patches a material once, keeps its own patch, and draws a mesh without the attribute whole', () => {
    const m = applyLook(new THREE.MeshLambertMaterial(), { tiled: true });
    const key = m.customProgramCacheKey();
    dissolvable(m);
    dissolvable(m);
    const s = compile(m, THREE.ShaderLib.lambert);
    expect(s.vertexShader.match(/attribute vec4 aDissolve/g)?.length).toBe(1);
    expect(s.fragmentShader).toContain('uTiles');
    expect(s.fragmentShader.match(/dissolveHash\(\);/g)?.length).toBe(1);
    expect(s.uniforms.uDissolveTime).toBeDefined();
    expect(m.customProgramCacheKey()).toBe(`${key}|dissolve`);
    expect((m as unknown as { defaultAttributeValues: Record<string, number[]> }).defaultAttributeValues.aDissolve).toEqual([0, 0, 0, 0]);
  });

  it('keeps patched materials with different shaders apart', () => {
    const a = new THREE.MeshStandardMaterial();
    const b = applyLook(new THREE.MeshLambertMaterial(), { tiled: true });
    dissolvable(a);
    dissolvable(b);
    expect(a.customProgramCacheKey()).not.toBe(b.customProgramCacheKey());
    expect(compile(a, THREE.ShaderLib.physical).fragmentShader).toContain('vDissolveDist');
  });

  it('sets one value on every vertex', () => {
    const g = new THREE.BoxGeometry();
    setDissolve(g, 3, -1);
    const a = g.getAttribute('aDissolve');
    expect(a.count).toBe(g.getAttribute('position').count);
    for (let i = 0; i < a.count; i++) expect([a.getX(i), a.getY(i), a.getZ(i), a.getW(i)]).toEqual([3, -1, 0, 0]);
  });

  it('gives the vehicles complementary bands: a pixel is kept by exactly one model', () => {
    const near = applyLook(new THREE.MeshLambertMaterial(), { band: { in: { value: new THREE.Vector2(33, 41) }, out: [43, 51] } });
    const far = applyLook(new THREE.MeshLambertMaterial(), { band: { in: { value: new THREE.Vector2(43, 51) } } });
    expect(near.customProgramCacheKey()).not.toBe(far.customProgramCacheKey());
    const f = compile(near, THREE.ShaderLib.lambert).fragmentShader;
    expect(f).toContain('bh >= smoothstep(uBandIn.x, uBandIn.y, vBandDist) || bh < smoothstep(43.0, 51.0, vBandDist)');
    expect(compile(far, THREE.ShaderLib.lambert).fragmentShader).toContain('bh >= smoothstep(uBandIn.x, uBandIn.y, vBandDist)');
  });
});
