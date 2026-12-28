import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { lampLit } from '../src/render/lampMap';
import { applyLook, lookUniforms, wetStone, wornPaint } from '../src/render/look';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { wetStreet } from '../src/slice/slice';
import { street } from '../src/slice/street';

const compiled = (m: THREE.Material, lib: 'standard' | 'lambert'): { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string } => {
  const shader = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib[lib].vertexShader, fragmentShader: THREE.ShaderLib[lib].fragmentShader };
  m.onBeforeCompile(shader as never, null as never);
  return shader;
};

// GFX-MAP, step 80: the hand-built stretch of Old Compton Street was dry, with a hard edge to the wet streets round it.
describe('the hand-built street is as wet as the streets round it', () => {
  it('its road and its slabs show the same mirror, by the same sum', () => {
    const town = compiled(lampLit(applyLook(new THREE.MeshLambertMaterial(), { tiled: true }), 'wall'), 'lambert').fragmentShader;
    const sum = town.slice(town.indexOf('// GFX-CIRCUS: after rain.'), town.indexOf('// The wet ground ends here.'));
    expect(sum.length).toBeGreaterThan(800);
    for (const road of [true, false]) {
      const s = compiled(wetStone(new THREE.MeshStandardMaterial(), road), 'standard');
      expect(s.fragmentShader).toContain(sum);
      expect(s.uniforms.uMirror).toBe(lookUniforms.uMirror);
      expect(s.uniforms.uMirrorOn).toBe(lookUniforms.uMirrorOn);
      expect(s.fragmentShader).toContain(`lookTar = ${road ? '1.0' : '0.0'}`);
      expect(s.vertexShader).toContain('vGround = (modelMatrix');
      // After all the light is in, before it is written out.
      expect(s.fragmentShader.indexOf(sum)).toBeGreaterThan(s.fragmentShader.indexOf('vec3 outgoingLight ='));
      expect(s.fragmentShader.indexOf(sum)).toBeLessThan(s.fragmentShader.indexOf('#include <opaque_fragment>'));
    }
  });
  // Step 160: a line went straight across the road where the hand-built stretch met the rest.
  it('and its tar is the city\'s: the same stones, the same wheel tracks, and no light the city\'s does not have', () => {
    const town = compiled(applyLook(new THREE.MeshLambertMaterial(), { tiled: true }), 'lambert').fragmentShader;
    const [from, to] = ['// The tar as the wheels leave it.', '// That is the tar.'];
    const sum = town.slice(town.indexOf(from), town.indexOf(to));
    expect(sum).toContain('wheelTracks');
    const road = compiled(wetStone(new THREE.MeshStandardMaterial(), true, true), 'standard');
    expect(road.fragmentShader).toContain(sum);
    for (const u of ['uTar', 'uTracks', 'uTracksAt']) expect(road.uniforms[u], u).toBe((lookUniforms as Record<string, unknown>)[u]);
    // Neither the shine of a rough stone nor the lie of its grains: the city's ground has neither.
    expect(road.fragmentShader).toContain('outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;');
    expect(road.fragmentShader).not.toContain('#include <normal_fragment_maps>');
  });
  // Step 246: its slabs were one picture laid over and over, its yellow lines as new as the day they were painted.
  it('its slabs are each their own stone, by the city\'s sum, where the picture has them', () => {
    const s = compiled(wetStone(new THREE.MeshStandardMaterial(), false, false, true), 'standard').fragmentShader;
    expect(s).toContain('vec3 slabWear(');
    expect(s).toMatch(/#include <map_fragment>[\s\S]*vMapUv \* 3\.60;[\s\S]*slabWear\(on/);
    expect(compiled(wetStone(new THREE.MeshStandardMaterial(), false), 'standard').fragmentShader).not.toContain('slabWear');
  });
  it('its lines are worn by the same chips and wheels as the city\'s, down to the tar under them', () => {
    const town = compiled(applyLook(new THREE.MeshLambertMaterial(), { tiled: true, paint: true }), 'lambert').fragmentShader;
    const sum = town.slice(town.indexOf('// How much of the paint is gone.'), town.indexOf('// That much is gone.'));
    expect(sum.length).toBeGreaterThan(400);
    const line = compiled(wornPaint(new THREE.MeshStandardMaterial({ transparent: true })), 'standard');
    expect(line.fragmentShader).toContain(sum);
    expect(line.fragmentShader).toContain('diffuseColor.a *= 1.0 - gone');
    for (const u of ['uGfx', 'uTracks', 'uTracksAt']) expect(line.uniforms[u], u).toBe((lookUniforms as Record<string, unknown>)[u]);
  });
  // Step 251.
  it('its lines are under the same water as the road they are on', () => {
    const road = compiled(wetStone(new THREE.MeshStandardMaterial(), true), 'standard').fragmentShader;
    const sum = road.slice(road.indexOf('// GFX-CIRCUS: after rain.'), road.indexOf('// The wet ground ends here.'));
    const line = compiled(wornPaint(new THREE.MeshStandardMaterial({ transparent: true })), 'standard');
    expect(line.fragmentShader).toContain(sum);
    expect(line.fragmentShader).toContain('lookTar = 1.0');
    for (const u of ['uMirror', 'uMirrorMatrix', 'uMirrorOn']) expect(line.uniforms[u], u).toBe((lookUniforms as Record<string, unknown>)[u]);
    // Said once: declared twice, it does not compile.
    expect(line.fragmentShader.split('varying vec2 vGround;')).toHaveLength(2);
  });
  it('where the city\'s paint is gone there is the tar beside it, wheel tracks and all', () => {
    const town = compiled(applyLook(new THREE.MeshLambertMaterial(), { tiled: true, paint: true }), 'lambert').fragmentShader;
    const after = town.slice(town.indexOf('// That much is gone.'));
    expect(after).toContain('// The tar as the wheels leave it.');
  });
  it('and the two are not taken for one another, nor for a dry stone', () => {
    const keys = [wetStone(new THREE.MeshStandardMaterial(), true), wetStone(new THREE.MeshStandardMaterial(), false), new THREE.MeshStandardMaterial()].map((m) => m.customProgramCacheKey());
    expect(new Set([...keys, wetStone(new THREE.MeshStandardMaterial(), true, true).customProgramCacheKey()]).size).toBe(4);
  });
  it('the street\'s own two are so', () => {
    const m = new Map<string, THREE.Material>(['tarmac', 'paving', 'granite'].map((n) => [n, new THREE.MeshStandardMaterial()]));
    wetStreet(m);
    for (const n of ['tarmac', 'paving']) expect(m.get(n)!.customProgramCacheKey().split('|')[0], n).toBe(n === 'tarmac' ? 'wet-true-true-false' : 'wet-false-false-true');
    expect(m.get('granite')!.customProgramCacheKey()).not.toContain('wet');
  });
  // Step 238: its gutter and kerb stayed dry between a wet road and wet slabs, being cut from the same stone as doorsteps.
  it('and its gutter and kerb, on top and not down the side of a stone; doorsteps stay dry', () => {
    const m = new Map<string, THREE.Material>(['tarmac', 'paving', 'granite'].map((n) => [n, new THREE.MeshStandardMaterial()]));
    wetStreet(m);
    const s = compiled(m.get('gutter')!, 'standard');
    expect(s.fragmentShader).toContain('float lookUp = smoothstep(');
    expect(s.fragmentShader).toContain('mix(outgoingLight, ground, uMirrorOn * lookUp)');
    const k = new Kit();
    street(k, 0, 12, -7.6, 6.6, new Rng(5));
    const used: string[] = [];
    k.build({ get: (n: string) => (used.push(n), new THREE.MeshBasicMaterial()), has: () => true } as unknown as Map<string, THREE.Material>);
    expect(used).toContain('gutter');
    expect(used).not.toContain('granite');
  });
});
