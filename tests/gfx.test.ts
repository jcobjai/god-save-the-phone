import { afterEach, describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { gfxState, gfxWeight, gfxWeight as weightAt } from '../src/gfx/weight';

// GFX-MAP: the new picture is the whole map's.
describe('gfxWeight over the whole map', () => {
  afterEach(() => void (gfxState.on = true));
  it('is whole everywhere, the far corners included', () => {
    expect(GFX.everywhere).toBe(true);
    for (const [px, pz] of [[0, 0], [262, 261], [-233, 115], [600, -300]] as const) expect(gfxWeight(px, pz)).toBe(1);
  });
  it('is nothing anywhere once switched off', () => {
    gfxState.on = false;
    expect(gfxWeight(0, 0)).toBe(0);
  });
});

// GFX-CIRCUS: confined to Oxford Circus (as the pilot was), it comes in by distance, never in a step.
describe('gfxWeight confined to the Circus', () => {
  const gfxWeight = (px: number, pz: number): number => weightAt(px, pz, false);
  const { x, z, inner, outer } = GFX.circus;
  afterEach(() => void (gfxState.on = true));

  it('is whole at the Circus and just inside the inner ring', () => {
    expect(gfxWeight(x, z)).toBe(1);
    expect(gfxWeight(x + inner - 1, z)).toBe(1);
  });
  it('is nothing past the outer ring', () => {
    expect(gfxWeight(x + outer + 1, z)).toBe(0);
    expect(gfxWeight(0, 0)).toBe(0);
  });
  it('is part way in between, and only gets smaller going out', () => {
    let last = 1;
    for (let d = inner; d <= outer; d += 5) {
      const w = gfxWeight(x, z + d);
      expect(w).toBeLessThanOrEqual(last);
      last = w;
    }
    const mid = gfxWeight(x - (inner + outer) / 2, z);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });
  it('is nothing anywhere once switched off', () => {
    gfxState.on = false;
    expect(gfxWeight(x, z)).toBe(0);
  });
});

import { hourMix } from '../src/gfx/hour';
import { fitShadow } from '../src/gfx/shadows';

describe('the after-rain hour', () => {
  it('follows the weight by day', () => {
    expect(hourMix(0, 0)).toBe(0);
    expect(hourMix(1, 0)).toBe(1);
    expect(hourMix(0.5, 0)).toBeCloseTo(0.5);
  });
  it('leaves night alone: with the lamps fully lit nothing of it applies', () => {
    expect(hourMix(1, 1)).toBe(0);
    expect(hourMix(1, 0.3)).toBeLessThan(1);
    expect(hourMix(1, 0.3)).toBeGreaterThan(0);
  });
  it('has a low sun from the south-west', () => {
    const [x, y, z] = GFX.hour.sunDir;
    const up = (Math.asin(y / Math.hypot(x, y, z)) * 180) / Math.PI;
    expect(up).toBeGreaterThan(15);
    expect(up).toBeLessThan(35);
    expect(x).toBeLessThan(0); // from the west (+X is east)
    expect(z).toBeGreaterThan(0); // from the south (-Z is north)
  });
});

describe('fitShadow', () => {
  const dir = [-0.62, 0.42, 0.66] as const;
  const radius = 70;
  const size = 2048;
  const texel = (radius * 2) / size;
  it('holds still between texels, so shadows do not crawl', () => {
    // A hundred steps of a tenth of a texel along the light's sideways axis: ten or eleven places, not a hundred.
    const l = Math.hypot(dir[0], dir[2]);
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const c = fitShadow({ x: -425 + (dir[2] / l) * texel * 0.1 * i, z: -139 + (-dir[0] / l) * texel * 0.1 * i }, dir, radius, size);
      seen.add(`${c.x.toFixed(5)},${c.z.toFixed(5)}`);
    }
    expect(seen.size).toBeGreaterThanOrEqual(10);
    expect(seen.size).toBeLessThanOrEqual(11);
  });
  it('moves in whole texels along the light\'s own axes', () => {
    const a = fitShadow({ x: -425, z: -139 }, dir, radius, size);
    const b = fitShadow({ x: -425 + 9.3, z: -139 - 4.1 }, dir, radius, size);
    // Light-space right axis for this direction, as three builds it (up = +Y).
    const l = Math.hypot(dir[0], dir[2]);
    const right = [dir[2] / l, -dir[0] / l];
    const along = ((b.x - a.x) * right[0]! + (b.z - a.z) * right[1]!) / texel;
    expect(Math.abs(along - Math.round(along))).toBeLessThan(1e-6);
    expect(Math.hypot(b.x - (-425 + 9.3), b.z - (-139 - 4.1))).toBeLessThan(texel * 4);
  });
});

import { arcFront, quadrantChains } from '../src/gfx/arc';

