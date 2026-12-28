import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DRESSING, EFFECTS, LONDON } from '../src/config';
import { lampPicture } from '../src/render/lampMap';
import { sum } from './sums';
import { ON_WALL, shopLight, groundLight, lampFalloff, lampGain, beamOver, poolShare } from '../src/render/softDisc';

// GFX-MAP, step 118: a street lamp's pool and a headlamp's beam were a pale sheet laid over the ground, which hid the paving
// and looked like mist; and the pool was so small that the road between the kerbs stayed black.
describe('light on the ground at night', () => {
  it('makes what is there brighter instead of covering it', () => {
    const m = groundLight(0xffffff, new THREE.Texture());
    expect(m.blending).toBe(THREE.CustomBlending);
    expect(m.blendSrc).toBe(THREE.DstColorFactor);
    expect(m.blendDst).toBe(THREE.OneFactor);
    // How strong it is is its opacity, which only reaches the colour if that is multiplied in.
    expect(m.premultipliedAlpha).toBe(true);
    expect(m.opacity).toBe(0);
    expect(m.depthWrite).toBe(false);
  });
  it('comes up late: while there is daylight left, twice as bright is a glare', () => {
    // 18:30, lamps at a third: the ground is still pale.
    expect(lampGain(0.33, 10)).toBeLessThan(0.5);
    expect(lampGain(1, 10)).toBe(10);
    expect(lampGain(0, 10)).toBe(0);
  });
  it('reaches across the road from the kerb, and is still something there', () => {
    const P = DRESSING.lampPool;
    // A two-lane street is about 8 m from kerb to kerb.
    expect(P.amber.radius).toBeGreaterThan(10);
    expect(lampFalloff(6 / P.white.radius) * P.white.gain).toBeGreaterThan(1);
    expect(lampFalloff(6 / P.amber.radius) * P.amber.gain).toBeGreaterThan(0.8);
    expect(EFFECTS.beam.gain).toBeGreaterThan(2);
  });
  it('leaves no black stretch on a main road: half way between two of its lamps the ground is lit from both', () => {
    // They stand on alternate sides, one every `lampSpacing` / 2, and the road is some 10 m across: this far from each.
    const off = Math.hypot(LONDON.lampSpacing / 4, 5);
    const P = DRESSING.lampPool.white;
    expect(2 * lampFalloff(off / P.radius) * P.gain).toBeGreaterThan(2);
  });
});

// GFX-MAP, step 167: each pool multiplies what is under it, so where two met the ground was (1 + a)(1 + b) times as bright: 14 where
// two lamps give 6. The wide streets with a lamp every few metres were white by night.
describe('where the light of lamps meets', () => {
  it('it adds up, as light does, however many there are', () => {
    for (const p of [[0.2, 0.2], [0.6, 0.05], [0.1, 0.2, 0.3], [0.9]]) {
      const sum = p.reduce((a, b) => a + b, 0);
      for (const gain of [0.4, 7, 12]) expect(p.reduce((l, q) => l * poolShare(q, sum, gain), 1)).toBeCloseTo(1 + gain * sum, 6);
    }
  });
  it('a headlamp\'s on top of them adds too (step 169)', () => {
    for (const lamps of [0, 0.5, 5, 12]) for (const beam of [0.4, 6, 16]) expect((1 + lamps) * beamOver(beam, lamps)).toBeCloseTo(1 + lamps + beam, 6);
  });
  it('and one by itself is what it was, whatever the picture says that is a little off', () => {
    expect(poolShare(0.5, 0.5, 12)).toBeCloseTo(7, 6);
    expect(poolShare(0.5, 0.48, 12)).toBeCloseTo(7, 6);
    expect(poolShare(0, 0, 12)).toBe(1);
  });
  it('the picture of the lamps has their sum, without the shop windows, which have light of their own', () => {
    const at = [0, 0, 4, 0, 2, 0];
    const p = lampPicture(at, [10, 10, 10], [0.5, 0.25, 0.1, 0.5, 0.25, 0.1, 0.3, 0.3, 0.3], 2)!;
    const [i, j] = [Math.round((2 - p.x) / p.cell - 0.5), Math.round((0 - p.z) / p.cell - 0.5)];
    const [x, z] = [p.x + (i + 0.5) * p.cell, p.z + (j + 0.5) * p.cell];
    const want = 0.5 * (lampFalloff(Math.hypot(x, z) / 10) + lampFalloff(Math.hypot(x - 4, z) / 10));
    expect((p.data[(j * p.w + i) * 4 + 3]! / 255) * DRESSING.lampLit.top).toBeCloseTo(want, 1);
    expect(p.data[(j * p.w + i) * 4]! / 255 * DRESSING.lampLit.top).toBeGreaterThan(want + 0.1);
  });
});

// GFX-MAP, step 291: a shop's light on the pavement multiplied what the street lamp over it had made of it, eight times seven: white paving at dusk.
describe('a lit shop under a street lamp', () => {
  const shader = () => {
    const m = shopLight(new THREE.MeshBasicMaterial({ vertexColors: true }));
    const s = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
    m.onBeforeCompile(s as never, null as never);
    return { m, s };
  };
  // Step 520: on a wall it multiplied what a street lamp had lit already: Seven Dials 535,-110 was one white-gold sheet.
  it('of a lit front adds to the lamp on its wall too, as far up as that lights one, and as much as a wall takes', () => {
    const share = sum(['y'], ON_WALL);
    expect(share(2)).toBeCloseTo(DRESSING.lampLit.wall, 6);
    expect(share(6.5)).toBeLessThan(DRESSING.lampLit.wall);
    expect(share(DRESSING.lampLit.height[1]! + 0.1)).toBe(0);
    expect(shader().s.fragmentShader).toMatch(/if \(vFlood\.y > 1\.5\) \{[\s\S]*discard;[^}]*diffuseColor\.rgb \/= 1\.0 \+ uPools \* streetSum\(\) \*[^}]*\}/);
  });
  it('adds to the lamp on the ground', () => {
    const { s } = shader();
    expect(s.fragmentShader).toMatch(/if \(vPoolUp < [\d.]+\) diffuseColor\.rgb \/= 1\.0 \+ uPools \* streetSum\(\);/);
    expect(s.vertexShader).toContain('vPoolUp = ');
    expect(Object.keys(s.uniforms)).toEqual(expect.arrayContaining(['uLampMap', 'uPools']));
  });
  it('and of a sheet before a lit front draws only what has that front behind it (step 301)', () => {
    const { s } = shader();
    expect(s.fragmentShader).toContain('if (vFlood.y > 1.5)');
    expect(s.vertexShader).toContain('vFlood = uv;');
  });
  it('is no copy of the vehicles\' lights: a program of its own', () => expect(shader().m.customProgramCacheKey()).toContain('shops'));
});
