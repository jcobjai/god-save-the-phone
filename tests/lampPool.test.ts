import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DRESSING } from '../src/config';
import { lampUniforms, poolTint } from '../src/render/lampMap';
import { lampDisc, lampFalloff, lampPools, softDisc } from '../src/render/softDisc';

describe('a street lamp\'s pool of light on the ground (GFX-MAP, step 46)', () => {
  it('is brightest under the lamp and falls away quickly: a pool, not a plate', () => {
    expect(lampFalloff(0)).toBeCloseTo(1, 6);
    expect(lampFalloff(1)).toBeCloseTo(0, 6);
    expect(lampFalloff(1.3)).toBe(0);
    for (let d = 0.05; d <= 1; d += 0.05) expect(lampFalloff(d)).toBeLessThan(lampFalloff(d - 0.05));
    // The old disc was half as bright half way out: that much light so far from the lamp read as mist on a wet road.
    expect(lampFalloff(0.5)).toBeLessThan(0.3);
    expect(lampFalloff(0.75)).toBeLessThan(0.08);
    expect(lampFalloff(0.2)).toBeGreaterThan(0.6);
  });

  // Step 187: straight under a white lamp a pale kerb and whoever stood on it burned out; the street between was right.
  it('is held down at its middle and as it was further out', () => {
    const was = (d: number): number => ((1 - d * d) ** 2 / (1 + 6 * d * d)) * 12;
    const now = (d: number): number => lampFalloff(d) * DRESSING.lampPool.white.gain;
    expect(now(0)).toBeLessThan(9);
    for (const d of [0.4, 0.5, 0.6, 0.75]) expect(now(d) / was(d), String(d)).toBeGreaterThan(0.85);
    for (const d of [0.4, 0.5, 0.6, 0.75]) expect(now(d) / was(d), String(d)).toBeLessThan(1.15);
  });
  it('has a picture of its own, and leaves the shared soft disc as it was', () => {
    const lamp = lampDisc();
    const soft = softDisc();
    expect(lamp).not.toBe(soft);
    expect(lampDisc()).toBe(lamp);
    const n = lamp.image.width;
    const at = (t: THREE.DataTexture, f: number): number => (t.image.data as Uint8Array)[(Math.floor(t.image.width / 2) * t.image.width + Math.floor(t.image.width / 2 + f * (t.image.width / 2 - 1))) * 4]!;
    expect(n).toBeGreaterThanOrEqual(64);
    expect(at(lamp, 0.5)).toBeLessThan(at(soft, 0.5) * 0.6);
    expect(at(soft, 0.5)).toBeGreaterThan(110);
  });
});

// Step 184: the patch multiplies what the night sky has lit, so a white lamp made a blue street.
describe('the colour of a white lamp on the ground', () => {
  const night = [0.179, 0.231, 0.406] as const;
  const tint = poolTint(...night);
  it('is nearly white, whatever the sky is', () => {
    const lit = night.map((v, i) => v * tint[i]!);
    expect(Math.max(...lit) / Math.min(...lit)).toBeLessThan(1.45);
    // Cooler than warm, still.
    expect(lit[2]!).toBeGreaterThan(lit[0]!);
  });
  it('and as bright as it was', () => {
    const lum = (c: readonly number[]): number => c[0]! * 0.2126 + c[1]! * 0.7152 + c[2]! * 0.0722;
    expect(lum(night.map((v, i) => v * tint[i]!)) / lum(night)).toBeCloseTo(1, 1);
  });
  it('does nothing under a grey sky, or none', () => {
    for (const v of poolTint(0.4, 0.4, 0.4)) expect(v).toBeCloseTo(1);
    for (const v of poolTint(0, 0, 0)) expect(v).toBe(1);
  });
  it('is for white lamps: an amber one stays amber', () => {
    expect(lampPools().customProgramCacheKey()).toContain('pools');
    const s = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
    lampPools().onBeforeCompile(s as never, null as never);
    expect(s.uniforms.uPoolTint).toBe(lampUniforms.uPoolTint);
    expect(s.fragmentShader).toContain('mix(vec3(1.0), uPoolTint, smoothstep(0.3, 0.7,');
  });
});
