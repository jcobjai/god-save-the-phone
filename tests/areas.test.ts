import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { planAreas } from '../scripts/lib/areaPlan';
import { drawnRoad } from '../scripts/lib/drawnRoad';
import { VERSUS } from '../src/config';
import { AREAS } from '../src/map/areas';
import { ReachGrid } from '../src/map/reach';
import { Streets } from '../src/map/streets';
import { STAGE } from '../src/map/stage';
import type { CollisionData } from '../src/map/types';
import { NAV } from './harness';

const COL = JSON.parse(readFileSync(`public/${STAGE.mapDir}/collision.json`, 'utf8')) as CollisionData;

describe('the streets a match is ridden in (VERSUS, D-043)', () => {
  it('are planned from the map as it is now (npm run plan-areas)', () => {
    const plan = planAreas(NAV, COL, drawnRoad(`public/${STAGE.mapDir}/city.glb`).at);
    expect(Object.keys(plan)).toEqual(AREAS.map((a) => a.name));
    for (const a of AREAS) expect(JSON.parse(JSON.stringify(plan[a.name])), a.name).toEqual({ roads: a.roads, start: a.start, starts: a.starts, panels: a.panels });
  });

  it('all lead round: no dead end, and no road that is the only way from one part to another (D-048)', () => {
    for (const { name, roads } of AREAS) {
      const edges = roads.map((i) => NAV.roads.edges[i]!);
      const nodes = new Set(edges.flatMap((e) => [e.a, e.b]));
      for (let shut = 0; shut < edges.length; shut++) {
        const got = new Set([edges[0]!.a]);
        for (const n of got) edges.forEach((e, i) => i !== shut && (e.a === n ? got.add(e.b) : e.b === n && got.add(e.a)));
        expect(got.size, `${name}: ${edges[shut]!.name}`).toBe(nodes.size);
      }
      const length = edges.reduce((sum, e) => sum + e.points.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - e.points[i]![0], p[1] - e.points[i]![1]), 0), 0);
      expect(length, name).toBeGreaterThan(1000);
    }
  });

  it('are shut off: nobody rides out past the barriers, nor far down a side street before meeting one', () => {
    const grid = new ReachGrid(NAV, COL, 0.25);
    for (const a of AREAS) {
      const streets = new Streets(NAV.roads, a);
      const shut = new Set<number>();
      for (const p of a.panels)
        for (let t = -p.w / 2 - 0.1; t <= p.w / 2 + 0.1; t += 0.1)
          for (const k of [0.2, 0.45]) shut.add(grid.at(p.x + Math.cos(p.h) * t + Math.sin(p.h) * k, p.z + Math.sin(p.h) * t - Math.cos(p.h) * k));
      let out = 0;
      const all = new Set<number>();
      grid.flood([grid.at(a.start.x, a.start.z)], (i) => grid.cells[i] === 2 && !shut.has(i), (i) => {
        all.add(i);
        if (streets.depth(grid.minX + ((i % grid.w) + 0.5) * grid.cell, grid.minZ + (Math.floor(i / grid.w) + 0.5) * grid.cell) < -0.6) out++;
        return out > 0;
      });
      expect(out, a.name).toBe(0);
      // And every one of its streets can be got to.
      for (const i of a.roads) for (const [x, z] of NAV.roads.edges[i]!.points) {
        let near = false;
        grid.disc(x, z, 2.5, (c) => (near ||= all.has(c)));
        expect(near, `${a.name}: ${NAV.roads.edges[i]!.name} at ${x}, ${z}`).toBe(true);
      }
    }
  });

  it('are few enough to keep meeting in, with a start for everybody: apart, in the clear, facing in (D-047)', () => {
    const grid = new ReachGrid(NAV, COL, 0.25);
    for (const a of AREAS) {
      const { name, starts } = a;
      const { rect } = new Streets(NAV.roads, a);
      expect(Math.max(rect.maxX - rect.minX, rect.maxZ - rect.minZ), name).toBeLessThanOrEqual(260);
      expect(starts).toHaveLength(VERSUS.rivals + 1);
      const [cx, cz] = [(rect.minX + rect.maxX) / 2, (rect.minZ + rect.maxZ) / 2];
      starts.forEach((s, i) => {
        const [fx, fz] = [Math.sin(s.heading), -Math.cos(s.heading)];
        for (let d = -2; d <= 8; d++) expect(grid.has(s.x + fx * d, s.z + fz * d), `${name} ${i}`).toBe(true);
        expect(fx * (cx - s.x) + fz * (cz - s.z), `${name} ${i}`).toBeGreaterThan(0);
        for (const o of starts.slice(i + 1)) expect(Math.hypot(o.x - s.x, o.z - s.z), `${name} ${i}`).toBeGreaterThan(70);
      });
    }
  });
});
