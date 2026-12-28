import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Paths, rectPath, toExPolygons } from '../scripts/lib/clip';
import { gardenPaths, offWalls } from '../scripts/lib/gardens';
import { BAKE } from '../src/config';
import { STAGE } from '../src/map/stage';
import { tileLayer } from '../src/map/tiles';
import type { NavData } from '../src/map/types';

// GFX-MAP, step 161: Soho Square's paved paths are on the map, and people walked them, but the square was one sheet of grass.
const ring = (r: readonly (readonly [number, number])[]): number => Math.abs(r.reduce((s, a, i) => s + a[0] * r[(i + 1) % r.length]![1] - a[1] * r[(i + 1) % r.length]![0], 0)) / 2;
const area = (p: Paths): number => toExPolygons(p).reduce((s, e) => s + ring(e.outer) - e.holes.reduce((h, r) => h + ring(r), 0), 0);

describe('paths across a garden', () => {
  const lawn = rectPath(0, 0, 40, 40);
  const across = { pts: [[-10, 20], [50, 20]] as [number, number][], kind: 'footway', tags: { surface: 'paving_stones' } };
  it('are as wide as a path, in the grass and nowhere else', () => {
    expect(area(gardenPaths(lawn, [across]))).toBeCloseTo(40 * BAKE.garden.path, 0);
    expect(area(gardenPaths(lawn, []))).toBe(0);
    // A tree at its edge keeps its grass.
    expect(area(gardenPaths(lawn, [across], [[20, 21.2]]))).toBeCloseTo(40 * BAKE.garden.path - (Math.PI * BAKE.garden.tree ** 2) / 2, 0);
  });
  it('and a crossing or a trodden way is none', () => {
    expect(area(gardenPaths(lawn, [{ ...across, kind: 'crossing' }]))).toBe(0);
    expect(area(gardenPaths(lawn, [{ ...across, tags: { surface: 'dirt' } }]))).toBe(0);
  });
  it('leave a strip of slabs before a house, and no ribbon of grass beyond it', () => {
    // Step 456: on Stacey Street the lawn ran up to the door of a café.
    const house = rectPath(10, 40, 30, 60);
    const left = offWalls(lawn, house);
    expect(area(lawn) - area(left)).toBeGreaterThan(20 * BAKE.garden.wall - 1);
    expect(area(lawn) - area(left)).toBeLessThan(24 * BAKE.garden.wall + 1);
    expect(area(offWalls(rectPath(10, 37.8, 30, 40), house))).toBe(0);
    expect(area(offWalls(rectPath(100, 0, 100.9, 30), house))).toBeCloseTo(27, 0);
  });
  const GLB = `public/${STAGE.mapDir}/city.glb`;
  it.skipIf(!existsSync(GLB))('and in the baked square there is stone along them and grass between, and no tree in their way', () => {
    const glb = readFileSync(GLB);
    const head = glb.readUInt32LE(12);
    const j = JSON.parse(glb.toString('utf8', 20, 20 + head));
    const at = (i: number): { n: number; t: number; o: number; s?: number } => {
      const a = j.accessors[i];
      const v = j.bufferViews[a.bufferView];
      return { n: a.count, t: a.componentType, o: 28 + head + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), s: v.byteStride };
    };
    const tris: { q: [number, number][]; layer: number }[] = [];
    for (const m of j.meshes) {
      if (!String(m.name).startsWith('gnd')) continue;
      const g = m.primitives[0];
      const [ix, ps, ti] = [at(g.indices), at(g.attributes.POSITION), at(g.attributes._TILE)];
      for (let k = 0; k < ix.n; k += 3) {
        const v = [0, 1, 2].map((c) => (ix.t === 5125 ? glb.readUInt32LE(ix.o + (k + c) * 4) : glb.readUInt16LE(ix.o + (k + c) * 2)));
        const q = v.map((i) => [glb.readFloatLE(ps.o + i * (ps.s ?? 12)), glb.readFloatLE(ps.o + i * (ps.s ?? 12) + 8)] as [number, number]);
        if (q.some((p) => p[0] > 150 && p[0] < 270 && p[1] > -200 && p[1] < -90)) tris.push({ q, layer: glb[ti.o + v[0]! * (ti.s ?? 4)]! });
      }
    }
    const on = (x: number, z: number): number | undefined =>
      tris.find(({ q }) => {
        const s = q.map((a, i) => (q[(i + 1) % 3]![0] - a[0]) * (z - a[1]) - (q[(i + 1) % 3]![1] - a[1]) * (x - a[0]));
        return s.every((n) => n >= 0) || s.every((n) => n <= 0);
      })?.layer;
    // Half way along the paths east and west of the hut, and the lawn south of it.
    expect([on(228, -151.1), on(194, -135.9), on(208, -128)]).toEqual([tileLayer('gnd_paving'), tileLayer('gnd_paving'), tileLayer('gnd_grass')]);
    // The way south goes down a few steps: no gap in it there.
    expect([on(223.5, -117.9), on(218, -129.6)]).toEqual([tileLayer('gnd_paving'), tileLayer('gnd_paving')]);
    const nav = JSON.parse(readFileSync(`public/${STAGE.mapDir}/nav.json`, 'utf8')) as NavData;
    const inSquare = nav.props.filter((p) => p.type === 'tree' && p.x > 185 && p.x < 245 && p.z > -180 && p.z < -112);
    expect(inSquare.length).toBeGreaterThan(4);
    expect(inSquare.filter((p) => on(p.x, p.z) === tileLayer('gnd_paving')).map((p) => [p.x, p.z])).toEqual([]);
  });
});
