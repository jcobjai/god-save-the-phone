import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { paintTile } from '../scripts/lib/atlas';
import { GFX } from '../src/config';
import { applyLook, lawnWear } from '../src/render/look';
import { lawnPixels } from '../src/slice/textures';

/** Mean of each channel, 0..255. */
const mean = (rgb: ArrayLike<number>, step = 3): [number, number, number] => {
  const m = [0, 0, 0];
  for (let i = 0; i < rgb.length; i += step) for (let n = 0; n < 3; n++) m[n]! += rgb[i + n]!;
  return m.map((v) => v / (rgb.length / step)) as [number, number, number];
};

describe('grass close to (GFX-MAP, step 49)', () => {
  const W = 256;
  const px = lawnPixels(GFX.lawn.seed, W);

  it('is the same lawn every time', () => {
    expect(lawnPixels(GFX.lawn.seed, W)).toEqual(px);
    expect(px).toHaveLength(W * W * 3);
  });

  it('is the green the baked grass already is, so a square does not change colour', () => {
    const tile = paintTile('gnd_grass');
    const want = mean(tile.rgb);
    const got = mean(px);
    expect(got[1]).toBeGreaterThan(got[0]);
    expect(got[0]).toBeGreaterThan(got[2]);
    for (let n = 0; n < 3; n++) expect(Math.abs(got[n]! - want[n]!), `channel ${n}: ${got} against ${want}`).toBeLessThan(14);
  });

  it('is that green from far off too, where the picture is averaged as light and not as numbers (step 55)', () => {
    const light = (v: number): number => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    const far = mean(px.map((v) => light(v)));
    for (let n = 0; n < 3; n++) expect(far[n]! / light(GFX.lawn.tone[n]!), `channel ${n}`).toBeCloseTo(1, 2);
  });

  it('is blades and not a blur: neighbours differ, and it differs most across a blade', () => {
    let across = 0;
    let count = 0;
    for (let y = 0; y < W; y++)
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 3 + 1;
        const j = (y * W + ((x + 1) % W)) * 3 + 1;
        across += Math.abs(px[i]! - px[j]!);
        count++;
      }
    // Green steps by several levels from one pixel to the next on average.
    expect(across / count).toBeGreaterThan(5);
  });

  it('repeats without a seam', () => {
    // The step across the edge is no bigger than the usual step inside.
    let edge = 0;
    let inside = 0;
    for (let y = 0; y < W; y++) {
      edge += Math.abs(px[(y * W + W - 1) * 3 + 1]! - px[y * W * 3 + 1]!);
      inside += Math.abs(px[(y * W + W / 2 - 1) * 3 + 1]! - px[(y * W + W / 2) * 3 + 1]!);
    }
    expect(edge).toBeLessThan(inside * 1.6);
  });
});

describe('a lawn people use (GFX-MAP, step 78)', () => {
  const W = GFX.lawn.wear;
  const spots = Array.from({ length: 160 * 160 }, (_, i) => lawnWear((i % 160) * 0.37 - 30, Math.floor(i / 160) * 0.37 + 12));
  const share = (f: (s: { dry: number; bare: number }) => boolean): number => spots.filter(f).length / spots.length;
  it('is dry in places and worn to the earth in a few, but is still a lawn', () => {
    expect(share((s) => s.dry > 0.5)).toBeGreaterThan(0.12);
    expect(share((s) => s.dry > 0.5)).toBeLessThan(0.45);
    expect(share((s) => s.bare > 0.5)).toBeGreaterThan(0.015);
    expect(share((s) => s.bare > 0.5)).toBeLessThan(0.12);
  });
  it('is drawn so by the ground\'s shader, leaves lying on it too, which go before they are finer than a pixel', () => {
    const shader = { uniforms: {}, vertexShader: '#include <common>', fragmentShader: '#include <common>\n#include <color_fragment>' };
    applyLook(new THREE.MeshLambertMaterial(), { tiled: true }).onBeforeCompile(shader as never, null as never);
    expect(shader.fragmentShader).toContain('lawnUsed(');
    expect(shader.fragmentShader).toContain(`p / ${W.dry.size.toFixed(2)}`);
    expect(shader.fragmentShader).toContain(`p / ${W.bare.size.toFixed(2)}`);
    expect(shader.fragmentShader).toMatch(/fwidth\(p\)[\s\S]*fallen/);
  });
});
