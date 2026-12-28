import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawnRoad } from '../scripts/lib/drawnRoad';
import { planEdge, type EdgePlan } from '../src/map/edge';
import { planRadar, type RadarPlan } from '../src/map/radarPlan';
import { ReachGrid } from '../src/map/reach';
import { STAGES } from '../src/map/stage';
import { ACTS, PEDS } from '../src/config';
import { Rng } from '../src/core/rng';
import { PavementPaths } from '../src/sim/PavementPaths';
import { Pedestrians } from '../src/sim/Pedestrians';
import { fitRect } from '../src/map/fitRect';
import type { CollisionData, NavData } from '../src/map/types';
import cutData from '../src/map/cutData.json';
import edgeData from '../src/map/edgeData.json';
import radarData from '../src/map/radarData.json';

/** STAGE-DIALS: Seven Dials and Covent Garden, on the one map (D-034). */
const S = STAGES.dials;
const NAV = JSON.parse(readFileSync(`public/${S.mapDir}/nav.json`, 'utf8')) as NavData;
const COL = JSON.parse(readFileSync(`public/${S.mapDir}/collision.json`, 'utf8')) as CollisionData;
const RADAR = radarData as unknown as RadarPlan;
const EDGE = edgeData as unknown as EdgePlan;
const B = NAV.bounds;
const grid = new ReachGrid(NAV, COL, 0.25);
const near = (x: number, z: number, r = 1.5): boolean => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([dx, dz]) => grid.has(x + dx!, z + dz!));
const roadPoints = NAV.roads.edges.flatMap((e) => e.points);

