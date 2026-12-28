import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EFFECTS } from '../src/config';
import { BLINK, CoronaSoup, advanceBlink, blinkLevel, coronaUniforms } from '../src/render/Effects';
import { propLights } from '../src/slice/props';

// GFX-MAP, step 70: a zebra crossing's beacon shone steadily.
describe('a zebra crossing\'s beacon flashes', () => {
  it('on for about as long as off, never quite out, and slowly enough for anybody', () => {
    const B = EFFECTS.blink;
    expect(1 / B.period).toBeLessThan(3); // flashes a second
    let on = 0;
    for (let i = 0; i < 200; i++) {
      const v = blinkLevel(i / 200, 0, 0);
      expect(v).toBeGreaterThanOrEqual(B.low - 1e-9);
      expect(v).toBeLessThanOrEqual(1);
      if (v > 0.5) on++;
    }
    expect(on / 200).toBeGreaterThan(0.4);
    expect(on / 200).toBeLessThan(0.6);
  });
  it('one crossing not in step with the next', () => {
    const at = (x: number): number[] => Array.from({ length: 20 }, (_, i) => blinkLevel(i / 20, x, 0));
    expect(at(0)).not.toEqual(at(7));
  });
  it('by the clock, going round', () => {
    coronaUniforms.uBlink.value = 0.9;
    advanceBlink(EFFECTS.blink.period * 0.2);
    expect(coronaUniforms.uBlink.value).toBeCloseTo(0.1, 5);
  });
  it('the glow is marked and a lamp\'s is not', () => {
    const s = new CoronaSoup();
    s.add(0, 1, 0, 0xffffff, 1, 0.2, ...BLINK);
    s.add(0, 1, 0, 0xffffff, 1, 0.2, 0.6, 0.8);
    const p = s.points();
    const info = p.geometry.getAttribute('aInfo') as THREE.BufferAttribute;
    expect(Math.hypot(info.getX(0), info.getY(0))).toBeGreaterThan(1.5);
    expect(Math.hypot(info.getX(1), info.getY(1))).toBeLessThan(1.5);
    expect((p.material as THREE.ShaderMaterial).vertexShader).toContain('blinkLevel(position.xz)');
  });
  it('and the globe goes with it, on the same clock', () => {
    const m = new Map<string, THREE.Material>();
    propLights(m);
    const shader = { uniforms: {} as Record<string, unknown>, vertexShader: '#include <common>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <emissivemap_fragment>' };
    m.get('pr:beacon')!.onBeforeCompile(shader as never, null as never);
    expect(shader.uniforms.uBlink).toBe(coronaUniforms.uBlink);
    expect(shader.vertexShader).toContain('blinkLevel(');
    expect(shader.fragmentShader).toContain('totalEmissiveRadiance *= vBlink');
  });
});
