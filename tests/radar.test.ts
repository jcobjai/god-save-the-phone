import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EDGE_PLAN } from '../src/map/edge';
import { RADAR_PLAN, drawnWidth, planRadar, sample } from '../src/map/radarPlan';
import { ReachGrid } from '../src/map/reach';
import type { CollisionData, XZ } from '../src/map/types';
import { NAV } from './harness';
import { STAGE } from '../src/map/stage';

const COL = JSON.parse(readFileSync(`public/${STAGE.mapDir}/collision.json`, 'utf8')) as CollisionData;
const B = COL.bounds;
const fine = new ReachGrid(NAV, COL, 0.25);
const grid = new ReachGrid(NAV, COL);
const floor = grid.floor();
const inside = (p: XZ): boolean => p[0] > B.minX && p[0] < B.maxX && p[1] > B.minZ && p[1] < B.maxZ;
const onFloor = (x: number, z: number): boolean => {
  const c = grid.at(x, z);
  return c >= 0 && floor[c] === 1;
};
const len = (p: readonly XZ[]): number => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1]), 0);

describe('the radar tells the truth', () => {
  it('its edge is the wall that stops the bike', () => {
    expect(NAV.bounds).toEqual(B);
    expect([grid.minX, grid.maxX, grid.minZ, grid.maxZ]).toEqual([B.minX, B.maxX, B.minZ, B.maxZ]);
  });

  it('every road it paints can be ridden end to end within its painted width', () => {
    let ridden = 0;
    for (const [n, e] of NAV.roads.edges.entries()) {
      const pts = sample(e.points, 0.5).filter((p) => inside(p) && Math.min(p[0] - B.minX, B.maxX - p[0], p[1] - B.minZ, B.maxZ - p[1]) > 1);
      if (pts.length < 4 || e.points.slice(1, -1).some((p) => !inside(p))) continue;
      if (!pts.some((p) => onFloor(p[0], p[1]))) {
        // Nothing of it is painted, so nothing is promised.
        continue;
      }
      ridden++;
      const half = drawnWidth(e) / 2;
      const lane = new Set<number>();
      for (const p of pts) fine.disc(p[0], p[1], half, (c) => fine.cells[c] === 2 && lane.add(c));
      const start: number[] = [];
      const goal = new Set<number>();
      fine.disc(pts[0]![0], pts[0]![1], half, (c) => start.push(c));
      const last = pts[pts.length - 1]!;
      fine.disc(last[0], last[1], half, (c) => goal.add(c));
      expect(fine.flood(start, (c) => lane.has(c), (c) => goal.has(c)), `${e.name || 'road'} ${n} at ${pts[0]!.map(Math.round).join(', ')}`).toBe(true);
    }
    expect(ridden).toBeGreaterThan(500);
  });

  it('paints nothing more than a step into a wall (the plain strokes did)', () => {
    let before = 0;
    let after = 0;
    let painted = 0;
    const seen = new Uint8Array(fine.cells.length);
    for (const e of NAV.roads.edges)
      for (const p of sample(e.points, 0.5)) fine.disc(p[0], p[1], drawnWidth(e) / 2, (c) => (seen[c] = 1));
    const ok = fine.floor(1.5);
    for (let c = 0; c < seen.length; c++) {
      if (!seen[c]) continue;
      painted++;
      if (ok[c]) continue;
      before++;
      if (onFloor(fine.minX + ((c % fine.w) + 0.5) * fine.cell, fine.minZ + (Math.floor(c / fine.w) + 0.5) * fine.cell)) after++;
    }
    expect(before).toBeGreaterThan(1000);
    expect(after).toBe(0);
    expect(painted).toBeGreaterThan(1e6);
  });

  it('keeps every road that can be ridden', () => {
    for (const e of NAV.roads.edges)
      for (const p of sample(e.points, 2).filter(inside)) {
        let free = false;
        fine.disc(p[0], p[1], 0.3, (c) => (free ||= fine.cells[c] === 2));
        if (free) expect(onFloor(p[0], p[1]), `${e.name} at ${p.map(Math.round).join(', ')}`).toBe(true);
      }
  });

  it('bars every road at the map edge, and there are barriers to see there', () => {
    const bars = RADAR_PLAN.bars.filter((b) => b.kind === 'edge');
    expect(bars.length).toBeGreaterThan(50);
    for (const e of NAV.roads.edges)
      for (let i = 0; i + 1 < e.points.length; i++) {
        const [a, b] = [e.points[i]!, e.points[i + 1]!];
        if (inside(a) === inside(b)) continue;
        const cut = sample([a, b], 0.1).find((p) => inside(p) !== inside(a))!;
        let near = false;
        fine.disc(cut[0], cut[1], 3, (c) => (near ||= fine.cells[c] === 2));
        if (!near) continue;
        const name = `${e.name || 'road'} at ${cut.map(Math.round).join(', ')}`;
        expect(bars.some((q) => Math.hypot(q.x - cut[0], q.z - cut[1]) < 3), `bar: ${name}`).toBe(true);
        expect(EDGE_PLAN.panels.some((q) => Math.hypot(q.x - cut[0], q.z - cut[1]) < 3), `barrier: ${name}`).toBe(true);
      }
  });

  it('dims the roads that lead nowhere, and none of the cut-throughs', () => {
    const named = (n: string): number => RADAR_PLAN.shut.filter((s) => NAV.roads.edges[s.edge]!.name === n).reduce((t, s) => t + len(s.points), 0);
    for (const n of ['Wardour Mews', 'Richmond Mews', 'Rathbone Place', 'Maddox Street']) expect(named(n), n).toBeGreaterThan(30);
    for (const n of ['Meard Street', 'Bourchier Street', 'Old Compton Street', 'Frith Street', 'Greek Street']) expect(named(n), n).toBe(0);
    // Big streets only where they run off the map.
    for (const n of ['Oxford Street', 'Dean Street', 'Wardour Street']) expect(named(n), n).toBeLessThan(40);
  });

  it('is planned from the map that ships (npm run plan-radar)', () => {
    expect(planRadar(NAV, COL)).toEqual(RADAR_PLAN);
  });
});

describe('nothing from underground stands in the street', () => {
  it('the station lift shaft is gone from Charing Cross Road, and Old Compton Street is whole', () => {
    for (let x = 340; x <= 346; x += 0.5) for (let z = -227; z <= -219; z += 0.5) expect(fine.has(x, z), `${x}, ${z}`).toBe(true);
    expect(fine.has(373, 40)).toBe(false);
  });
});
