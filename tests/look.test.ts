import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DAYNIGHT, LOOK, PEDS, POLICE, TRAFFIC } from '../src/config';
import { adjustFog, cycleResolution, describeSettings, renderSettings } from '../src/render/look';
import { resolutionName } from '../src/render/resolution';

describe('look settings', () => {
  it('boots at native resolution with grain and trails off', () => {
    expect(LOOK.heights[LOOK.resolution]).toBe(0);
    expect(renderSettings).toMatchObject({ grain: false, trails: false, fogScale: 1 });
    expect(resolutionName(0)).toBe('NATIVE');
  });
  it('cycles through every resolution and back', () => {
    const seen = new Set<number>();
    for (let i = 0; i < LOOK.heights.length; i++) {
      cycleResolution();
      seen.add(renderSettings.resolution);
    }
    expect(seen.size).toBe(LOOK.heights.length);
    expect(renderSettings.resolution).toBe(LOOK.resolution);
  });
  it('clamps the haze scale', () => {
    for (let i = 0; i < 100; i++) adjustFog(1);
    expect(renderSettings.fogScale).toBe(LOOK.fogScaleMax);
    for (let i = 0; i < 100; i++) adjustFog(-1);
    expect(renderSettings.fogScale).toBe(LOOK.fogScaleMin);
    renderSettings.fogScale = 1;
    expect(describeSettings(1280, 720)).toContain('1280x720');
  });
  it('has no vertex snap, affine or dither code left', () => {
    const src = readFileSync('src/render/look.ts', 'utf8') + readFileSync('src/render/Renderer.ts', 'utf8');
    expect(src).not.toMatch(/uSnapGrid|uAffine|bayer/i);
  });
});

describe('draw distance', () => {
  it('keeps the haze in the PS2-era band, night a little shorter', () => {
    const at = (h: number) => DAYNIGHT.keys.find((k) => k.hour === h)!.fogFar;
    expect(at(9)).toBeGreaterThanOrEqual(350);
    expect(at(9)).toBeLessThanOrEqual(450);
    expect(at(0)).toBeGreaterThanOrEqual(280);
    expect(at(0)).toBeLessThan(at(9));
  });
  it('only spawns people and traffic where the fade has them invisible', () => {
    expect(PEDS.spawnMin).toBeGreaterThanOrEqual(LOOK.figureFade.to);
    expect(PEDS.despawn).toBeGreaterThan(PEDS.spawnMax);
    expect(TRAFFIC.spawnMin).toBeGreaterThanOrEqual(LOOK.vehicleFade.to);
    expect(TRAFFIC.despawn).toBeGreaterThan(TRAFFIC.spawnMax);
    expect(POLICE.openSpawnMin).toBeGreaterThan(LOOK.figureFade.from);
  });
});
