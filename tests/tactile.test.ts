import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { insideEdges, planTactile } from '../scripts/lib/tactile';
import { BAKE, TACTILE } from '../src/config';
import type { Pt } from '../src/map/geom2d';
import { STAGE } from '../src/map/stage';
import type { NavData } from '../src/map/types';
import { paver, tactileGeometry } from '../src/render/tactile';

// GFX-MAP, step 83: blister paving where a crossing leaves the kerb.
// A road 6 m wide running north, its middle at east 0: its outline goes round with the road on the left.
const ring: Pt[] = [[-3, -50], [3, -50], [3, 50], [-3, 50]];
const edges = ring.map((a, i) => ({ a, b: ring[(i + 1) % 4]! }));
const across = (n: number, red = false) => ({ pts: [[-3.4, n], [3.4, n]] as Pt[], red });

describe('blister paving at the crossings', () => {
  it('lies behind the kerbstones at both ends, along the kerb', () => {
    const got = planTactile([across(0)], edges, () => true, TACTILE, BAKE.kerbStone);
    expect(got).toHaveLength(2);
    const out = 3 + BAKE.kerbStone + TACTILE.depth / 2;
    expect(got.map((t) => t.at[0]).sort((a, b) => a - b)).toEqual([expect.closeTo(-out, 5), expect.closeTo(out, 5)]);
    for (const t of got) {
      expect(t.at[1]).toBeCloseTo(0, 5);
      expect(Math.abs(t.t[1])).toBeCloseTo(1, 5);
      expect(t.w).toBe(TACTILE.widths[0]);
    }
  });
  it('is narrower where there is no room, and left out where there is none at all', () => {
    const tight = planTactile([across(0)], edges, (p) => p[0] < 0 || Math.abs(p[1]) < 0.85, TACTILE, BAKE.kerbStone);
    expect(tight.find((t) => t.at[0] > 0)!.w).toBeLessThan(TACTILE.widths[0]!);
    expect(planTactile([across(0)], edges, (p) => p[0] < 0, TACTILE, BAKE.kerbStone)).toHaveLength(1);
  });
  it('is never laid twice, and the red of a controlled crossing wins', () => {
    const got = planTactile([across(0), across(0.6, true)], edges, () => true, TACTILE, BAKE.kerbStone);
    expect(got).toHaveLength(2);
    expect(got.every((t) => t.red)).toBe(true);
  });
  it('knows road from pavement', () => {
    expect(insideEdges(edges, [0, 0])).toBe(true);
    expect(insideEdges(edges, [3.2, 0])).toBe(false);
  });
  it('is a paver of six blisters by six, raised', () => {
    const { normal, size } = paver();
    // Up the left of a blister the surface leans left, down the right of it, right.
    let turns = 0;
    const y = Math.floor(size / 12);
    for (let x = 1; x < size; x++) if (normal[(y * size + x - 1) * 4]! < 118 !== normal[(y * size + x) * 4]! < 118) turns++;
    expect(turns).toBe(12);
  });
  it('is drawn as one flat sheet each, facing up, a little proud of the slabs', () => {
    const g = tactileGeometry([{ x: 5, z: -4, h: Math.PI / 2, w: 2.4, red: false }], 0.14);
    g.computeBoundingBox();
    const b = g.boundingBox!;
    // Its kerb runs east: 2.4 m of it, 0.8 m deep.
    expect(b.max.x - b.min.x).toBeCloseTo(2.4, 5);
    expect(b.max.z - b.min.z).toBeCloseTo(TACTILE.depth, 5);
    expect(b.min.y).toBeGreaterThan(0.14);
    expect(b.max.y).toBeLessThan(0.16);
    const [p, i] = [g.getAttribute('position'), g.index!];
    const v = [0, 1, 2].map((k) => [p.getX(i.getX(k)), p.getZ(i.getX(k))]) as [number, number][];
    expect((v[1]![1] - v[0]![1]) * (v[2]![0] - v[0]![0]) - (v[1]![0] - v[0]![0]) * (v[2]![1] - v[0]![1])).toBeGreaterThan(0);
  });
  const NAV = `public/${STAGE.mapDir}/nav.json`;
  it.skipIf(!existsSync(NAV))('is all over the map, red and buff', () => {
    const nav = JSON.parse(readFileSync(NAV, 'utf8')) as NavData;
    expect(nav.tactile!.length).toBeGreaterThan(200);
    expect(nav.tactile!.some((t) => t.red)).toBe(true);
    expect(nav.tactile!.some((t) => !t.red)).toBe(true);
  });
});