describe('Seven Dials and Covent Garden', () => {
  it('is on the map, east of Soho', () => {
    expect(NAV.bbox).toEqual(S.bbox);
    expect(B.minX).toBeLessThan(-480);
    expect(B.maxX).toBeGreaterThan(900);
  });

  it('starts at Seven Dials, and every spawn is inside and on the open streets', () => {
    expect(NAV.spawns.map((s) => s.name)).toEqual(S.places.filter((p) => p.spawn).map((p) => p.name));
    for (const n of S.spawns) expect(NAV.spawns.some((s) => s.name === n), n).toBe(true);
    for (const s of NAV.spawns) {
      expect(s.x > B.minX && s.x < B.maxX && s.z > B.minZ && s.z < B.maxZ, s.name).toBe(true);
      expect(grid.has(s.x, s.z), s.name).toBe(true);
    }
  });

  it('every named street well inside the map can be ridden into', () => {
    for (const e of NAV.roads.edges) {
      if (!e.name) continue;
      for (let i = 0; i + 1 < e.points.length; i++) {
        const x = (e.points[i]![0] + e.points[i + 1]![0]) / 2;
        const z = (e.points[i]![1] + e.points[i + 1]![1]) / 2;
        if (x < B.minX + 10 || x > B.maxX - 10 || z < B.minZ + 10 || z > B.maxZ - 10) continue;
        expect(near(x, z), `${e.name} at ${x.toFixed(0)}, ${z.toFixed(0)}`).toBe(true);
      }
    }
  });

  it('has the places its missions, creators, Deep Line and posts name', () => {
    const names = new Set(NAV.places.map((p) => p.name));
    for (const n of [S.fountain, ...S.tube.map((t) => t[1]), ...S.stationPlaces, ...S.fingerPosts, ...S.posts.map((p) => p[0])]) expect(names.has(n), n).toBe(true);
    // A Deep Line stair near each end.
    for (const [, place] of S.tube) {
      const p = NAV.places.find((q) => q.name === place)!;
      expect(NAV.props.some((q) => q.type === 'station' && Math.hypot(q.x - p.x, q.z - p.z) < 120), place).toBe(true);
    }
  });

  it("keeps the courier's loop on the streets", () => {
    expect(S.courierLoop.length).toBeGreaterThanOrEqual(4);
    expect(S.courierLoop.length).toBeLessThanOrEqual(6);
    for (const [x, z] of S.courierLoop) expect(Math.min(...roadPoints.map((p) => Math.hypot(p[0] - x, p[1] - z))), `${x}, ${z}`).toBeLessThan(25);
  });

  it('has the posts of its ways through on the pavement as it is drawn (step 242)', () => {
    const road = drawnRoad(`public/${S.mapDir}/city.glb`);
    expect(road.triangles).toBeGreaterThan(1000);
    expect(cutData.flatMap((c) => (c.signs as { x: number; z: number }[]).filter((s) => road.at(s.x, s.z)).map((s) => `${c.name} ${s.x}, ${s.z}`))).toEqual([]);
  });
  it('ships radar and edge plans made from this map (npm run plan-radar, plan-edge)', () => {
    expect(planRadar(NAV, COL)).toEqual(RADAR);
    expect(planEdge(NAV, COL, grid, RADAR.bars, drawnRoad(`public/${S.mapDir}/city.glb`).at)).toEqual(EDGE);
  });

  it('has a barrier in front of every bit of the edge a bike can touch, on all four sides', () => {
    const lines: [number, (t: number) => [number, number]][] = [
      [B.maxZ - B.minZ, (t) => [B.minX, B.minZ + t]],
      [B.maxZ - B.minZ, (t) => [B.maxX, B.minZ + t]],
      [B.maxX - B.minX, (t) => [B.minX + t, B.minZ]],
      [B.maxX - B.minX, (t) => [B.minX + t, B.maxZ]],
    ];
    for (const [len, at] of lines)
      for (let t = 0.5; t < len - 0.5; t += 0.25) {
        const [x, z] = at(t);
        if (!grid.has(Math.max(B.minX + 0.6, Math.min(B.maxX - 0.6, x)), Math.max(B.minZ + 0.6, Math.min(B.maxZ - 0.6, z)))) continue;
        const covered = EDGE.panels.some((p) => Math.abs((x - p.x) * Math.sin(p.h) - (z - p.z) * Math.cos(p.h)) < 1 && Math.abs((x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h)) <= p.w / 2 + 0.05);
        expect(covered, `${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
      }
    for (const side of ['north', 'south', 'east', 'west']) expect(EDGE.signs.filter((s) => s.side === side).length, side).toBeGreaterThan(2);
  });

  it('hands the market hall, St Paul\'s and the sundial to their own models, with nothing of the bake left inside', () => {
    expect((NAV.landmarks ?? []).map((l) => l.id)).toEqual(S.landmarks.map((l) => l.id));
    const inside = (x: number, z: number, r: number[]): boolean => {
      let odd = false;
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) odd = !odd;
      return odd;
    };
    for (const l of NAV.landmarks!) {
      const own = COL.walls.filter((w) => w.hand === l.id);
      expect(own.length, l.id).toBe(1);
      if (!l.ring) continue;
      // No stray volume of the old stack inside the outline.
      for (const w of COL.walls) {
        // (Step 500: one that stands on another building has that under it, and nothing taller.)
        if (w.hand || w.y1 <= own[0]!.y0) continue;
        let [x, z] = [0, 0];
        for (let i = 0; i < w.ring.length; i += 2) [x, z] = [x + w.ring[i]! / (w.ring.length / 2), z + w.ring[i + 1]! / (w.ring.length / 2)];
        expect(inside(x, z, l.ring), `${l.id}: wall at ${x.toFixed(0)}, ${z.toFixed(0)}`).toBe(false);
      }
      // The model is fitted to a rectangle the outline nearly fills.
      const r = fitRect(l.ring);
      let area = 0;
      for (let i = 0, j = l.ring.length - 2; i < l.ring.length; j = i, i += 2) area += l.ring[j]! * l.ring[i + 1]! - l.ring[i]! * l.ring[j + 1]!;
      expect(Math.abs(area / 2) / (r.L * r.W), l.id).toBeGreaterThan(0.75);
    }
    // The portico faces the market across the piazza.
    const m = NAV.landmarks!.find((l) => l.id === 'market')!;
    const c = NAV.landmarks!.find((l) => l.id === 'church')!;
    expect(Math.hypot(m.x - c.x, m.z - c.z)).toBeLessThan(90);
    // The sundial stands on the island at the Dials, clear of the road.
    const d = NAV.landmarks!.find((l) => l.id === 'dial')!;
    const dials = NAV.spawns.find((s) => s.name === 'Seven Dials')!;
    expect(Math.hypot(d.x - dials.x, d.z - dials.z)).toBeLessThan(15);
    expect(grid.has(d.x, d.z)).toBe(false);
    expect(near(d.x, d.z, 4)).toBe(true);
  });

  it('gives Neal Street over to people, where it is still a road', () => {
    for (const n of S.people) expect(NAV.roads.edges.filter((e) => e.name === n && e.class !== 'service').length, n).toBeGreaterThan(0);
  });

  it('has street acts on open ground on the piazza, and people stop round them to watch and film', () => {
    expect(S.acts.length).toBeGreaterThan(0);
    for (const a of S.acts) for (let t = 0; t < 6.28; t += 0.3) expect(grid.has(a.x + Math.sin(t) * (ACTS.ring + 1), a.z - Math.cos(t) * (ACTS.ring + 1)), `${a.kind}`).toBe(true);
    const peds = new Pedestrians(new PavementPaths(NAV.pavements, PEDS.sampleSpacing, PEDS.cellSize), new Rng(4), NAV.kerbHeight, 160, () => true, new Rng(5), null, B, undefined, undefined, S.acts);
    const a = S.acts[0]!;
    let most = 0;
    let filming = 0;
    for (let i = 0; i < 60 * 90; i++) {
      peds.step(1 / 60, { x: a.x + 6, z: a.z + 6, vx: 0, vz: 0, speed: 0 } as never);
      const ring = peds.peds.filter((p) => p.active && p.watch >= 0 && Math.hypot(p.x - a.x, p.z - a.z) < ACTS.ring + 1.2 && p.speed < 0.3);
      most = Math.max(most, ring.length);
      filming = Math.max(filming, ring.filter((p) => p.state === 'using_phone').length);
      // Watchers who have stood a moment face the act.
      for (const p of ring.filter((q) => q.speed < 0.01)) {
        const want = Math.atan2(a.x - p.x, -(a.z - p.z));
        expect(Math.abs(Math.atan2(Math.sin(want - p.heading), Math.cos(want - p.heading)))).toBeLessThan(0.6);
      }
    }
    expect(most).toBeGreaterThan(4);
    expect(filming).toBeGreaterThan(1);
  });

  it('plans only the cut-throughs it has both ends of', () => {
    for (const c of cutData as { name: string; line?: [number, number][] }[]) for (const [x, z] of c.line ?? []) expect(x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ, c.name).toBe(true);
  });
});
