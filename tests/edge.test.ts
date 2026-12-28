import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawnRoad } from '../scripts/lib/drawnRoad';
import { EDGE, PEDS } from '../src/config';
import { Rng } from '../src/core/rng';
import { EDGE_PLAN, EDGE_SIDES, closedRoads, edgeDepth, edgeSide, edgeStops, planEdge } from '../src/map/edge';
import { ReachGrid } from '../src/map/reach';
import type { CollisionData } from '../src/map/types';
import { closedAt } from '../src/sim/closed';
import { PavementPaths } from '../src/sim/PavementPaths';
import { Pedestrians } from '../src/sim/Pedestrians';
import { Traffic } from '../src/sim/Traffic';
import { addHeat } from '../src/sim/wanted';
import { DT, NAV, makeGame } from './harness';
import { STAGE } from '../src/map/stage';

const COL = JSON.parse(readFileSync(`public/${STAGE.mapDir}/collision.json`, 'utf8')) as CollisionData;
const B = COL.bounds;
const grid = new ReachGrid(NAV, COL, 0.25);

describe('the edge of the map', () => {
  it('has a barrier in front of every bit of it a bike can touch', () => {
    const lines: [number, (t: number) => [number, number]][] = [
      [B.maxZ - B.minZ, (t) => [B.minX, B.minZ + t]],
      [B.maxZ - B.minZ, (t) => [B.maxX, B.minZ + t]],
      [B.maxX - B.minX, (t) => [B.minX + t, B.minZ]],
      [B.maxX - B.minX, (t) => [B.minX + t, B.maxZ]],
    ];
    let open = 0;
    for (const [len, at] of lines)
      for (let t = 0.5; t < len - 0.5; t += 0.25) {
        const [x, z] = at(t);
        const ix = Math.max(B.minX + 0.6, Math.min(B.maxX - 0.6, x));
        const iz = Math.max(B.minZ + 0.6, Math.min(B.maxZ - 0.6, z));
        if (!grid.has(ix, iz)) continue;
        open++;
        const covered = EDGE_PLAN.panels.some((p) => {
          const along = Math.abs((x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h));
          const off = Math.abs((x - p.x) * Math.sin(p.h) - (z - p.z) * Math.cos(p.h));
          return off < 1 && along <= p.w / 2 + 0.05;
        });
        expect(covered, `${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
      }
    expect(open * 0.25).toBeGreaterThan(1000);
  });

  it('has boards on every side, all standing with the barriers, and works out of the way', () => {
    for (const side of EDGE_SIDES) {
      expect(EDGE_PLAN.signs.filter((s) => s.side === side).length, side).toBeGreaterThan(8);
      for (const x of [-300, 700]) expect(closedAt(side, x).length).toBeGreaterThan(1);
    }
    for (const s of EDGE_PLAN.signs) expect(edgeSide(B, s.x, s.z)).toBe(s.side);
    // Beyond the reach of the camera, which rides up to 7.8 m behind the bike.
    for (const w of EDGE_PLAN.works) expect(edgeDepth(B, w.x, w.z)).toBeLessThan(-EDGE.works + 0.1);
  });

  it('has its works on the ground, on the road where there is room (step 259)', () => {
    const { at } = drawnRoad(`public/${STAGE.mapDir}/city.glb`);
    let whole = 0;
    for (const w of EDGE_PLAN.works) {
      expect(w.y, `${w.x}, ${w.z}`).toBe(at(w.x, w.z) ? 0 : NAV.kerbHeight);
      if ([[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]].every(([dx, dz]) => at(w.x + dx!, w.z + dz!))) whole++;
    }
    expect(EDGE_PLAN.works.length).toBeGreaterThan(8);
    expect(whole / EDGE_PLAN.works.length).toBeGreaterThan(0.7);
  });

  it('is planned from the map that ships (npm run plan-edge)', () => {
    expect(planEdge(NAV, COL, undefined, undefined, drawnRoad(`public/${STAGE.mapDir}/city.glb`).at)).toEqual(EDGE_PLAN);
  });

  it('turns people and vehicles round, whichever side they are on', () => {
    expect(edgeStops(2, 0.5, 1)).toBe(true);
    expect(edgeStops(0.5, 0.8, 1)).toBe(false);
    expect(edgeStops(-2, -0.5, 1)).toBe(true);
    expect(edgeStops(-0.5, -0.8, 1)).toBe(false);
    for (const [x, z] of [[-480, -130], [475, 60], [180, 330], [0, -330]] as const) {
      const t = new Traffic(NAV.roads, new Rng(5), 30, B);
      const peds = new Pedestrians(new PavementPaths(NAV.pavements, PEDS.sampleSpacing, PEDS.cellSize), new Rng(6), NAV.kerbHeight, 120, () => true, new Rng(8), null, B);
      const side = new Map<object, boolean>();
      let crossed = 0;
      for (let i = 0; i < 60 * 60; i++) {
        t.step(1 / 60, { x, z, vx: 0, vz: 0 });
        peds.step(1 / 60, { x, z, vx: 0, vz: 0, speed: 0 } as never);
        for (const c of [...t.cars, ...peds.peds]) {
          if (!c.active) {
            side.delete(c);
            continue;
          }
          const d = edgeDepth(B, c.x, c.z);
          const was = side.get(c);
          if (was !== undefined && was !== d > 0) {
            // A slot let go and used again in one tick is not a crossing.
            if (Math.hypot(c.x - c.px, c.z - c.pz) < 1) crossed++;
          }
          side.set(c, d > 0);
        }
      }
      expect(crossed, `${x}, ${z}`).toBe(0);
    }
  });

  it('keeps the Patrol on this side of it, without losing anyone', () => {
    const roads = closedRoads(NAV.roads, B, EDGE.patrol);
    for (const e of roads.edges) {
      for (const p of e.points) expect(edgeDepth(B, p[0], p[1])).toBeGreaterThan(EDGE.patrol - 0.01);
      expect(e.points[0]).toEqual(roads.nodes[e.a]);
      expect(e.points[e.points.length - 1]).toEqual(roads.nodes[e.b]);
    }
    let seen = 0;
    for (const [x, z] of [[-470, -130], [450, 60], [170, 310], [470, -280]] as const) {
      const { g, bike } = makeGame(() => false, x, z);
      const was = new Map<object, boolean>();
      for (let i = 0; i < 60 * 40; i++) {
        if (g.wanted.heat < 250) addHeat(g.wanted, 200);
        bike.to(x, z);
        if (i % 60 === 0) g.police.report(x, z);
        g.step(DT, false);
        for (const u of g.police.units) {
          if (!u.active) {
            was.delete(u);
            continue;
          }
          seen++;
          const inside = edgeDepth(B, u.x, u.z) > 0;
          if (was.get(u) === true) expect(inside, `${u.kind} near ${x}, ${z}`).toBe(true);
          was.set(u, inside);
        }
      }
    }
    expect(seen / 60).toBeGreaterThan(300);
  });

  it('has no blocks hanging in the air beyond it', () => {
    // The college west of Oxford Circus and the hotel north of Great Russell Street: raised parts with no podium in the extract.
    for (const [x, z] of [[-580, -144], [328, -376], [356, -390], [311, -368]] as const) {
      const standing = COL.walls.some((w) => {
        if (w.y0 > 0.5 || w.y1 < 20) return false;
        let odd = false;
        for (let i = 0, j = w.ring.length - 2; i < w.ring.length; j = i, i += 2)
          if (w.ring[i + 1]! > z !== w.ring[j + 1]! > z && x < ((w.ring[j]! - w.ring[i]!) * (z - w.ring[i + 1]!)) / (w.ring[j + 1]! - w.ring[i + 1]!) + w.ring[i]!) odd = !odd;
        return odd;
      });
      expect(standing, `${x}, ${z}`).toBe(true);
    }
  });
});
