import * as THREE from 'three';
import { expect, it } from 'vitest';
import { WINDOWS } from '../src/config';
import { held, shine, shineAt } from '../src/slice/shine';

it('throws back more of the street by day than by night, and never less than it gets (GFX-MAP, step 416)', () => {
  expect(shineAt(0)).toBeCloseTo(WINDOWS.shine.day);
  expect(shineAt(1)).toBeCloseTo(WINDOWS.shine.night);
  expect(shineAt(0.5)).toBeLessThan(shineAt(0.2));
  expect(WINDOWS.shine.night).toBeGreaterThanOrEqual(1);
});

it('is put in where the real shader has the place for it, and marks the material as its own (step 416)', () => {
  const m = new THREE.MeshPhysicalMaterial({ transparent: true });
  const was = m.customProgramCacheKey();
  shine(m);
  const s = { uniforms: {}, vertexShader: '', fragmentShader: THREE.ShaderLib.physical.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
  m.onBeforeCompile(s, null as never);
  expect(s.fragmentShader).toContain('diffuseColor.a = keeps;');
  expect(s.fragmentShader.indexOf('totalSpecular =')).toBeLessThan(s.fragmentShader.indexOf('indirectSpecular * uShining'));
  expect(m.customProgramCacheKey()).not.toBe(was);
});

// Step 585: Brewer Street 84,188 by day: seen aslant, a window threw back the bright end of the street and nothing of the shop was left.
it('what is bright in the glass is held to a bound, what is dim is as it was, and the brighter is still the brighter', () => {
  const { from, room } = WINDOWS.shine.glare;
  expect(held(from * 0.9)).toBeCloseTo(from * 0.9);
  expect(held(5)).toBeLessThan(from + room);
  expect(held(2)).toBeGreaterThan(held(1));
  const m = new THREE.MeshPhysicalMaterial({ transparent: true });
  shine(m);
  const s = { uniforms: {}, vertexShader: '', fragmentShader: THREE.ShaderLib.physical.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
  m.onBeforeCompile(s, null as never);
  expect(s.fragmentShader).toMatch(/seen \*= .*over/);
});
