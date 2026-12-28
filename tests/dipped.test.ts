import { DAYNIGHT } from '../src/config';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DIPPED, dip } from '../src/render/lampCull';
import { lampLit } from '../src/render/lampMap';
import '../src/render/look';
import { sum } from './sums';

// GFX-MAP, step 190: whoever stood in the rider's lamp was as bright at the face as at the feet, and burned out under a white street lamp.
describe("the rider's lamp is dipped", () => {
  const at = sum(['y', 'up', 'away'], DIPPED);
  // Step 256: a menu board or a door 3 m off was burnt white: a lamp is brighter the nearer, and what stands up meets it full.
  it('what stands up is no brighter for being right in front of the lamp; the road is', () => {
    const lit = (up: number, away: number): number => at(0.4, up, away) / away;
    for (const d of [1.5, 3, 5]) {
      expect(lit(0, d)).toBeLessThan(lit(0, DAYNIGHT.headlight.close) * 1.02);
      expect(at(0.14, 1, d)).toBe(1);
    }
    expect(at(0.4, 0, 20)).toBeCloseTo(at(0.4, 0, DAYNIGHT.headlight.close), 6);
  });
  // Step 494: a window's sill or a table lies face up as the road does, a metre nearer the lamp: it was white hot.
  it('what lies face up over the road takes no more than what stands there', () => {
    for (const y of [0.65, 0.8, 1]) for (const d of [1, 2, 5]) expect(at(y, 1, d)).toBeCloseTo(at(y, 0, d), 6);
    for (const y of [0, 0.14, 0.2]) expect(at(y, 1, 1)).toBe(1);
  });
  it('full on the legs, less on the chest, little on a face and on a wall above', () => {
    expect(at(1.2, 0, 12)).toBeLessThan(at(0.3, 0, 12) * 0.8);
    expect(at(1.65, 0, 12)).toBeLessThan(at(0.3, 0, 12) * 0.45);
    expect(at(6, 0, 12)).toBeGreaterThan(0.08);
    for (let y = 0; y < 3; y += 0.1) expect(at(y + 0.1, 0, 12)).toBeLessThanOrEqual(at(y, 0, 12));
  });
  it('all of it on the road, which it grazes; less on what stands up', () => {
    expect(at(0, 1, 12)).toBe(1);
    expect(at(0.14, 1, 12)).toBe(1);
    expect(at(0.3, 0, 12)).toBeLessThan(0.55);
  });
  it('and a shoe under a street lamp is not lit by both, one times the other', () => {
    const lit = lampLit(new THREE.MeshStandardMaterial());
    const shader = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    lit.onBeforeCompile(shader as never, null as never);
    expect(shader.fragmentShader.match(/get(?:Spot|Point)LightInfo\([^)]*directLight \);\s*directLight\.color \*= vRest/g)?.length).toBe(2);
    expect(shader.vertexShader).toMatch(/vRest = 1\.0 \/ \(1\.0 \+ pools/);
    expect(shader.uniforms.uPools).toBeDefined();
  });
  it('is in the lights everything is lit by, once, and on nothing but that lamp', () => {
    const chunk = THREE.ShaderChunk.lights_fragment_begin;
    expect(chunk.match(/float y = cameraPosition\.y/g)).toHaveLength(1);
    expect(chunk).toMatch(/getSpotLightInfo\([^)]*directLight \);\s*\{ float y = cameraPosition/);
    expect(dip(chunk)).toBe(chunk);
  });
});
