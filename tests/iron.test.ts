import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { planIron } from '../scripts/lib/iron';
import { insideEdges } from '../scripts/lib/tactile';
import { BAKE, IRON, LONDON } from '../src/config';
import type { Pt } from '../src/map/geom2d';
import { STAGE } from '../src/map/stage';
import type { NavData, NavIron } from '../src/map/types';
import { castings, ironGeometry } from '../src/render/iron';

// GFX-MAP, step 98: the road and the pavements had no ironwork: no manholes, no gullies at the kerb, no covers in the slabs.
const [ROUND, GULLY] = [0, 1];
const ring: Pt[] = [[-3, -100], [3, -100], [3, 100], [-3, 100]];
const edges = ring.map((a, i) => ({ a, b: ring[(i + 1) % 4]! }));
const rings = [ring];
const roads = [{ pts: [[0, -100], [0, 100]] as Pt[], width: 6 }];
const plan = (over: Partial<Parameters<typeof planIron>[0]> = {}): NavIron[] => planIron({ rings, edges, roads, clear: () => true, props: [], tactile: [], ...over });

describe('ironwork in the ground', () => {
  const got = plan();
  const of = (k: number): NavIron[] => got.filter((i) => i[3] === k);
  it('is manholes in the road, gullies along the kerb in it, and covers behind the kerbstones', () => {
    expect(of(ROUND).length).toBeGreaterThan(200 / IRON.round.every / 1.6);
    expect(of(GULLY).length).toBeGreaterThan(400 / IRON.gully.every / 1.6);
    expect(got.length - of(ROUND).length - of(GULLY).length).toBeGreaterThan(400 / IRON.cover.every / 1.8);
    for (const [x, z, , k] of got) {
      const size = IRON.kinds[k]!;
      if (k === ROUND) expect(Math.abs(x) + size.w / 2).toBeLessThan(3 - LONDON.yellow.inset);
      else if (k === GULLY) {
        if (Math.abs(z) > 99) continue;
        expect(Math.abs(x) + size.d / 2).toBeLessThanOrEqual(3);
        expect(Math.abs(x)).toBeGreaterThan(2.6);
      } else if (Math.abs(z) < 99) expect(Math.abs(x) - size.d / 2).toBeGreaterThan(3 + BAKE.kerbStone - 0.01);
    }
  });
  it('lies square to the kerb, the same every time, and is not all in step', () => {
    expect(plan()).toEqual(got);
    for (const [x, , h, k] of got) if (k !== ROUND && Math.abs(x) > 3.3) expect(Math.abs(Math.sin(h))).toBeLessThan(0.01);
    const zs = of(GULLY).filter((i) => i[0] > 0).map((i) => i[1]).sort((a, b) => a - b);
    const gaps = zs.slice(1).map((z, i) => Math.round((z - zs[i]!) * 10));
    expect(new Set(gaps).size).toBeGreaterThan(1);
  });
  it('is not under anything, nor where it is not clear, nor in the blister paving or on a dropped kerb', () => {
    const props = [{ type: 'bin', x: 4, z: 0 }];
    const tactile = [{ x: 3.7, z: 20, h: 0, w: 2.4, red: false }];
    for (const [x, z, , k] of plan({ props, tactile, clear: (p) => p[1] < 40 })) {
      if (k === ROUND) continue;
      expect(Math.hypot(x - 4, z)).toBeGreaterThan(0.5);
      expect(Math.abs(z - 20) > 1.4 || Math.hypot(x - 3.7, z - 20) > 1.4).toBe(true);
      if (k !== GULLY) expect(z).toBeGreaterThan(-40);
    }
  });

  it('is drawn flat, facing up, a hair over the markings and the slabs, each its own part of the sheet', () => {
    const g = ironGeometry(got, 0.14);
    const [p, n, uv] = ['position', 'normal', 'uv'].map((a) => g.getAttribute(a)!) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute];
    const ys = new Set<number>();
    for (let i = 0; i < p.count; i++) {
      ys.add(Math.round(p.getY(i) * 1000));
      expect(n.getY(i)).toBe(1);
      expect(uv.getX(i)).toBeGreaterThanOrEqual(0);
      expect(uv.getX(i)).toBeLessThanOrEqual(1);
    }
    expect([...ys].sort((a, b) => a - b)).toEqual([Math.round((LONDON.markingHeight + IRON.proud) * 1000), Math.round((0.14 + IRON.proud) * 1000)]);
    const ix = g.getIndex()!;
    const v = (k: number): THREE.Vector3 => new THREE.Vector3().fromBufferAttribute(p, ix.getX(k));
    for (let k = 0; k < ix.count; k += 3) expect(v(k + 1).sub(v(k)).cross(v(k + 2).sub(v(k))).y).toBeGreaterThan(0);
  });
  it('is worn bright by the wheels in the road', () => {
    const shade = (k: number): number => {
      const c = ironGeometry(got.filter((i) => i[3] === k), 0.14).getAttribute('color');
      return Array.from({ length: c.count }, (_, i) => c.getX(i)).reduce((a, b) => a + b, 0) / c.count;
    };
    expect(shade(ROUND)).toBeGreaterThan(shade(2) * 1.5);
    expect(shade(GULLY)).toBeGreaterThan(shade(2) * 1.5);
  });
  it('has slots one looks down into, raised studs, and a lid of stone', () => {
    const c = castings();
    const cell = (k: number): number[] => {
      const out: number[] = [];
      for (let y = 8; y < c.cell - 8; y++) for (let x = 8; x < c.cell - 8; x++) out.push(c.map[(y * c.cell * IRON.kinds.length + k * c.cell + x) * 4]!);
      return out;
    };
    const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;
    expect(cell(GULLY).filter((g) => g < 30).length / cell(GULLY).length).toBeGreaterThan(0.2);
    expect(mean(cell(3))).toBeGreaterThan(mean(cell(2)) * 1.3);
    expect(cell(ROUND).some((g) => g < 40)).toBe(true);
  });

  const NAV = `public/${STAGE.mapDir}/nav.json`;
  it.skipIf(!existsSync(NAV))('is all over the map', () => {
    const nav = JSON.parse(readFileSync(NAV, 'utf8')) as NavData;
    const n = [0, 0, 0, 0, 0];
    for (const i of nav.iron!) n[i[3]]!++;
    expect(n[ROUND]).toBeGreaterThan(200);
    expect(n[GULLY]).toBeGreaterThan(500);
    expect(n[2]! + n[3]! + n[4]!).toBeGreaterThan(1000);
    expect(insideEdges(edges, [0, 0])).toBe(true);
  });
});
