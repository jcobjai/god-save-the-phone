import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { WATER_SUMS, Wakes } from '../src/render/water';
import { applyLook, lookUniforms, puddleAt, wetStone } from '../src/render/look';
import { sum } from './sums';

// GFX-MAP, step 134: standing water was a sheet of glass: nothing moved on it, and a wheel went through without a mark.
const [sx, sz, ringAt] = [sum(['x', 'z', 't'], WATER_SUMS.x), sum(['x', 'z', 't'], WATER_SUMS.z), sum(['d', 'age'], WATER_SUMS.ring)];
const breeze = (x: number, z: number, t: number): [number, number] => [sx(x, z, t), sz(x, z, t)];
const wetAt = (): [number, number] => {
  for (let i = 0; ; i++) if (puddleAt(i * 0.7, 3, 1) > 0.99) return [i * 0.7, 3];
};

describe('a breeze on standing water', () => {
  it('moves it a little, always, and smoothly', () => {
    let most = 0;
    for (let t = 0; t < 30; t += 1 / 60) {
      const [a, b] = [breeze(3, 4, t), breeze(3, 4, t + 1 / 60)];
      most = Math.max(most, Math.hypot(...a));
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.15);
    }
    expect(most).toBeGreaterThan(0.2);
    expect(most).toBeLessThan(2);
  });
});

describe('rings where the rider went through', () => {
  const [x, z] = wetAt();
  const step = (w: Wakes, at: [number, number], speed: number, others = 0): void => {
    w.begin(1 / 60);
    w.rider(at[0], at[1], speed, puddleAt(at[0], at[1], 1));
    for (let q = 0; q < others; q++) w.other(q, at[0] + 1, at[1], 8, 1, 1);
    w.end();
  };
  const ride = (speed: number, at: [number, number], seconds = 1): Wakes => {
    const w = new Wakes();
    for (let i = 0; i < seconds * 60; i++) step(w, at, speed);
    return w;
  };
  it('only through standing water, and only moving', () => {
    expect(ride(8, [x, z]).live).toBeGreaterThan(0);
    expect(ride(0, [x, z]).live).toBe(0);
    let dry = 0;
    while (puddleAt(dry, 3, 1) > 0.01) dry += 0.5;
    expect(ride(8, [dry, 3]).live).toBe(0);
  });
  it('others leave them too, each at its own beat, and never take the rider\'s', () => {
    const w = new Wakes();
    const rider = (): number => lookUniforms.uRing.value.slice(0, GFX.wet.ring.most).filter((q) => q.w > 0 && q.x === x).length;
    for (let i = 0; i < 120; i++) step(w, [x, z], 8, 30);
    expect(rider()).toBe(GFX.wet.ring.most);
    expect(w.live).toBe(GFX.wet.ring.most + GFX.wet.ring.others);
    const alone = new Wakes();
    for (let i = 0; i < 30; i++) step(alone, [x, z], 0, 1);
    expect(alone.live).toBeGreaterThan(0);
    expect(alone.live).toBeLessThan(4);
    expect(lookUniforms.uRings.value).toBe(GFX.wet.ring.most + GFX.wet.ring.others);
  });
  it('spread, weaken and are gone', () => {
    const top = (age: number): [number, number] => {
      let [r, h] = [0, 0];
      for (let d = 0; d < 4; d += 0.01) if (Math.abs(ringAt(d, age)) > h) [r, h] = [d, Math.abs(ringAt(d, age))];
      return [r, h];
    };
    expect(top(0.8)[0]).toBeGreaterThan(top(0.2)[0]);
    expect(top(0.8)[1]).toBeLessThan(top(0.2)[1]);
    expect(top(GFX.wet.ring.life)[1]).toBeLessThan(0.01);
    const w = ride(8, [x, z]);
    for (let i = 0; i < GFX.wet.ring.life * 60 + 2; i++) step(w, [x, z], 0);
    expect(w.live).toBe(0);
    expect(lookUniforms.uRings.value).toBe(0);
  });
});

describe('what shows it', () => {
  const frag = (m: THREE.Material, lib: 'lambert' | 'standard'): string => {
    const s = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib[lib].vertexShader, fragmentShader: THREE.ShaderLib[lib].fragmentShader };
    m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    expect(s.uniforms.uRing).toBe(lookUniforms.uRing);
    expect(s.uniforms.uWaterTime).toBe(lookUniforms.uWaterTime);
    return s.fragmentShader;
  };
  it('the city\'s ground and the hand-built street\'s alike', () => {
    for (const f of [frag(applyLook(new THREE.MeshLambertMaterial(), { tiled: true }), 'lambert'), frag(wetStone(new THREE.MeshStandardMaterial(), true), 'standard')]) {
      expect(f.split('vec2 waterSlope(').length).toBe(2);
      expect(f).toContain('waterSlope(vGround)');
      // Over a plain sky a bent picture shows nothing: a slope towards the eye mirrors less, one away more.
      expect(f).toMatch(/float tilted = .*dot\(slope, .*cameraPosition/);
      expect(f).toContain('pow(1.0 - tilted, 5.0)');
    }
  });
});