describe('the quadrants of the Circus', () => {
  // The corner faces of the baked blocks round Oxford Circus, with their neighbours (from the bake, 17 Dec 2026).
  const fronts = [
    { id: 741, a: [-459.4, -175.5], b: [-457.9, -167.3], h: 25.2, podium: false, party: false },
    { id: 742, a: [-457.9, -167.3], b: [-450.9, -163.3], h: 25.2, podium: false, party: false },
    { id: 743, a: [-450.9, -163.3], b: [-445.1, -157.3], h: 25.2, podium: false, party: false },
    { id: 744, a: [-445.1, -157.3], b: [-438.8, -158.7], h: 25.2, podium: false, party: false },
    { id: 2210, a: [-434.8, -136.8], b: [-441.5, -135.5], h: 25.2, podium: false, party: false },
    { id: 2211, a: [-441.5, -135.5], b: [-442.4, -131.4], h: 25.2, podium: false, party: false },
    { id: 2212, a: [-442.4, -131.4], b: [-447.1, -125.4], h: 25.2, podium: false, party: false },
    { id: 2213, a: [-447.1, -125.4], b: [-450.7, -122.2], h: 25.2, podium: false, party: false },
    { id: 2214, a: [-450.7, -122.2], b: [-449, -113.7], h: 25.2, podium: false, party: false },
    { id: 263, a: [-476.4, -115.6], b: [-482.1, -118.5], h: 25.2, podium: false, party: false },
    { id: 264, a: [-482.1, -118.5], b: [-485.8, -122.3], h: 25.2, podium: false, party: false },
    { id: 265, a: [-485.8, -122.3], b: [-488.3, -125.9], h: 25.2, podium: false, party: false },
    { id: 266, a: [-488.3, -125.9], b: [-501.6, -123.1], h: 4.4, podium: true, party: false },
    { id: 806, a: [-490.4, -149.8], b: [-488.3, -156.2], h: 25.2, podium: false, party: false },
    { id: 807, a: [-488.3, -156.2], b: [-484.2, -160.9], h: 25.2, podium: false, party: false },
    { id: 808, a: [-484.2, -160.9], b: [-485.4, -168.1], h: 25.2, podium: false, party: false },
  ] as const;
  const chains = quadrantChains(fronts, GFX.quadrant);

  it('finds the four corner faces and nothing else', () => {
    expect(chains.map((c) => c.ids.slice().sort((a, b) => a - b))).toEqual(expect.arrayContaining([[742, 743], [2211, 2212, 2213], [263, 264, 265], [806, 807]]));
    expect(chains).toHaveLength(4);
  });
  it('starts and ends each curve exactly where the neighbours begin', () => {
    const ne = chains.find((c) => c.ids.includes(742))!;
    const ends = [ne.from, ne.to].map((p) => `${p[0]},${p[1]}`).sort();
    expect(ends).toEqual(['-445.1,-157.3', '-457.9,-167.3']);
  });
  it('lays bays along a curve that is hollow towards the junction, with no gap between them', () => {
    for (const c of chains) {
      const arc = arcFront(c.from, c.to, GFX.quadrant, 5);
      expect(arc.points).toHaveLength(6);
      expect(Math.hypot(arc.points[0]![0] - c.from[0], arc.points[0]![1] - c.from[1])).toBeLessThan(1e-6);
      expect(Math.hypot(arc.points[5]![0] - c.to[0], arc.points[5]![1] - c.to[1])).toBeLessThan(1e-6);
      // The middle of the curve is further from the junction than the straight line between its ends.
      const mid = arc.points[3]!;
      const chord = [(c.from[0] + c.to[0]) / 2, (c.from[1] + c.to[1]) / 2];
      const d = (p: readonly number[]): number => Math.hypot(p[0]! - GFX.quadrant.x, p[1]! - GFX.quadrant.z);
      expect(d(mid)).toBeGreaterThan(d(chord) + 0.3);
      // Every bay faces the junction: its outward normal points at it.
      for (let i = 0; i < 5; i++) {
        const a = arc.points[i]!;
        const b = arc.points[i + 1]!;
        const n = [-(b[1] - a[1]), b[0] - a[0]];
        const to = [GFX.quadrant.x - (a[0] + b[0]) / 2, GFX.quadrant.z - (a[1] + b[1]) / 2];
        expect(n[0]! * to[0]! + n[1]! * to[1]!).toBeGreaterThan(0);
        expect(Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1]) - arc.bay)).toBeLessThan(1e-6);
      }
    }
  });
});

import { COMPOSITE } from '../src/gfx/shaders';

describe('the edge of the new picture', () => {
  it('keeps contact shading at full strength out to the edge, as the old picture has it there', () => {
    expect(COMPOSITE).not.toMatch(/uAo\s*\*\s*uW/);
  });
});

import { drawSize } from '../src/gfx/weight';

describe('drawing fewer pixels', () => {
  it('draws at the share of the screen asked for, in whole pixels, never none', () => {
    expect(drawSize(2560, 1600, 0.75)).toEqual([1920, 1200]);
    expect(drawSize(2560, 1600, 1)).toEqual([2560, 1600]);
    expect(drawSize(1281, 801, 0.75)).toEqual([961, 601]);
    expect(drawSize(1, 1, 0.25)).toEqual([1, 1]);
  });
  it('never draws more than the screen has, or less than a quarter of each side', () => {
    expect(drawSize(1000, 500, 3)).toEqual([1000, 500]);
    expect(drawSize(1000, 500, 0)).toEqual([250, 125]);
  });
});

import { boxDistance, formAt } from '../src/gfx/form';

// GFX-MAP: the hand-built stretch of Old Compton Street changes form by distance as the town's blocks do.
describe('which form a stretch of fronts is drawn in', () => {
  const F = { full: 44, lite: 50 };
  it('is full close to and lite far off', () => {
    expect(formAt('lite', 10, F)).toBe('full');
    expect(formAt('full', 200, F)).toBe('lite');
  });
  it('keeps the form it has in the gap between the two distances, so it does not flicker', () => {
    expect(formAt('full', 47, F)).toBe('full');
    expect(formAt('lite', 47, F)).toBe('lite');
  });
  it('measures from the nearest edge of a box, and is nothing inside it', () => {
    expect(boxDistance([0, 0, 10, 4], 5, 2)).toBe(0);
    expect(boxDistance([0, 0, 10, 4], 13, 2)).toBe(3);
    expect(boxDistance([0, 0, 10, 4], 13, 8)).toBe(5);
  });
});
