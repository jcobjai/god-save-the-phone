import { describe, expect, it } from 'vitest';
import { SKY } from '../src/config';
import { MOON_GLSL, moonAt } from '../src/render/moon';
import { Sky } from '../src/render/Sky';

// GFX-MAP, step 504: the moon was a flat white disc.
describe('the moon has a face', () => {
  it('has dark seas and bright land, a dimmer edge, and nothing past it', () => {
    const face: number[] = [];
    for (let u = -0.9; u <= 0.9; u += 0.05) for (let v = -0.9; v <= 0.9; v += 0.05) if (Math.hypot(u, v) < 0.8) face.push(moonAt(u, v));
    const [low, high] = [Math.min(...face), Math.max(...face)];
    expect(high).toBeLessThanOrEqual(1);
    expect(low).toBeLessThan(high * 0.75);
    expect(low).toBeGreaterThan(0.25);
    const dark = face.filter((f) => f < (low + high) / 2).length / face.length;
    expect(dark).toBeGreaterThan(0.12);
    expect(dark).toBeLessThan(0.6);
    expect(moonAt(1.05, 0)).toBe(0);
    expect(moonAt(0, -1.05)).toBe(0);
  });

  it('is a little short of full, so that one side falls away into shade', () => {
    expect(moonAt(-0.96, 0)).toBeLessThan(moonAt(0.9, 0) * 0.5);
  });

  it('is drawn by the sky, no brighter than leaves its seas to be seen', () => {
    const frag = (new Sky().mesh.material as unknown as { fragmentShader: string }).fragmentShader;
    expect(frag).toContain(MOON_GLSL);
    expect(frag).toContain('moonFace(');
    // Not beside the sun: once the evening is well on.
    expect(frag).toContain('uMoonColor * smoothstep(');
    expect(SKY.moon.rise[0]).toBeGreaterThan(0.3);
    expect(SKY.moon.rise[1]).toBeLessThanOrEqual(1);
    // No star shines through it.
    expect(frag).toContain('* step(SKY_MOON, md)'.replace('SKY_MOON', SKY.moon.size.toFixed(4)));
    expect(SKY.moon.bright).toBeLessThan(1.3);
  });
});
